const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const HOST = '127.0.0.1';
const API = '/api/business/v1';
const SKU = 'FIXTURE-HTTP-RESTART';
const PASSWORD = 'Synthetic HTTP restart password';
const TOTAL = 10_500;
const START_TIMEOUT_MS = 75_000;

async function runServer() {
  assert.ok(process.send, 'Start the server through the test coordinator');
  const next = require('next');
  let handler;
  const server = http.createServer((req, res) => {
    if (handler) {
      void handler(req, res);
    } else {
      res.writeHead(503).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, HOST, resolve);
  });
  const { port } = server.address();
  const app = next({ dir: process.cwd(), dev: true, webpack: true, hostname: HOST, port, httpServer: server });
  const close = async () => {
    const stopped = new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    server.closeAllConnections();
    await stopped;
    await app.close();
  };
  try {
    await app.prepare();
    handler = app.getRequestHandler();
    const finish = Promise.race([once(process, 'message'), once(process, 'disconnect')]);
    process.send({ type: 'ready', port });
    const [command] = await finish;
    assert.ok(command === undefined || command.type === 'stop');
  } finally {
    await close();
    if (process.connected) process.disconnect();
  }
  // Next dev can retain process-wide watchers after its request server has closed.
  process.exit(0);
}

async function start(env) {
  const server = fork(__filename, ['--server'], { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  const stopped = once(server, 'exit');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), START_TIMEOUT_MS);
  try {
    const [{ type, port }] = await Promise.race([
      once(server, 'message', { signal: controller.signal }),
      stopped.then(([code, signal]) => { throw new Error(`Next exited during startup (${code}, ${signal})`); }),
    ]);
    assert.equal(type, 'ready');
    assert.ok(Number.isInteger(port) && port > 0);
    return { server, stopped, origin: `http://${HOST}:${port}` };
  } catch (error) {
    server.kill();
    throw error;
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

async function stop(instance) {
  if (!instance) return;
  const { server, stopped } = instance;
  let timeout;
  try {
    if (server.connected) server.send({ type: 'stop' });
    const [code, signal] = await Promise.race([
      stopped,
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Next did not exit cleanly')), 15_000);
      }),
    ]);
    assert.equal(signal, null);
    assert.equal(code, 0);
  } catch (error) {
    if (server.exitCode === null && server.signalCode === null) server.kill();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function createClient(origin) {
  let cookie;
  async function request(route, expectedStatus, body) {
    const headers = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(origin + API + route, {
      headers,
      method: body === undefined ? 'GET' : 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(START_TIMEOUT_MS),
    });
    const text = await response.text();
    assert.equal(response.status, expectedStatus, `${route} returned ${response.status}: ${text.slice(0, 300)}`);
    const sessionCookie = response.headers.getSetCookie().find((value) => value.startsWith('bella_os_session='));
    if (sessionCookie) {
      assert.match(sessionCookie, /;\s*HttpOnly\b/i);
      cookie = sessionCookie.split(';', 1)[0];
    }
    return JSON.parse(text);
  }
  return {
    request,
    async login(email) {
      const result = await request('/auth/login', 200, { email, password: PASSWORD });
      assert.equal(result.ok, true);
      assert.ok(cookie, 'Expected a server-issued session cookie');
      return cookie;
    },
  };
}

async function runTest() {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-http-restart-'));
  const distDir = path.join('.next', path.basename(fixture));
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    NEXT_TELEMETRY_DISABLED: '1',
    BELLA_OS_DEMO: '1',
    BELLA_OS_DEMO_PASSWORD: PASSWORD,
    BELLA_OS_DB_PATH: path.join(fixture, 'restart.db'),
    BELLA_OS_BACKUP_DIR: path.join(fixture, 'backups'),
    KM_NEXT_DIST_DIR: distDir,
  };
  let current;
  try {
    current = await start(env);
    const setup = createClient(current.origin);
    await setup.login('owner@kapdamafia.local');
    const { variantId } = await setup.request('/catalog', 201, {
      name: 'Synthetic HTTP restart fixture', sku: SKU, openingQty: 2,
      hsnSac: '6109', gstRateBps: 500, taxMode: 'EXCLUSIVE',
      unitPricePaise: 10_000, unitCostPaise: 3_000,
    });
    assert.ok(variantId);
    const first = createClient(current.origin);
    const firstCookie = await first.login('cashier@kapdamafia.local');
    const preSale = await first.request(`/catalog?q=${SKU}`, 200);
    assert.equal(preSale.items.length, 1);
    assert.equal(preSale.items[0].onHandQty, 2);
    const lines = [{ variantId, qty: 1 }];
    const { quoteId, totals } = await first.request('/pos/quote', 200, { lines });
    assert.ok(quoteId);
    assert.equal(totals.grandTotalPaise, TOTAL);
    const sale = {
      idempotencyKey: 'synthetic-http-restart-sale', quoteId, lines,
      payments: [{ method: 'CASH', amountPaise: TOTAL }],
    };
    const receipt = await first.request('/pos/sale', 201, sale);
    assert.equal(receipt.replayed, false);
    assert.ok(receipt.invoiceId);
    assert.equal(receipt.totals.grandTotalPaise, TOTAL);
    const initialPid = current.server.pid;
    const beforeRestart = current;
    current = null;
    await stop(beforeRestart);

    current = await start(env);
    assert.notEqual(current.server.pid, initialPid, 'Expected a fresh server process');
    const second = createClient(current.origin);
    await second.request('/catalog', 401);
    assert.notEqual(await second.login('owner@kapdamafia.local'), firstCookie);
    const stock = await second.request(`/catalog?q=${SKU}`, 200);
    assert.equal(stock.items.length, 1);
    assert.equal(stock.items[0].variantId, variantId);
    assert.equal(stock.items[0].onHandQty, 1);
    assert.equal(stock.items[0].availableQty, 1);
    const replay = await second.request('/pos/sale', 200, sale);
    assert.deepEqual(replay, { ...receipt, replayed: true });
    const report = await second.request('/reports/daily', 200);
    assert.equal(report.salesSummary.invoiceCount, 1);
    assert.equal(report.salesSummary.grossCollectionsPaise, TOTAL);
    assert.equal(report.salesSummary.cogsPaise, 3_000);
    assert.deepEqual(report.tenders, [{ method: 'CASH', amountPaise: TOTAL }]);
    assert.equal(report.trialBalance.totalDebitPaise, report.trialBalance.totalCreditPaise);
    assert.equal(report.recentInvoices.length, 1);
    assert.equal(report.recentInvoices[0].id, receipt.invoiceId);
    assert.equal(report.recentInvoices[0].invoiceNumber, receipt.invoiceNumber);
    const afterReplay = await second.request(`/catalog?q=${SKU}`, 200);
    assert.equal(afterReplay.items[0].availableQty, 1);
    const afterRestart = current;
    current = null;
    await stop(afterRestart);
    console.log('A08 HTTP passed: two Next processes, independent logins, persisted invoice and stock, reconciled totals, stable replay and no second deduction.');
  } finally {
    await stop(current);
    try {
      fs.rmSync(fixture, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch (error) {
      if (!['EPERM', 'EBUSY'].includes(error.code)) throw error;
      console.warn('The OS is still holding the disposable HTTP test database directory.');
    }
  }
}

(process.argv[2] === '--server' ? runServer() : runTest()).catch((error) => {
  console.error(error);
  process.exitCode = 1;
  if (process.connected) process.disconnect();
});
