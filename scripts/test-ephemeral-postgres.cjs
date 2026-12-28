/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { execFileSync, spawnSync } = require('node:child_process');
const { Client } = require('pg');

async function unusedPort() {
  const socket = net.createServer();
  await new Promise((resolve, reject) => socket.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}
async function main() {
  const bin = process.env.KM_PG_BIN || (process.platform === 'win32'
    ? path.resolve('.local-commerce/tools/node_modules/@embedded-postgres/windows-x64/native/bin') : '');
  if (!bin) throw Error('Set KM_PG_BIN to a PostgreSQL bin directory.');
  const executable = name => path.join(bin, name + (process.platform === 'win32' ? '.exe' : ''));
  for (const name of ['initdb', 'pg_ctl']) if (!fs.existsSync(executable(name))) throw Error('Missing ' + name);
  const port = await unusedPort();
  const root = path.resolve(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(root, 'km-commerce-pg-'));
  const run = (name, args) => execFileSync(executable(name), args, { stdio:'ignore', timeout:60000 });
  try {
    run('initdb', ['-D',dir,'-U','postgres','-A','trust','-E','UTF8','--no-locale']);
    run('pg_ctl', ['-D',dir,'-l',path.join(dir,'server.log'),'-o','-h 127.0.0.1 -p ' + port,'-w','start']);
    const admin = new Client({host:'127.0.0.1', port, user:'postgres', database:'postgres'});
    await admin.connect();
    try { await admin.query('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;'); }
    finally { await admin.end(); }
    const env = { ...process.env, KM_DISPOSABLE_PG:'1', KM_TEST_PG_PORT:String(port), KM_TEST_PG_USER:'postgres' };
    delete env.PGPASSWORD;
    const result = spawnSync(process.execPath, ['scripts/test-commerce-postgres.cjs'], {
      env, encoding:'utf8', timeout:180000, maxBuffer:5 * 1024 * 1024
    });
    if (result.status !== 0) {
      const message = (result.stderr || result.error?.message || 'Database tests failed').slice(-3000);
      console.error(message);
      throw Error('Database tests failed');
    }
    console.log(result.stdout.trim().split(/\r?\n/).slice(-12).join('\n'));
  } finally {
    const status = spawnSync(executable('pg_ctl'), ['-D',dir,'status'], {stdio:'ignore',timeout:10000});
    if (status.status === 0) run('pg_ctl', ['-D',dir,'-m','fast','-w','stop']);
    const stopped = spawnSync(executable('pg_ctl'), ['-D',dir,'status'], {stdio:'ignore',timeout:10000});
    if (stopped.status !== 3 || path.dirname(dir) !== root || !path.basename(dir).startsWith('km-commerce-pg-'))
      throw Error('Could not verify temporary database shutdown: ' + dir);
    fs.rmSync(dir, {recursive:true,force:true});
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
