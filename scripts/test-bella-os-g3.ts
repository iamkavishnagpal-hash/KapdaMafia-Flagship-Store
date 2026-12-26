import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Use a disposable temp directory so real local data is never touched.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-os-g3-test-'));
process.env.BELLA_OS_DB_PATH = path.join(tmpDir, 'test-g3.db');
process.env.BELLA_OS_BACKUP_DIR = path.join(tmpDir, 'backups');

import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { ensureDemoSeeded } from '../src/lib/bella-os/seed';
import { createSession, resolveSessionByToken } from '../src/lib/bella-os/auth';
import { listCatalog, createQuote, postSale, BusinessError } from '../src/lib/bella-os/engine';
import {
  ensureG3Schema,
  resetG3SchemaCache,
  listReturnsData,
  createCreditNote,
  listExpenses,
  createExpense,
  listShifts,
  openShift,
  closeShift,
} from '../src/lib/bella-os/g3-engine';

async function expectBusinessError(fn: () => Promise<unknown>, expectedCode: string, expectedStatus: number) {
  let caught: unknown;
  try {
    await fn();
  } catch (err) {
    caught = err;
  }
  assert.ok(caught instanceof BusinessError, `Expected BusinessError(${expectedCode}), got ${String(caught)}`);
  assert.equal(caught.code, expectedCode);
  assert.equal(caught.status, expectedStatus);
}

async function run() {
  console.log('1. Initializing base & G3 schemas and seeding demo businesses...');
  const db = await ensureBellaSchema();
  await ensureG3Schema();
  await ensureDemoSeeded();

  const { token: kmToken } = await createSession('usr_demo_owner', 'biz_kapda_mafia', 'loc_km_nit5');
  const kmSession = await resolveSessionByToken(kmToken);
  assert.ok(kmSession, 'Kapda Mafia session should resolve');

  const { token: rlToken } = await createSession('usr_demo_owner', 'biz_roastlab_coffee', 'loc_rl_main');
  const rlSession = await resolveSessionByToken(rlToken);
  assert.ok(rlSession, 'RoastLab session should resolve');

  console.log('2. Opening a cash shift for Kapda Mafia (₹2,000 float = 200000 paise)...');
  const openingCashPaise = 200000;
  const shift = await openShift(kmSession, openingCashPaise);
  assert.equal(shift.status, 'OPEN');
  assert.equal(shift.openingCashPaise, openingCashPaise);

  await expectBusinessError(() => openShift(kmSession, 50000), 'SHIFT_ALREADY_OPEN', 409);

  console.log('3. Posting a CASH sale of 3 units of Tee (to test partial RESTOCK, DAMAGED, and shift math)...');
  const catalog = await listCatalog(kmSession);
  const tee = catalog.find((c) => c.sku === 'KM-TEE-280-BLK-M');
  assert.ok(tee, 'Expected KM-TEE-280-BLK-M in catalog');
  const stockBeforeSale = tee.onHandQty;

  const quote = await createQuote(kmSession, {
    lines: [{ variantId: tee.variantId, qty: 3 }],
    supplyType: 'INTRA_STATE',
  });
  const sale = await postSale(kmSession, {
    idempotencyKey: 'g3-test-sale-001',
    quoteId: quote.quoteId,
    lines: [{ variantId: tee.variantId, qty: 3 }],
    supplyType: 'INTRA_STATE',
    customerName: 'G3 Test Buyer',
    payments: [{ method: 'CASH', amountPaise: quote.totals.grandTotalPaise }],
  });
  assert.equal(sale.totals.grandTotalPaise, quote.totals.grandTotalPaise);

  const afterSaleBal = await db.execute({
    sql: `SELECT on_hand_qty FROM stock_balances WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
    args: [kmSession.activeBusinessId, kmSession.activeLocationId, tee.variantId],
  });
  assert.equal(Number(afterSaleBal.rows[0].on_hand_qty), stockBeforeSale - 3);

  const slRow = await db.execute({
    sql: `SELECT taxable_value_paise, cgst_paise, sgst_paise, igst_paise, cost_total_paise FROM sale_lines WHERE sale_id = ?`,
    args: [sale.saleId],
  });
  const origTaxable = Number(slRow.rows[0].taxable_value_paise);
  const origCgst = Number(slRow.rows[0].cgst_paise);
  const origSgst = Number(slRow.rows[0].sgst_paise);
  const origCost = Number(slRow.rows[0].cost_total_paise);

  console.log('4. Testing RESTOCK credit note (1 unit, CASH refund)...');
  const cnRestock = await createCreditNote(kmSession, {
    invoiceId: sale.invoiceId,
    lines: [{ variantId: tee.variantId, qty: 1, condition: 'RESTOCK' }],
    reason: 'Size exchange',
    refundMethod: 'CASH',
  });
  assert.equal(cnRestock.damagedNotes.length, 0);
  assert.ok(cnRestock.cogsReversalPaise > 0, 'RESTOCK must reverse COGS');

  const afterRestockBal = await db.execute({
    sql: `SELECT on_hand_qty FROM stock_balances WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
    args: [kmSession.activeBusinessId, kmSession.activeLocationId, tee.variantId],
  });
  assert.equal(Number(afterRestockBal.rows[0].on_hand_qty), stockBeforeSale - 2, 'RESTOCK must increment on_hand_qty by 1');

  const restockMov = await db.execute({
    sql: `SELECT movement_type, qty_delta FROM stock_movements WHERE reference_id = ?`,
    args: [cnRestock.creditNoteId],
  });
  assert.equal(restockMov.rows.length, 1);
  assert.equal(String(restockMov.rows[0].movement_type), 'RETURN_RESTOCK');
  assert.equal(Number(restockMov.rows[0].qty_delta), 1);

  console.log('5. Testing DAMAGED credit note (1 unit, CASH refund — must NOT restock)...');
  const cnDamaged = await createCreditNote(kmSession, {
    invoiceId: sale.invoiceId,
    lines: [{ variantId: tee.variantId, qty: 1, condition: 'DAMAGED' }],
    reason: 'Torn seam',
    refundMethod: 'CASH',
  });
  assert.equal(cnDamaged.damagedNotes.length, 1);
  assert.equal(cnDamaged.cogsReversalPaise, 0, 'DAMAGED must NOT reverse COGS to sellable inventory');

  const afterDamagedBal = await db.execute({
    sql: `SELECT on_hand_qty FROM stock_balances WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
    args: [kmSession.activeBusinessId, kmSession.activeLocationId, tee.variantId],
  });
  assert.equal(Number(afterDamagedBal.rows[0].on_hand_qty), stockBeforeSale - 2, 'DAMAGED must NOT increment sellable stock');

  const dmgAudit = await db.execute({
    sql: `SELECT action, detail_json FROM audit_events WHERE business_id = ? AND action = 'return.damage_noted'`,
    args: [kmSession.activeBusinessId],
  });
  assert.equal(dmgAudit.rows.length, 1);
  const dmgDetail = JSON.parse(String(dmgAudit.rows[0].detail_json)) as { movementType: string; restocked: boolean };
  assert.equal(dmgDetail.movementType, 'DAMAGE');
  assert.equal(dmgDetail.restocked, false);

  console.log('6. Testing over-return rejection and final remaining unit exact-sum reversal...');
  await expectBusinessError(
    () =>
      createCreditNote(kmSession, {
        invoiceId: sale.invoiceId,
        lines: [{ variantId: tee.variantId, qty: 2, condition: 'RESTOCK' }],
        reason: 'Attempted over-return',
        refundMethod: 'CASH',
      }),
    'OVER_RETURN',
    409
  );

  // Return final 1 unit via UPI (so it does NOT affect cash drawer math)
  const cnFinal = await createCreditNote(kmSession, {
    invoiceId: sale.invoiceId,
    lines: [{ variantId: tee.variantId, qty: 1, condition: 'RESTOCK' }],
    reason: 'Final unit return',
    refundMethod: 'UPI',
  });

  // Verify exact sum across all 3 partial returns matches original line totals with zero drift
  assert.equal(
    cnRestock.taxableReversalPaise + cnDamaged.taxableReversalPaise + cnFinal.taxableReversalPaise,
    origTaxable,
    'Sum of partial taxable reversals must equal original taxable value exactly'
  );
  assert.equal(
    cnRestock.cgstReversalPaise + cnDamaged.cgstReversalPaise + cnFinal.cgstReversalPaise,
    origCgst,
    'Sum of partial CGST reversals must equal original CGST exactly'
  );
  assert.equal(
    cnRestock.sgstReversalPaise + cnDamaged.sgstReversalPaise + cnFinal.sgstReversalPaise,
    origSgst,
    'Sum of partial SGST reversals must equal original SGST exactly'
  );
  assert.ok(origCost > 0);

  // Now 0 units remain; any further return must fail
  await expectBusinessError(
    () =>
      createCreditNote(kmSession, {
        invoiceId: sale.invoiceId,
        lines: [{ variantId: tee.variantId, qty: 1, condition: 'RESTOCK' }],
        reason: 'Already fully returned',
        refundMethod: 'CASH',
      }),
    'OVER_RETURN',
    409
  );

  console.log('7. Testing operating expense recording and EXPENSE_OPS account provisioning...');
  const expCash = await createExpense(kmSession, {
    category: 'Utilities',
    vendor: 'Local Tea Stall',
    description: 'Staff refreshments',
    amountPaise: 15000, // ₹150.00
    paymentMethod: 'CASH',
  });
  const expUpi = await createExpense(kmSession, {
    category: 'Packaging',
    vendor: 'Faridabad Bags Co.',
    description: 'Kraft carry bags',
    amountPaise: 50000, // ₹500.00
    paymentMethod: 'UPI',
  });
  assert.equal(expCash.amountPaise, 15000);
  assert.equal(expUpi.paymentMethod, 'UPI');

  const expAcct = await db.execute({
    sql: `SELECT code, name, account_type FROM accounts WHERE business_id = ? AND system_key = 'EXPENSE_OPS'`,
    args: [kmSession.activeBusinessId],
  });
  assert.equal(expAcct.rows.length, 1);
  assert.equal(String(expAcct.rows[0].code), '5200');
  assert.equal(String(expAcct.rows[0].name), 'Operating Expenses');

  const expList = await listExpenses(kmSession);
  assert.equal(expList.count, 2);
  assert.equal(expList.totalExpensesPaise, 65000);

  console.log('8. Testing shift close variance math...');
  const expectedCash =
    openingCashPaise +
    sale.totals.grandTotalPaise -
    expCash.amountPaise -
    (cnRestock.totalRefundPaise + cnDamaged.totalRefundPaise);
  const countedCash = expectedCash - 500; // ₹5.00 short

  const closed = await closeShift(kmSession, {
    shiftId: shift.id,
    countedCashPaise: countedCash,
    varianceReason: '₹5 short in coin tray',
  });
  assert.equal(closed.status, 'CLOSED');
  assert.equal(closed.cashSalesPaise, sale.totals.grandTotalPaise);
  assert.equal(closed.cashExpensesPaise, expCash.amountPaise);
  assert.equal(closed.cashRefundsPaise, cnRestock.totalRefundPaise + cnDamaged.totalRefundPaise);
  assert.equal(closed.expectedCashPaise, expectedCash);
  assert.equal(closed.countedCashPaise, countedCash);
  assert.equal(closed.variancePaise, -500);
  assert.equal(closed.varianceReason, '₹5 short in coin tray');

  await expectBusinessError(
    () => closeShift(kmSession, { shiftId: shift.id, countedCashPaise: countedCash }),
    'SHIFT_ALREADY_CLOSED',
    409
  );

  console.log('9. Testing cross-business isolation (RoastLab cannot see or mutate Kapda Mafia data)...');
  const rlReturns = await listReturnsData(rlSession);
  assert.equal(rlReturns.creditNotes.length, 0);
  const rlExpenses = await listExpenses(rlSession);
  assert.equal(rlExpenses.count, 0);
  const rlShifts = await listShifts(rlSession);
  assert.equal(rlShifts.shifts.length, 0);

  await expectBusinessError(
    () =>
      createCreditNote(rlSession, {
        invoiceId: sale.invoiceId,
        lines: [{ variantId: tee.variantId, qty: 1, condition: 'RESTOCK' }],
        reason: 'Cross-tenant attempt',
        refundMethod: 'CASH',
      }),
    'INVOICE_NOT_FOUND',
    404
  );

  await expectBusinessError(
    () => closeShift(rlSession, { shiftId: shift.id, countedCashPaise: 0 }),
    'SHIFT_NOT_FOUND',
    404
  );

  console.log('10. Checking global double-entry GL balance invariant...');
  const glCheck = await db.execute(
    `SELECT COALESCE(SUM(debit_paise), 0) as d, COALESCE(SUM(credit_paise), 0) as c FROM journal_lines`
  );
  const totalDebit = Number(glCheck.rows[0].d);
  const totalCredit = Number(glCheck.rows[0].c);
  assert.equal(totalDebit, totalCredit, `GL unbalanced! Dr ${totalDebit} !== Cr ${totalCredit}`);
  console.log(`    GL balanced: Dr ${totalDebit} paise === Cr ${totalCredit} paise`);

  // Check per-journal balance as well
  const badJournals = await db.execute(`
    SELECT j.id, j.reference_type,
           COALESCE(SUM(jl.debit_paise), 0) as d,
           COALESCE(SUM(jl.credit_paise), 0) as c
    FROM journals j
    JOIN journal_lines jl ON jl.journal_id = j.id
    GROUP BY j.id
    HAVING d != c
  `);
  assert.equal(badJournals.rows.length, 0, 'Found unbalanced individual journal(s)');

  resetG3SchemaCache();
  resetBellaDbConnection();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore transient Windows SQLite WAL handle cleanup error
  }
  console.log('ALL G3 TESTS PASSED!');
}

run().catch((err) => {
  console.error('G3 TEST FAILED:', err);
  resetG3SchemaCache();
  resetBellaDbConnection();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
  process.exit(1);
});
