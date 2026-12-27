import assert from 'node:assert/strict';
import { fork, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createSession, resolveSessionByToken } from '../src/lib/bella-os/auth';
import { createCatalogItem } from '../src/lib/bella-os/catalog-write';
import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { BusinessError, createQuote, getDailyReport, listCatalog, postSale } from '../src/lib/bella-os/engine';
import type { PostedSaleReceipt } from '../src/lib/bella-os/engine';
import { ensureDemoSeeded } from '../src/lib/bella-os/seed';

const SKU = 'FIXTURE-POS-LAST-UNIT';
const BUSINESS = 'biz_kapda_mafia';
const LOCATION = 'loc_km_nit5';
const CASH_AMOUNT = 10_500;
const TIMEOUT_MS = 30_000;

type Request = Parameters<typeof postSale>[1];
type Winner = { type: 'posted'; receipt: PostedSaleReceipt; request: Request; pid: number };
type Loser = { type: 'rejected'; code: string; status: number; pid: number };
type Outcome = Winner | Loser;

function startWorker(mode: string, env: NodeJS.ProcessEnv, args: string[]) {
  return fork(path.join(process.cwd(), 'scripts', 'run-bella-ts.cjs'), [__filename, mode, ...args], {
    env,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
}

async function readMessage<T>(child: ChildProcess, label: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const [message] = await Promise.race([
      once(child, 'message', { signal: controller.signal }),
      once(child, 'exit', { signal: controller.signal }).then(([code, signal]) => {
        throw new Error(`${label}: worker exited early (code ${code}, signal ${signal})`);
      }),
    ]);
    return message as T;
  } catch (error) {
    if (controller.signal.aborted) throw new Error(`${label}: worker timed out`);
    throw error;
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

function sendToParent(message: object): Promise<void> {
  return new Promise((resolve, reject) => {
    assert.ok(process.send);
    process.send(message, (error) => error ? reject(error) : resolve());
  });
}

async function device(token: string, key: string) {
  const session = await resolveSessionByToken(token);
  assert.ok(session, 'Device must use an authorized cashier session');
  const [item] = await listCatalog(session, SKU);
  assert.equal(item?.availableQty, 1);
  const lines = [{ variantId: item.variantId, qty: 1 }];
  const quote = await createQuote(session, { lines });
  assert.equal(quote.totals.grandTotalPaise, CASH_AMOUNT);
  const request: Request = {
    idempotencyKey: key,
    lines,
    quoteId: quote.quoteId,
    payments: [{ method: 'CASH', amountPaise: CASH_AMOUNT }],
  };
  const start = once(process, 'message');
  await sendToParent({ type: 'ready', pid: process.pid, quoteId: quote.quoteId });
  const [{ startAt }] = await start as [{ startAt: number }];
  await delay(Math.max(0, startAt - Date.now()));
  let outcome: Outcome;
  try {
    const receipt = await postSale(session, request);
    outcome = { type: 'posted', receipt, request, pid: process.pid };
  } catch (error) {
    if (!(error instanceof BusinessError)) throw error;
    outcome = { type: 'rejected', code: error.code, status: error.status, pid: process.pid };
  }
  await sendToParent(outcome);
}

async function verifyAfterRestart(ownerToken: string, cashierToken: string, result: string) {
  const winner = JSON.parse(result) as Winner;
  const session = await resolveSessionByToken(ownerToken);
  const cashier = await resolveSessionByToken(cashierToken);
  assert.ok(session, 'Owner session must survive a process restart');
  assert.ok(cashier, 'Authorized second device must remain able to read inventory');
  const [item] = await listCatalog(cashier, SKU);
  assert.equal(item?.availableQty, 0);
  assert.equal(item?.onHandQty, 0);

  const db = await ensureBellaSchema();
  const persisted = await db.execute({
    sql: `SELECT s.grand_total_paise, i.id AS invoice, i.snapshot_json,
      (SELECT COUNT(*) FROM payments WHERE business_id = s.business_id AND sale_id = s.id) AS payment_count,
      (SELECT SUM(amount_paise) FROM payments WHERE business_id = s.business_id AND sale_id = s.id) AS paid,
      (SELECT COUNT(*) FROM stock_movements WHERE business_id = s.business_id
        AND variant_id = ? AND movement_type = 'SALE') AS movements,
      (SELECT SUM(qty_delta) FROM stock_movements WHERE business_id = s.business_id
        AND variant_id = ? AND movement_type = 'SALE') AS stock_delta,
      (SELECT COUNT(*) FROM idempotency_keys WHERE business_id = s.business_id AND operation = 'POS_SALE') AS keys
      FROM sales s JOIN invoices i ON i.sale_id = s.id AND i.business_id = s.business_id
      WHERE s.business_id = ? AND s.id = ?`,
    args: [item.variantId, item.variantId, BUSINESS, winner.receipt.saleId],
  });
  assert.equal(persisted.rows.length, 1);
  const row = persisted.rows[0];
  assert.equal(row.invoice, winner.receipt.invoiceId);
  assert.equal(row.grand_total_paise, CASH_AMOUNT);
  assert.equal(row.payment_count, 1);
  assert.equal(row.paid, CASH_AMOUNT);
  assert.equal(row.movements, 1);
  assert.equal(row.stock_delta, -1);
  assert.equal(row.keys, 1);
  assert.equal(JSON.parse(String(row.snapshot_json)).invoiceNumber, winner.receipt.invoiceNumber);
  const lines = await db.execute({
    sql: `SELECT SUM(debit_paise) AS debit, SUM(credit_paise) AS credit
      FROM journal_lines WHERE business_id = ? AND journal_id = ?`,
    args: [BUSINESS, winner.receipt.journalId],
  });
  assert.equal(lines.rows[0].debit, CASH_AMOUNT + 3_000);
  assert.equal(lines.rows[0].credit, lines.rows[0].debit);

  const report = await getDailyReport(session);
  assert.equal(report.salesSummary.invoiceCount, 1);
  assert.equal(report.salesSummary.grossCollectionsPaise, CASH_AMOUNT);
  assert.deepEqual(report.tenders, [{ method: 'CASH', amountPaise: CASH_AMOUNT }]);
  assert.equal(report.trialBalance.totalDebitPaise, report.trialBalance.totalCreditPaise);
  assert.deepEqual(await postSale(cashier, winner.request), { ...winner.receipt, replayed: true });
  await sendToParent({ type: 'verified', pid: process.pid });
}

async function run() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-pos-race-'));
  Object.assign(process.env, {
    NODE_ENV: 'development',
    BELLA_OS_DEMO: '1',
    BELLA_OS_DEMO_PASSWORD: 'Synthetic POS race password',
    BELLA_OS_DB_PATH: path.join(tempDir, 'race.db'),
    BELLA_OS_BACKUP_DIR: path.join(tempDir, 'backups'),
  });
  const children: ChildProcess[] = [];
  try {
    await ensureDemoSeeded();
    const owner = (await createSession('usr_demo_owner', BUSINESS, LOCATION)).token;
    const cashierA = (await createSession('usr_demo_cashier', BUSINESS, LOCATION)).token;
    const cashierB = (await createSession('usr_demo_cashier', BUSINESS, LOCATION)).token;
    const session = await resolveSessionByToken(owner);
    assert.ok(session);
    await createCatalogItem(session, {
      name: 'Synthetic last-unit race item', sku: SKU, hsnSac: '6109', gstRateBps: 500,
      taxMode: 'EXCLUSIVE', unitPricePaise: 10_000, unitCostPaise: 3_000, openingQty: 1,
    });
    // The setup connection closes before the independent device processes start.
    resetBellaDbConnection();
    const first = startWorker('device', process.env, [cashierA, 'race-device-a']);
    children.push(first);
    const readyA = await readMessage<{ type: 'ready'; pid: number; quoteId: string }>(first, 'device A ready');
    const second = startWorker('device', process.env, [cashierB, 'race-device-b']);
    children.push(second);
    const readyB = await readMessage<typeof readyA>(second, 'device B ready');
    assert.equal(readyA.type, 'ready');
    assert.equal(readyB.type, 'ready');
    assert.notEqual(readyA.pid, readyB.pid);
    assert.notEqual(readyA.quoteId, readyB.quoteId);
    const exits = children.map((child) => once(child, 'exit'));
    const outcomes = children.map((child, index) => readMessage<Outcome>(child, `device ${index + 1} outcome`));
    const startAt = Date.now() + 300;
    for (const child of children) child.send({ startAt });
    const [resultA, resultB] = await Promise.all(outcomes);
    const winner = [resultA, resultB].filter((result): result is Winner => result.type === 'posted');
    const loser = [resultA, resultB].filter((result): result is Loser => result.type === 'rejected');
    assert.equal(winner.length, 1, JSON.stringify([resultA, resultB]));
    assert.equal(loser.length, 1);
    assert.equal(winner[0].receipt.replayed, false);
    assert.equal(loser[0].code, 'INSUFFICIENT_STOCK');
    assert.equal(loser[0].status, 409);
    for (const [code] of await Promise.all(exits)) assert.equal(code, 0);

    const verifier = startWorker('restart', process.env, [owner, cashierB, JSON.stringify(winner[0])]);
    children.push(verifier);
    const verifierExit = once(verifier, 'exit');
    const report = await readMessage<{ type: 'verified'; pid: number }>(verifier, 'restart verification');
    assert.equal(report.type, 'verified');
    assert.ok(report.pid !== readyA.pid && report.pid !== readyB.pid);
    assert.equal((await verifierExit)[0], 0);
    console.log('A06/A08 passed: independent devices raced for one unit, one sale posted, one got stock conflict; fresh process reconciled invoice, payment, ledger, report and replay.');
  } finally {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    }
    resetBellaDbConnection();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch (error) {
      if (!['EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
      console.warn('The OS is still holding the disposable test database directory.');
    }
  }
}

const [mode, ...params] = process.argv.slice(2);
const task = mode === 'device' ? device(params[0], params[1])
  : mode === 'restart' ? verifyAfterRestart(params[0], params[1], params[2])
  : run();
task.catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  resetBellaDbConnection();
  if (process.connected) process.disconnect();
});
