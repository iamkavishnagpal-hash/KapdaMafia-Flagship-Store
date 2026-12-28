const https = require('node:https');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const { createHmac } = require('node:crypto');
const assert = require('node:assert/strict');

if (!process.env.KM_QA_TLS_CERT || !process.env.KM_QA_TLS_KEY)
  throw Error('Provide a local test certificate and key for the isolated HTTPS fixture.');
const cert = fs.readFileSync(process.env.KM_QA_TLS_CERT);
const key = fs.readFileSync(process.env.KM_QA_TLS_KEY);
const counts = new Map();
const server = https.createServer({ cert, key }, (req, res) => {
  counts.set(req.url, (counts.get(req.url) || 0) + 1);
  res.setHeader('Content-Type', 'application/json');
  req.resume();
  req.on('end', () => {
    if (req.url === '/rest/v1/rpc/commerce_storefront_home_v1')
      return res.end(JSON.stringify({ products: [], campaign: null, social: [] }));
    if (req.url === '/rest/v1/rpc/commerce_collection_v1')
      return res.end(JSON.stringify({ products: [], total: 0, categories: [], sizes: [], colors: [], fits: [] }));
    res.statusCode = 404; res.end('{}');
  });
});
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = Number(process.env.KM_QA_APP_PORT || 3491);
  const base = 'http://127.0.0.1:' + port;
  const secret = 'isolated-cache-fixture-secret-0123456789';
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SUPABASE_URL: 'https://127.0.0.1:' + server.address().port,
      SUPABASE_SERVICE_ROLE_KEY: 'isolated-test-only', NODE_EXTRA_CA_CERTS: process.env.KM_QA_TLS_CERT,
      COMMERCE_PUBLIC_ORIGIN: base, COMMERCE_REVALIDATION_SECRET: secret },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', data => log += data);
  child.stderr.on('data', data => log += data);
  try {
    let ready = false;
    for (let i = 0; i < 90; i++) {
      try { if ((await fetch(base)).ok) { ready = true; break; } } catch {}
      await sleep(1000);
    }
    if (!ready) throw Error('Production fixture did not start: ' + log.slice(-1500));
    for (const [path, rpc] of [
      ['/store/clothing', '/rest/v1/rpc/commerce_storefront_home_v1'],
      ['/collection?world=clothing', '/rest/v1/rpc/commerce_collection_v1']
    ]) {
      const before = counts.get(rpc) || 0;
      for (let i = 0; i < 2; i++) assert.equal((await fetch(base + path)).status, 200);
      assert.equal((counts.get(rpc) || 0) - before, 1, 'Expected one upstream read for ' + path);
    }
    const timestamp = String(Math.floor(Date.now() / 1000)), body = '{}';
    const signature = createHmac('sha256', secret).update(timestamp + '.' + body).digest('hex');
    const response = await fetch(base + '/api/commerce/catalog-revalidate', {
      method: 'POST', headers: { 'x-commerce-timestamp': timestamp, 'x-commerce-signature': signature }, body
    });
    assert.equal(response.status, 200);
    const rpc = '/rest/v1/rpc/commerce_storefront_home_v1', before = counts.get(rpc);
    assert.equal((await fetch(base + '/store/clothing')).status, 200);
    assert.equal(counts.get(rpc), before + 1, 'Invalidation must refresh the public snapshot');
    console.log('PASS production public cache and signed invalidation');
    if (process.env.KM_LOAD_BENCH === '1') {
      const timings = [], errors = [], jobs = [], start = Date.now();
      const journey = async () => {
        for (const path of ['/store/clothing', '/collection?world=clothing']) {
          const t = performance.now();
          try {
            const response = await fetch(base + path);
            await response.arrayBuffer();
            if (!response.ok) errors.push(response.status);
          } catch { errors.push('network'); }
          timings.push(performance.now() - t);
        }
      };
      for (let second = 0; second < 10; second++) {
        jobs.push(...Array.from({ length: 6 }, journey));
        await sleep(1000);
      }
      await Promise.all(jobs);
      timings.sort((a, b) => a - b);
      console.log('PRODUCTION_LOCAL_LOAD', JSON.stringify({ journeys: 60, requests: timings.length,
        elapsedMs: Date.now() - start, p95ms: Math.round(timings[Math.floor(timings.length * .95)]), errors: errors.length }));
      assert.equal(errors.length, 0);
    }
  } finally {
    child.kill(); server.closeAllConnections(); server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
