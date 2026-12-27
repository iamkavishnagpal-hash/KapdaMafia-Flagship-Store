import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSession, resolveSessionByToken } from '../src/lib/bella-os/auth';
import {
  CatalogImportConflict,
  commitCatalogImport,
  createCatalogItem,
  previewCatalogImport,
} from '../src/lib/bella-os/catalog-write';
import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { BusinessError, listCatalog } from '../src/lib/bella-os/engine';
import { AuthorizationError } from '../src/lib/bella-os/rbac';
import { ensureDemoSeeded } from '../src/lib/bella-os/seed';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bella-catalog-import-'));
process.env.BELLA_OS_DB_PATH = path.join(tmpDir, 'import.db');

async function run() {
  const db = await ensureBellaSchema();
  await ensureDemoSeeded();
  const owner = await resolveSessionByToken((await createSession('usr_demo_owner', 'biz_kapda_mafia', 'loc_km_nit5')).token);
  const cashier = await resolveSessionByToken((await createSession('usr_demo_cashier', 'biz_kapda_mafia', 'loc_km_nit5')).token);
  const coffeeOwner = await resolveSessionByToken((await createSession('usr_demo_owner', 'biz_roastlab_coffee', 'loc_rl_main')).token);
  assert.ok(owner);
  assert.ok(cashier);
  assert.ok(coffeeOwner);

  const tee = {
    name: '  Test tee  ', sku: ' test-import-tee ', barcode: 'fixture-tee', hsnSac: '6109',
    gstRateBps: 500, taxMode: 'EXCLUSIVE', unitPricePaise: 10_000, unitCostPaise: 2_525, openingQty: 2,
  };
  const hoodie = {
    name: 'Test hoodie', sku: 'TEST-IMPORT-HOODIE', barcode: 'fixture-hoodie', hsnSac: '6110',
    gstRateBps: 1800, taxMode: 'INCLUSIVE', unitPricePaise: 20_000, unitCostPaise: 5_000, openingQty: 3,
  };

  const invalid = await previewCatalogImport(owner, [tee, { ...hoodie, openingQty: 10_001 }]);
  assert.equal(invalid.canCommit, false);
  assert.equal(invalid.digest, null);
  assert.match(invalid.rows[1].errors.join(' '), /openingQty/);
  assert.equal(invalid.totals.validRowCount, 1);
  const outOfSchemaTaxRate = await previewCatalogImport(owner, [{ ...tee, gstRateBps: 2801 }]);
  assert.equal(outOfSchemaTaxRate.canCommit, false);
  assert.match(outOfSchemaTaxRate.rows[0].errors.join(' '), /gstRateBps/);
  const duplicated = await previewCatalogImport(owner, [tee, { ...tee }]);
  assert.deepEqual(duplicated.rows.map((entry) => entry.errors.length), [2, 2]);
  await assert.rejects(() => previewCatalogImport(cashier, [tee]), AuthorizationError);
  await assert.rejects(() => previewCatalogImport(owner, Array(101).fill(tee)), BusinessError);
  assert.equal((await listCatalog(owner, 'TEST-IMPORT')).length, 0, 'Preview caused a persistent write');

  const planned = await previewCatalogImport(owner, [tee, hoodie]);
  assert.equal(planned.canCommit, true);
  assert.equal(planned.rows[0].row?.sku, 'TEST-IMPORT-TEE');
  assert.deepEqual(planned.totals, { rowCount: 2, validRowCount: 2, openingQty: 5, openingValuePaise: 20_050 });
  assert.ok(planned.digest);
  const reordered = await previewCatalogImport(owner, [{ ...tee, name: 'Test tee' }, { ...hoodie }]);
  assert.equal(reordered.digest, planned.digest, 'Equivalent normalized rows must yield the same digest');
  await assert.rejects(() => commitCatalogImport(owner, [tee, { ...hoodie, openingQty: 5 }], planned.digest),
    (error: unknown) => error instanceof BusinessError && error.code === 'CATALOG_PREVIEW_MISMATCH');
  await assert.rejects(() => commitCatalogImport(coffeeOwner, [tee, hoodie], planned.digest),
    (error: unknown) => error instanceof BusinessError && error.code === 'CATALOG_PREVIEW_MISMATCH');
  await assert.rejects(() => commitCatalogImport(cashier, [tee, hoodie], planned.digest), AuthorizationError);

  const posted = await commitCatalogImport(owner, [tee, hoodie], planned.digest);
  assert.equal(posted.replayed, false);
  assert.deepEqual(posted.totals, planned.totals);
  const replay = await commitCatalogImport(owner, [tee, hoodie], planned.digest);
  assert.deepEqual(replay, { ...posted, replayed: true });
  const stock = await listCatalog(owner, 'TEST-IMPORT');
  assert.equal(stock.length, 2);
  assert.deepEqual(stock.map((item) => item.onHandQty).sort(), [2, 3]);
  assert.equal((await listCatalog(coffeeOwner, 'TEST-IMPORT')).length, 0);
  const journal = await db.execute({
    sql: `SELECT SUM(jl.debit_paise) AS dr, SUM(jl.credit_paise) AS cr FROM journal_lines jl
          JOIN journals j ON j.id = jl.journal_id
          JOIN stock_movements m ON m.id = j.reference_id
          WHERE m.business_id = ? AND m.location_id = ? AND m.reference_type = 'CATALOG_IMPORT' AND m.reference_id = ?`,
    args: [owner.activeBusinessId, owner.activeLocationId, posted.importId],
  });
  assert.equal(journal.rows[0].dr, planned.totals.openingValuePaise);
  assert.equal(journal.rows[0].cr, planned.totals.openingValuePaise);
  const lineage = await db.execute({
    sql: "SELECT actor_user_id, detail_json FROM audit_events WHERE action = 'catalog.imported' AND target_id = ?",
    args: [posted.importId],
  });
  assert.equal(lineage.rows.length, 1);
  assert.equal(lineage.rows[0].actor_user_id, owner.userId);
  assert.deepEqual(JSON.parse(String(lineage.rows[0].detail_json)).rows, posted.rows);

  const rowA = { ...tee, sku: 'TEST-DRIFT-A', barcode: 'fixture-drift-a' };
  const rowB = { ...hoodie, sku: 'TEST-DRIFT-B', barcode: 'fixture-drift-b' };
  const outdated = await previewCatalogImport(owner, [rowA, rowB]);
  await createCatalogItem(owner, { ...rowB, openingQty: 0 });
  await assert.rejects(() => commitCatalogImport(owner, [rowA, rowB], outdated.digest),
    (error: unknown) => error instanceof CatalogImportConflict && error.preview.rows[1].errors.length === 2);
  assert.equal((await listCatalog(owner, 'TEST-DRIFT-A')).length, 0);

  const rollbackA = { ...tee, sku: 'TEST-ROLLBACK-A', barcode: 'fixture-rollback-a' };
  const rollbackB = { ...hoodie, sku: 'TEST-ROLLBACK-B', barcode: 'fixture-rollback-b' };
  const rollbackPlan = await previewCatalogImport(owner, [rollbackA, rollbackB]);
  await db.execute(`CREATE TRIGGER reject_test_second_row BEFORE INSERT ON variants
    WHEN NEW.sku = 'TEST-ROLLBACK-B' BEGIN SELECT RAISE(ABORT, 'synthetic late write failure'); END`);
  await assert.rejects(() => commitCatalogImport(owner, [rollbackA, rollbackB], rollbackPlan.digest),
    /synthetic late write failure/);
  assert.equal((await listCatalog(owner, 'TEST-ROLLBACK')).length, 0);
  const rollbackAudit = await db.execute({
    sql: "SELECT COUNT(*) AS count FROM idempotency_keys WHERE operation = 'CATALOG_IMPORT' AND idem_key = ?",
    args: [rollbackPlan.digest],
  });
  assert.equal(rollbackAudit.rows[0].count, 0);
  console.log('A02 verified: row validation, preview isolation, scoped digest, replay, opening stock and journal, audit lineage, stale preview and rollback.');
}

run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  resetBellaDbConnection();
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  } catch (error) {
    if (!['EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    console.warn('The OS is still holding the disposable test database directory.');
  }
});
