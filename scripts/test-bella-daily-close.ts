import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSession, resolveSessionByToken, type SessionContext } from '../src/lib/bella-os/auth';
import { createCatalogItem } from '../src/lib/bella-os/catalog-write';
import { getDailyClose, InvalidReportDate } from '../src/lib/bella-os/daily-close';
import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { createQuote, getDailyReport, postSale } from '../src/lib/bella-os/engine';
import { createCreditNote, createExpense, type PaymentMethod } from '../src/lib/bella-os/g3-engine';
import { AuthorizationError } from '../src/lib/bella-os/rbac';
import { ensureDemoSeeded } from '../src/lib/bella-os/seed';

const TARGET = '2026-06-21';
const START = '2026-06-20T18:30:00.000Z';
const END = '2026-06-21T18:30:00.000Z';
const BEFORE = '2026-06-20T18:29:59.999Z';
const INSIDE = '2026-06-20T20:00:00.000Z';
const LAST = '2026-06-21T18:29:59.999Z';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-daily-close-'));
Object.assign(process.env, {
  NODE_ENV: 'development',
  BELLA_OS_DEMO: '1',
  BELLA_OS_DEMO_PASSWORD: 'Synthetic daily close test password',
  BELLA_OS_DB_PATH: path.join(tmp, 'close.db'),
});

async function readSession(businessId: string, locationId: string, userId = 'usr_demo_owner') {
  const { token } = await createSession(userId, businessId, locationId);
  const session = await resolveSessionByToken(token);
  assert.ok(session);
  return session;
}

async function addItem(session: SessionContext) {
  return createCatalogItem(session, {
    name: 'Fixture daily-close item', sku: `CLOSE-${session.activeLocationId}`,
    hsnSac: '6109', gstRateBps: 500, taxMode: 'EXCLUSIVE',
    unitPricePaise: 10_000, unitCostPaise: 3_000, openingQty: 10,
  });
}

async function sale(
  session: SessionContext,
  variantId: string,
  key: string,
  qty: number,
  createdAt: string,
  paidAt: string,
  payments: Array<{ method: PaymentMethod; amountPaise: number }>,
) {
  const lines = [{ variantId, qty }];
  const { quoteId } = await createQuote(session, { lines });
  const receipt = await postSale(session, { idempotencyKey: `close-fixture-${key}`, quoteId, lines, payments });
  const db = await ensureBellaSchema();
  // Preserve the actual transaction values and change only this disposable fixture's event times.
  await db.execute({ sql: 'UPDATE sales SET created_at = ? WHERE id = ?', args: [createdAt, receipt.saleId] });
  await db.execute({ sql: 'UPDATE payments SET created_at = ? WHERE sale_id = ?', args: [paidAt, receipt.saleId] });
  return receipt;
}

async function expense(session: SessionContext, amountPaise: number, paymentMethod: PaymentMethod, at: string) {
  const item = await createExpense(session, {
    category: 'Fixture', vendor: 'Synthetic vendor', description: 'Date window test expense', amountPaise, paymentMethod,
  });
  const db = await ensureBellaSchema();
  await db.execute({ sql: 'UPDATE expenses SET created_at = ? WHERE id = ?', args: [at, item.id] });
}

async function run() {
  const db = await ensureBellaSchema();
  await ensureDemoSeeded();
  const businessId = 'biz_kapda_mafia';
  const primaryLocation = 'loc_km_nit5';
  const otherLocation = 'loc_fixture_second';
  const primary = await readSession(businessId, primaryLocation);
  const roaster = await readSession('biz_roastlab_coffee', 'loc_rl_main');
  const cashier = await readSession(businessId, primaryLocation, 'usr_demo_cashier');

  const empty = await getDailyClose(primary, TARGET);
  assert.equal(empty.sales.count, 0);
  assert.equal(empty.refunds.count, 0);
  assert.equal(empty.expenses.count, 0);
  assert.equal(empty.tenders.length, 3);
  assert.ok(empty.tenders.every((tender) => tender.netRecordedMovementPaise === 0));
  assert.deepEqual(empty.day, {
    date: TARGET, timeZone: 'Asia/Kolkata', startInclusive: START, endExclusive: END,
  });
  const now = new Date();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' }).format(now);
  assert.equal((await getDailyClose(primary)).day.date, today);
  for (const invalid of ['', '2026-6-21', '2026-02-29', '2026-06-21T00:00:00Z', '2026-06-31']) {
    await assert.rejects(() => getDailyClose(primary, invalid), InvalidReportDate);
  }
  assert.equal((await getDailyClose(primary, '2028-02-29')).sales.count, 0);
  await assert.rejects(() => getDailyClose(cashier, TARGET), AuthorizationError);

  await db.execute({
    sql: `INSERT INTO locations (id, business_id, code, name, city, state_code, is_default, created_at)
      VALUES (?, ?, 'FIXTURE-ALT', 'Second fixture location', 'Faridabad', '06', 0, ?)`,
    args: [otherLocation, businessId, START],
  });
  const alternate = await readSession(businessId, otherLocation);
  assert.equal(alternate.activeLocationId, otherLocation);
  const item = await addItem(primary);
  const alternateItem = await addItem(alternate);
  const otherBusinessItem = await addItem(roaster);
  const oldInvoice = await sale(primary, item.variantId, 'previous', 2, BEFORE, INSIDE, [
    { method: 'UPI', amountPaise: 21_000 },
  ]);
  await sale(primary, item.variantId, 'at-open', 1, START, START, [
    { method: 'CASH', amountPaise: 4_000 }, { method: 'CARD', amountPaise: 6_500 },
  ]);
  await sale(primary, item.variantId, 'next-day', 1, END, END, [
    { method: 'CARD', amountPaise: 10_500 },
  ]);
  await sale(alternate, alternateItem.variantId, 'other-location', 1, INSIDE, INSIDE, [
    { method: 'CASH', amountPaise: 10_500 },
  ]);
  await sale(roaster, otherBusinessItem.variantId, 'other-business', 1, INSIDE, INSIDE, [
    { method: 'CASH', amountPaise: 10_500 },
  ]);
  const refund = await createCreditNote(primary, {
    invoiceId: oldInvoice.invoiceId,
    lines: [{ variantId: item.variantId, qty: 1, condition: 'RESTOCK' }],
    reason: 'Synthetic return of previous business day sale', refundMethod: 'UPI',
  });
  await db.execute({ sql: 'UPDATE credit_notes SET created_at = ? WHERE id = ?', args: [LAST, refund.creditNoteId] });
  await expense(primary, 1_500, 'CASH', START);
  await expense(primary, 900, 'CARD', END);
  await expense(alternate, 800, 'UPI', INSIDE);
  await expense(roaster, 700, 'UPI', INSIDE);

  const report = await getDailyClose(primary, TARGET);
  assert.equal(report.business.id, businessId);
  assert.equal(report.location.id, primaryLocation);
  assert.deepEqual(report.sales, {
    count: 1, taxablePaise: 10_000, taxPaise: 500, discountPaise: 0, billedPaise: 10_500, cogsPaise: 3_000,
  });
  assert.deepEqual(report.refunds, {
    count: 1, taxableReversalPaise: 10_000, taxReversalPaise: 500, refundedPaise: 10_500, cogsReversalPaise: 3_000,
  });
  assert.deepEqual(report.expenses, { count: 1, recordedPaise: 1_500 });
  assert.deepEqual(report.tenders, [
    { method: 'CASH', paymentsPaise: 4_000, refundsPaise: 0, expensesPaise: 1_500, netRecordedMovementPaise: 2_500 },
    { method: 'UPI', paymentsPaise: 21_000, refundsPaise: 10_500, expensesPaise: 0, netRecordedMovementPaise: 10_500 },
    { method: 'CARD', paymentsPaise: 6_500, refundsPaise: 0, expensesPaise: 0, netRecordedMovementPaise: 6_500 },
  ]);
  const before = await getDailyClose(primary, '2026-06-20');
  assert.equal(before.sales.billedPaise, 21_000);
  assert.equal(before.refunds.count, 0);
  assert.ok(before.tenders.every((tender) => tender.paymentsPaise === 0));
  const after = await getDailyClose(primary, '2026-06-22');
  assert.equal(after.sales.count, 1);
  assert.equal(after.refunds.count, 0);
  assert.deepEqual(after.tenders[2], {
    method: 'CARD', paymentsPaise: 10_500, refundsPaise: 0, expensesPaise: 900, netRecordedMovementPaise: 9_600,
  });
  const atAlternate = await getDailyClose(alternate, TARGET);
  assert.equal(atAlternate.sales.billedPaise, 10_500);
  assert.equal(atAlternate.expenses.recordedPaise, 800);
  const atRoaster = await getDailyClose(roaster, TARGET);
  assert.equal(atRoaster.sales.billedPaise, 10_500);
  assert.equal(atRoaster.expenses.recordedPaise, 700);
  assert.equal((await getDailyReport(primary)).salesSummary.invoiceCount, 4);
  console.log('Daily close passed: IST boundaries, independent posting times, tender totals, prior-sale return, location and business scope, RBAC, valid/invalid dates and unchanged all-time report.');
}

run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  resetBellaDbConnection();
  try {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  } catch (error) {
    if (!['EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    console.warn('The OS is still holding the disposable daily close test database directory.');
  }
});
