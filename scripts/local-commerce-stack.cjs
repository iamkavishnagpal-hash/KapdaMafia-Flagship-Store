/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS command-line scripts. */
const { spawn, execFileSync } = require('node:child_process');
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { Client } = require('pg');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const root = path.resolve(__dirname, '..');
const stateDir = path.join(root, '.local-commerce');
const bundledTools = path.join(stateDir, 'tools');
const pgBin = process.env.KM_PG_BIN || (process.platform === 'win32' ?
  path.join(bundledTools, 'node_modules', '@embedded-postgres', 'windows-x64', 'native', 'bin') : '');
const restBin = process.env.KM_POSTGREST_BIN || (process.platform === 'win32' ?
  path.join(bundledTools, 'postgrest', 'postgrest.exe') : '');
if (!pgBin || !restBin) throw Error('Set KM_PG_BIN and KM_POSTGREST_BIN to local binary paths. See docs/LOCAL_COMMERCE.md.');
const executable = name => path.join(path.resolve(pgBin), name + (process.platform === 'win32' ? '.exe' : ''));
for (const file of [executable('initdb'), executable('pg_ctl'), path.resolve(restBin)])
  if (!fs.existsSync(file)) throw Error('Missing executable: ' + file);
const port = (name, fallback) => {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1024 || value > 65535) throw Error('Invalid ' + name);
  return value;
};
const pgPort = port('KM_LOCAL_PG_PORT', 55439), restPort = port('KM_LOCAL_REST_PORT', 55440);
const proxyPort = port('KM_LOCAL_PROXY_PORT', 55441), appPort = port('KM_LOCAL_APP_PORT', 3457);
if (new Set([pgPort, restPort, proxyPort, appPort]).size !== 4) throw Error('Local ports must differ');
const dataDir = path.join(stateDir, 'pgdata');
const stateFile = path.join(stateDir, 'secrets.json');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const secret = () => randomBytes(32).toString('hex');
function jwt(key) {
  const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc({ role: 'service_role' });
  return body + '.' + createHmac('sha256', key).update(body).digest('base64url');
}
function equal(a, b) {
  const x = Buffer.from(a || ''), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function prepare() {
  fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(stateFile)) {
    if (fs.existsSync(dataDir)) throw Error('Database exists without local secrets; restore the matching secrets file.');
    fs.writeFileSync(stateFile, JSON.stringify({ postgres: secret(), authenticator: secret(), jwt: secret(), abuse: secret() }),
      { mode: 0o600, flag: 'wx' });
  }
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  for (const value of Object.values(state)) if (!/^[a-f0-9]{64}$/.test(value)) throw Error('Invalid local secrets');
  if (!state.postgres || !state.authenticator || !state.jwt || !state.abuse) throw Error('Incomplete local secrets');
  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    const passwordFile = path.join(stateDir, 'init-password');
    fs.writeFileSync(passwordFile, state.postgres, { mode: 0o600 });
    try {
      execFileSync(executable('initdb'), ['-D', dataDir, '-U', 'postgres', '--auth=scram-sha-256',
        '--pwfile', passwordFile, '-E', 'UTF8', '--no-locale'], { stdio: 'pipe' });
    } finally { fs.rmSync(passwordFile, { force: true }); }
  }
  return state;
}
async function migrate(state) {
  const connection = { host: '127.0.0.1', port: pgPort, user: 'postgres', password: state.postgres };
  const admin = new Client({ ...connection, database: 'postgres' });
  await admin.connect();
  try {
    if (!(await admin.query("SELECT 1 FROM pg_database WHERE datname='kapda_commerce'")).rowCount)
      await admin.query('CREATE DATABASE kapda_commerce');
    if (!(await admin.query("SELECT 1 FROM pg_roles WHERE rolname='authenticator'")).rowCount) {
      await admin.query("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;");
      // The password is generated locally as hexadecimal.
      await admin.query("CREATE ROLE authenticator LOGIN NOINHERIT PASSWORD '" + state.authenticator + "'; GRANT anon, service_role TO authenticator;");
    }
  } finally { await admin.end(); }
  const db = new Client({ ...connection, database: 'kapda_commerce' });
  await db.connect();
  try {
    await db.query('CREATE SCHEMA IF NOT EXISTS local_meta; REVOKE ALL ON SCHEMA local_meta FROM PUBLIC; ' +
      'CREATE TABLE IF NOT EXISTS local_meta.migrations (name text PRIMARY KEY)');
    const dir = path.join(root, 'supabase', 'migrations');
    for (const name of fs.readdirSync(dir).filter(n => /^\d{12}_.+\.sql$/.test(n)).sort()) {
      if ((await db.query('SELECT 1 FROM local_meta.migrations WHERE name=$1', [name])).rowCount) continue;
      await db.query(fs.readFileSync(path.join(dir, name), 'utf8'));
      await db.query('INSERT INTO local_meta.migrations(name) VALUES($1)', [name]);
    }
  } finally { await db.end(); }
}
async function waitFor(url, child) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw Error('Local service exited before becoming ready.');
    try { const response = await fetch(url, { signal: AbortSignal.timeout(1000) }); if (response.status < 500) return; } catch {}
    await sleep(500);
  }
  throw Error('Timed out waiting for local service.');
}
function proxy(serviceKey) {
  return http.createServer(async (req, res) => {
    if (req.method !== 'POST' || !/^\/rest\/v1\/rpc\/commerce_[a-z0-9_]+$/.test(req.url || '') ||
      !equal(req.headers.apikey, serviceKey) || !equal(req.headers.authorization, 'Bearer ' + serviceKey)) {
      res.writeHead(403).end(); return;
    }
    try {
      const chunks = []; let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 65536) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const upstream = await fetch('http://127.0.0.1:' + restPort + req.url.slice('/rest/v1'.length), {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + serviceKey },
        body: Buffer.concat(chunks), signal: AbortSignal.timeout(10000)
      });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch { if (!res.headersSent) res.writeHead(503); res.end(); }
  });
}
async function main() {
  const state = prepare(), serviceKey = jwt(state.jwt);
  let started = false, rest, app, bridge, stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    const terminate = child => {
      if (!child?.pid || child.exitCode !== null) return;
      if (process.platform === 'win32') {
        try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 10000 }); } catch {}
      } else child.kill('SIGTERM');
    };
    terminate(app); terminate(rest); bridge?.close(); bridge?.closeAllConnections();
    if (started) {
      try { execFileSync(executable('pg_ctl'), ['-D', dataDir, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore', timeout: 30000 }); } catch {}
    }
  };
  process.once('SIGINT', () => { stop(); process.exit(0); });
  process.once('SIGTERM', () => { stop(); process.exit(0); });
  try {
    execFileSync(executable('pg_ctl'), ['-D', dataDir, '-l', path.join(stateDir, 'postgres.log'),
      '-o', '-h 127.0.0.1 -p ' + pgPort, '-w', 'start'], { stdio: 'ignore', timeout: 30000 });
    started = true;
    await migrate(state);
    rest = spawn(path.resolve(restBin), [], { env: { ...process.env,
      PATH: path.resolve(pgBin) + path.delimiter + (process.env.PATH || process.env.Path || ''),
      PGRST_DB_URI: 'postgres://authenticator:' + state.authenticator + '@127.0.0.1:' + pgPort + '/kapda_commerce',
      PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: state.jwt,
      PGRST_SERVER_HOST: '127.0.0.1', PGRST_SERVER_PORT: String(restPort), PGRST_DB_POOL: '10'
    }, stdio: 'ignore' });
    rest.on('error', () => {});
    await waitFor('http://127.0.0.1:' + restPort, rest);
    bridge = proxy(serviceKey);
    await new Promise((resolve, reject) => bridge.once('error', reject).listen(proxyPort, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + appPort;
    app = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'dev', '--webpack',
      '--hostname', '127.0.0.1', '--port', String(appPort)], { cwd: root, env: { ...process.env,
      NODE_ENV: 'development', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:' + proxyPort,
      SUPABASE_SERVICE_ROLE_KEY: serviceKey, COMMERCE_PUBLIC_ORIGIN: origin,
      COMMERCE_ABUSE_GUARD_ENABLED: 'true', COMMERCE_ABUSE_HMAC_SECRET: state.abuse,
      COMMERCE_CHECKOUT_ENABLED: 'false', COMMERCE_CUSTOMER_AUTH_ENABLED: 'false',
      COMMERCE_RAZORPAY_TEST_ENABLED: 'false', NEXT_TELEMETRY_DISABLED: '1'
    }, stdio: process.argv.includes('--verify') ? 'ignore' : 'inherit' });
    app.on('error', () => {});
    await waitFor(origin, app);
    if (process.argv.includes('--verify')) {
      if (process.argv.includes('--browser')) {
        const { checkLocalBrowser } = require('./qa-local-commerce-browser.cjs');
        await checkLocalBrowser(origin, path.join(stateDir, 'qa'));
      }
      const denied = await fetch('http://127.0.0.1:' + proxyPort + '/rest/v1/rpc/commerce_catalog_v1', { method: 'POST', body: '{}' });
      if (denied.status !== 403) throw Error('Local RPC bridge accepted an unauthenticated request.');
      const nav = await fetch(origin + '/api/commerce/navigation?world=clothing');
      if (!nav.ok || !Array.isArray((await nav.json()).categories)) throw Error('Database-backed navigation failed.');
      const home = await fetch(origin + '/store/clothing');
      if (!home.ok) throw Error('Storefront failed.');
      const track = await fetch(origin + '/api/commerce/track', { method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: '00000000-0000-4000-8000-000000000001', trackingToken: 'a'.repeat(64) }) });
      if (track.status !== 404) throw Error('Expected an unknown order to return 404, got ' + track.status);
      console.log('PASS real PostgreSQL/PostgREST navigation, storefront and private tracking');
    } else {
      console.log('Local staging storefront: ' + origin + ' (Ctrl+C to stop).');
      await new Promise((resolve, reject) => { app.once('exit', () => reject(Error('Local storefront stopped.'))); rest.once('exit', () => reject(Error('PostgREST stopped.'))); });
    }
  } finally { stop(); }
}
main().then(() => process.exit(0), error => { console.error(error.message); process.exit(1); });
