import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Use a disposable temp directory so real local data is never touched.
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-os-test-'));
process.env.BELLA_OS_DB_PATH = path.join(tmpDir, 'test.db');
process.env.BELLA_OS_BACKUP_DIR = path.join(tmpDir, 'backups');

import { ensureBellaSchema, createVerifiedBackup, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { ensureDemoSeeded } from '../src/lib/bella-os/seed';
import { computeTotals } from '../src/lib/bella-os/money';
import { createSession, resolveSessionByToken, verifyPassword } from '../src/lib/bella-os/auth';
import { hasPermission } from '../src/lib/bella-os/rbac';
import { listCatalog, createQuote, postSale, getDailyReport, BusinessError } from '../src/lib/bella-os/engine';

async function run() {
  console.log('1. Testing exact integer-paise GST math (incl. synthetic ₹2,999 item @ 12%)...');
  const single = computeTotals(
    [{ variantId: 'v1', sku: 'KM-HD-500', name: 'Hoodie', hsnSac: '6110', unitPricePaise: 299900, qty: 1, gstRateBps: 1200, taxMode: 'EXCLUSIVE', unitCostPaise: 118000 }],
    'INTRA_STATE',
    false
  );
  assert.equal(single.taxableTotalPaise, 299900);
  assert.equal(single.taxTotalPaise, 35988);
  assert.equal(single.cgstTotalPaise + single.sgstTotalPaise, 35988);
  assert.equal(single.rawGrandTotalPaise, 335888, '₹2,999 + 12% GST must equal exact ₹3,358.88 (335888 paise)');

  const mixed = computeTotals(
    [
      { variantId: 'v1', sku: 'TEE', name: 'Tee 5%', hsnSac: '6109', unitPricePaise: 144900, qty: 1, gstRateBps: 500, taxMode: 'EXCLUSIVE', unitCostPaise: 58000 },
      { variantId: 'v2', sku: 'HOODIE', name: 'Hoodie 12%', hsnSac: '6110', unitPricePaise: 299900, qty: 1, gstRateBps: 1200, taxMode: 'EXCLUSIVE', unitCostPaise: 118000 },
    ],
    'INTRA_STATE',
    true
  );
  assert.equal(mixed.taxBreakdown.length, 2);
  assert.equal(mixed.cgstTotalPaise + mixed.sgstTotalPaise, mixed.taxTotalPaise);
  assert.equal(mixed.taxableTotalPaise + mixed.taxTotalPaise + mixed.roundOffPaise, mixed.grandTotalPaise);

  console.log('2. Testing schema creation, idempotent seed & password hashing...');
  await ensureBellaSchema();
  const seedResult = await ensureDemoSeeded();
  assert.equal(seedResult.seeded, true);
  const db = await ensureBellaSchema();
  const userRow = await db.execute({ sql: 'SELECT id, password_hash FROM users WHERE email = ?', args: ['owner@kapdamafia.local'] });
  assert.equal(verifyPassword('BellaDemo#2026', String(userRow.rows[0].password_hash)), true);
  assert.equal(verifyPassword('WrongPassword', String(userRow.rows[0].password_hash)), false);

  console.log('3. Testing RBAC matrix...');
  assert.equal(hasPermission('owner', 'backup:manage'), true);
  assert.equal(hasPermission('owner', 'reports:read'), true);
  assert.equal(hasPermission('cashier', 'pos:sell'), true);
  assert.equal(hasPermission('cashier', 'backup:manage'), false);
  assert.equal(hasPermission('cashier', 'reports:read'), false);

  console.log('4. Creating owner session for Kapda Mafia...');
  const { token } = await createSession('usr_demo_owner', 'biz_kapda_mafia', 'loc_km_nit5');
  const session = await resolveSessionByToken(token);
  assert.ok(session);
  assert.equal(session.activeBusinessId, 'biz_kapda_mafia');

  console.log('5. Testing catalog listing & multi-business isolation...');
  const kmItems = await listCatalog(session);
  assert.ok(kmItems.length >= 6);
  const hoodie = kmItems.find((i) => i.sku === 'KM-HD-500-COAL-L')!;
  const tee = kmItems.find((i) => i.sku === 'KM-TEE-280-BLK-M')!;
  assert.ok(hoodie && tee);

  // Attempting to quote a RoastLab variant inside Kapda Mafia session MUST fail (404).
  await assert.rejects(
    () => createQuote(session, { lines: [{ variantId: 'var_rl_fw_reg', qty: 1 }] }),
    (err: unknown) => err instanceof BusinessError && err.status === 404
  );

  console.log('6. Testing Quote -> Sale exact equality & atomic stock deduction...');
  const stockBefore = hoodie.onHandQty;
  const quote = await createQuote(session, {
    lines: [
      { variantId: hoodie.variantId, qty: 1 },
      { variantId: tee.variantId, qty: 2 },
    ],
    supplyType: 'INTRA_STATE',
  });
  await assert.rejects(
    () => postSale(session, {
      idempotencyKey: 'test_quote_supply_mismatch',
      quoteId: quote.quoteId,
      lines: [{ variantId: hoodie.variantId, qty: 1 }, { variantId: tee.variantId, qty: 2 }],
      supplyType: 'INTER_STATE',
      payments: [{ method: 'CASH', amountPaise: quote.totals.grandTotalPaise }],
    }),
    (err: unknown) => err instanceof BusinessError && err.code === 'QUOTE_DETAILS_MISMATCH'
  );
  await assert.rejects(
    () => postSale({ ...session, activeLocationId: 'other-location' }, {
      idempotencyKey: 'test_quote_location_mismatch',
      quoteId: quote.quoteId,
      lines: [{ variantId: hoodie.variantId, qty: 1 }, { variantId: tee.variantId, qty: 2 }],
      supplyType: 'INTRA_STATE',
      payments: [{ method: 'CASH', amountPaise: quote.totals.grandTotalPaise }],
    }),
    (err: unknown) => err instanceof BusinessError && err.code === 'QUOTE_DETAILS_MISMATCH'
  );
  const receipt = await postSale(session, {
    idempotencyKey: 'test_idem_sale_001',
    quoteId: quote.quoteId,
    lines: [
      { variantId: hoodie.variantId, qty: 1 },
      { variantId: tee.variantId, qty: 2 },
    ],
    supplyType: 'INTRA_STATE',
    customerName: 'Aarav Test',
    payments: [{ method: 'UPI', amountPaise: quote.totals.grandTotalPaise, reference: 'UTR123456' }],
  });
  assert.equal(receipt.replayed, false);
  assert.equal(receipt.totals.grandTotalPaise, quote.totals.grandTotalPaise, 'Invoice total MUST match quote total');
  assert.equal(receipt.payments[0].evidenceType, 'MANUAL_REFERENCE', 'Manual UPI must not claim PROVIDER_VERIFIED');

  const afterItems = await listCatalog(session);
  const hoodieAfter = afterItems.find((i) => i.sku === 'KM-HD-500-COAL-L')!;
  assert.equal(hoodieAfter.onHandQty, stockBefore - 1);

  console.log('7. Testing idempotency replay & payload conflict (409)...');
  const replay = await postSale(session, {
    idempotencyKey: 'test_idem_sale_001',
    quoteId: quote.quoteId,
    lines: [
      { variantId: hoodie.variantId, qty: 1 },
      { variantId: tee.variantId, qty: 2 },
    ],
    supplyType: 'INTRA_STATE',
    customerName: 'Aarav Test',
    payments: [{ method: 'UPI', amountPaise: quote.totals.grandTotalPaise, reference: 'UTR123456' }],
  });
  assert.equal(replay.replayed, true);
  assert.equal(replay.invoiceNumber, receipt.invoiceNumber);

  await assert.rejects(
    () =>
      postSale(session, {
        idempotencyKey: 'test_idem_sale_001',
        lines: [{ variantId: hoodie.variantId, qty: 2 }],
        payments: [{ method: 'CASH', amountPaise: 999900 }],
      }),
    (err: unknown) => err instanceof BusinessError && err.status === 409 && err.code === 'IDEMPOTENCY_CONFLICT'
  );

  console.log('8. Testing insufficient stock rejection (zero partial write)...');
  const oversellQuote = await createQuote(session, { lines: [{ variantId: hoodie.variantId, qty: 999 }], supplyType: 'INTRA_STATE' });
  await assert.rejects(
    () =>
      postSale(session, {
        idempotencyKey: 'test_idem_oversell_999',
        quoteId: oversellQuote.quoteId,
        lines: [{ variantId: hoodie.variantId, qty: 999 }],
        supplyType: 'INTRA_STATE',
        payments: [{ method: 'CASH', amountPaise: oversellQuote.totals.grandTotalPaise }],
      }),
    (err: unknown) => err instanceof BusinessError && err.status === 409 && err.code === 'INSUFFICIENT_STOCK'
  );

  console.log('9. Testing balanced Trial Balance & Daily Close report...');
  const report = await getDailyReport(session);
  assert.equal(report.salesSummary.invoiceCount, 1);
  assert.equal(report.trialBalance.isBalanced, true, 'Trial balance MUST be strictly balanced');
  assert.equal(report.trialBalance.totalDebitPaise, report.trialBalance.totalCreditPaise);

  console.log('10. Testing verified backup snapshot (VACUUM INTO + SHA-256 + GL check)...');
  const backup = await createVerifiedBackup();
  assert.ok(fs.existsSync(backup.filePath));
  assert.equal(backup.counts.sales, 1);
  assert.equal(backup.counts.invoices, 1);
  assert.equal(backup.sha256.length, 64);

  resetBellaDbConnection();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // Windows may briefly hold SQLite WAL handle on exit
  }
  console.log('\n✅ ALL 10 BELLA BUSINESS OS ACCEPTANCE CHECKS PASSED!');
}

run().catch((err) => {
  console.error('❌ ACCEPTANCE TEST FAILED:', err);
  resetBellaDbConnection();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
  process.exit(1);
});
