const { performance } = require('node:perf_hooks');

const routes = ['/', '/store/clothing', '/store/shoes', '/collection?world=clothing',
  '/collection?world=shoes', '/collection?q=tees', '/gateway'];

function targetOrigin(raw, approvedOrigin, approved) {
  const url = new URL(raw);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Target must be an origin');
  if (['kapdamafia.vercel.app', 'www.kapdamafia.vercel.app'].includes(url.hostname)) throw Error('Production load testing is prohibited');
  const local = url.protocol === 'http:' && url.hostname === '127.0.0.1';
  if (!local && !(url.protocol === 'https:' && approved === 'true' && approvedOrigin === url.origin)) {
    throw Error('Remote tests require an explicitly approved staging origin');
  }
  return url.origin;
}
function integer(value, fallback, min, max) {
  const n = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw Error('Invalid test limit');
  return n;
}
function percentile(sorted, p) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)] : null;
}

async function run(origin, concurrency, seconds) {
  const samples = [], statuses = {}, started = performance.now(), end = started + seconds * 1000;
  let count = 0, errors = 0, sequence = 0;
  async function worker() {
    while (performance.now() < end) {
      const route = routes[sequence++ % routes.length], start = performance.now();
      try {
        const response = await fetch(origin + route, { redirect: 'error', signal: AbortSignal.timeout(15000) });
        await response.arrayBuffer();
        statuses[response.status] = (statuses[response.status] || 0) + 1;
        if (!response.ok) errors++;
      } catch {
        errors++; statuses.network = (statuses.network || 0) + 1;
      }
      const elapsed = performance.now() - start;
      count++;
      if (samples.length < 100000) samples.push(elapsed);
      else { const index = Math.floor(Math.random() * count); if (index < samples.length) samples[index] = elapsed; }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const elapsedSeconds = (performance.now() - started) / 1000;
  samples.sort((a,b) => a-b);
  const ms = n => n === null ? null : Math.round(n * 10) / 10;
  return { origin, concurrency, requestedSeconds: seconds, elapsedSeconds: ms(elapsedSeconds),
    requests: count, errors, errorRate: count ? errors / count : 0, requestsPerSecond: ms(count / elapsedSeconds),
    latencyMs: { p50: ms(percentile(samples,.5)), p95: ms(percentile(samples,.95)), p99: ms(percentile(samples,.99)) },
    statuses, sampleCount: samples.length };
}
if (require.main === module) {
  (async () => {
    const origin = targetOrigin(process.env.KM_LOAD_ORIGIN || 'http://127.0.0.1:33220',
      process.env.KM_LOAD_APPROVED_STAGING_ORIGIN, process.env.KM_LOAD_STAGING_APPROVED);
    const concurrency = integer(process.env.KM_LOAD_CONCURRENCY, 10, 1, 100);
    const seconds = integer(process.env.KM_LOAD_SECONDS, 15, 1, 120);
    const result = await run(origin, concurrency, seconds);
    console.log(JSON.stringify(result, null, 2));
    if (result.errors) process.exitCode = 1;
  })().catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { targetOrigin, integer, percentile, run };

