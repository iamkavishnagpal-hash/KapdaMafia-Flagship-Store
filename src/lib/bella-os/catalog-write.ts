import { createHash, randomUUID } from 'node:crypto';
import type { Transaction } from '@libsql/client';
import type { SessionContext } from './auth';
import { ensureBellaSchema } from './db';
import { BusinessError } from './engine';
import { assertPermission } from './rbac';

const MAX_ROWS = 100;
const MAX_ITEM_PRICE_PAISE = 1_000_000_000;
const MAX_OPENING_QTY = 10_000;
const MAX_GST_RATE_BPS = 2_800;

interface CatalogRow {
  name: string;
  sku: string;
  brandLabel: string;
  category: string;
  hsnSac: string;
  gstRateBps: number;
  taxMode: 'INCLUSIVE' | 'EXCLUSIVE';
  barcode: string | null;
  label: string;
  unitPricePaise: number;
  unitCostPaise: number;
  openingQty: number;
}

interface ReviewedRow {
  rowNumber: number;
  row: CatalogRow | null;
  errors: string[];
}

type Executor = Pick<Transaction, 'execute'>;

function readCatalogRow(input: unknown, rowNumber: number, requireTax: boolean): ReviewedRow {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { rowNumber, row: null, errors: ['Provide an object for this row.'] };
  }
  const row = input as Record<string, unknown>;
  const errors: string[] = [];
  function readText(field: string, limit: number, fallback?: string): string {
    const value = row[field];
    if (typeof value === 'string' && value.trim() && value.trim().length <= limit) {
      return value.trim();
    }
    if (fallback !== undefined && (value == null || (typeof value === 'string' && !value.trim()))) {
      return fallback;
    }
    errors.push(`${field} must be text of 1–${limit} characters.`);
    return '';
  }
  function readInteger(field: string, max: number, fallback?: number): number {
    const value = row[field];
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max) return value;
    if (fallback !== undefined && value == null) return fallback;
    errors.push(`${field} must be a whole number between 0 and ${max}.`);
    return 0;
  }
  const taxMode = row.taxMode ?? (requireTax ? undefined : 'EXCLUSIVE');
  if (taxMode !== 'EXCLUSIVE' && taxMode !== 'INCLUSIVE') {
    errors.push('taxMode must be INCLUSIVE or EXCLUSIVE.');
  }
  const normalized: CatalogRow = {
    name: readText('name', 160),
    sku: readText('sku', 80).toUpperCase(),
    brandLabel: readText('brandLabel', 80, 'Core'),
    category: readText('category', 80, 'General'),
    hsnSac: readText('hsnSac', 8, requireTax ? undefined : '6109'),
    gstRateBps: readInteger('gstRateBps', MAX_GST_RATE_BPS, requireTax ? undefined : 1200),
    taxMode: taxMode === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
    barcode: readText('barcode', 80, '') || null,
    label: readText('label', 80, 'Standard'),
    unitPricePaise: readInteger('unitPricePaise', MAX_ITEM_PRICE_PAISE),
    unitCostPaise: readInteger('unitCostPaise', MAX_ITEM_PRICE_PAISE),
    openingQty: readInteger('openingQty', MAX_OPENING_QTY, 0),
  };
  if (normalized.hsnSac && !/^\d{4,8}$/.test(normalized.hsnSac)) {
    errors.push('hsnSac must contain 4–8 digits.');
  }
  return { rowNumber, row: errors.length ? null : normalized, errors };
}

function reviewRows(session: SessionContext, input: unknown): ReviewedRow[] {
  assertPermission(session.role, 'catalog:write');
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_ROWS) {
    throw new BusinessError(`Provide between 1 and ${MAX_ROWS} catalog rows.`, 400, 'CATALOG_ROWS_REQUIRED');
  }
  const rows = input.map((row, index) => readCatalogRow(row, index + 1, true));
  if (rows.some(({ row }) => row && row.openingQty > 0)) {
    assertPermission(session.role, 'inventory:adjust');
  }
  return rows;
}

async function reviewConflicts(db: Executor, session: SessionContext, rows: ReviewedRow[]) {
  const skus = new Map<string, number>();
  const barcodes = new Map<string, number>();
  for (const { row } of rows) {
    if (!row) continue;
    skus.set(row.sku, (skus.get(row.sku) ?? 0) + 1);
    if (row.barcode) barcodes.set(row.barcode, (barcodes.get(row.barcode) ?? 0) + 1);
  }
  if (skus.size === 0) return rows;
  const skuValues = [...skus.keys()];
  const barcodeValues = [...barcodes.keys()];
  const barcodeFilter = barcodeValues.length > 0
    ? ` OR barcode IN (${barcodeValues.map(() => '?').join(', ')})`
    : '';
  const existing = await db.execute({
    sql: `SELECT UPPER(sku) AS sku, barcode FROM variants WHERE business_id = ?
          AND (UPPER(sku) IN (${skuValues.map(() => '?').join(', ')})${barcodeFilter})`,
    args: [session.activeBusinessId, ...skuValues, ...barcodeValues],
  });
  const existingSkus = new Set(existing.rows.map(({ sku }) => String(sku)));
  const existingBarcodes = new Set(existing.rows.map(({ barcode }) => barcode));

  return rows.map(({ row, rowNumber, errors }) => {
    if (!row) return { row, rowNumber, errors };
    const conflicts: string[] = [];
    if ((skus.get(row.sku) ?? 0) > 1) conflicts.push('SKU appears more than once in the import.');
    if (existingSkus.has(row.sku)) conflicts.push('SKU already exists in this business.');
    if (row.barcode) {
      if ((barcodes.get(row.barcode) ?? 0) > 1) conflicts.push('Barcode appears more than once in the import.');
      if (existingBarcodes.has(row.barcode)) conflicts.push('Barcode already exists in this business.');
    }
    return { row, rowNumber, errors: [...errors, ...conflicts] };
  });
}

function summarize(rows: ReviewedRow[]) {
  const valid = rows.flatMap(({ row, errors }) => row && errors.length === 0 ? [row] : []);
  return {
    rowCount: rows.length,
    validRowCount: valid.length,
    openingQty: valid.reduce((sum, row) => sum + row.openingQty, 0),
    openingValuePaise: valid.reduce((sum, row) => sum + row.openingQty * row.unitCostPaise, 0),
  };
}

function sourceDigest(session: SessionContext, rows: ReviewedRow[]) {
  return createHash('sha256').update(JSON.stringify({
    version: 1,
    businessId: session.activeBusinessId,
    locationId: session.activeLocationId,
    rows: rows.map(({ row }) => row),
  })).digest('hex');
}

async function evaluatePreview(db: Executor, session: SessionContext, rows: ReviewedRow[]) {
  const reviewed = await reviewConflicts(db, session, rows);
  const totals = summarize(reviewed);
  const canCommit = totals.rowCount === totals.validRowCount;
  return { rows: reviewed, totals, canCommit, digest: canCommit ? sourceDigest(session, reviewed) : null };
}

export async function previewCatalogImport(session: SessionContext, input: unknown) {
  const rows = reviewRows(session, input);
  return evaluatePreview(await ensureBellaSchema(), session, rows);
}

export class CatalogImportConflict extends BusinessError {
  constructor(public preview: Awaited<ReturnType<typeof evaluatePreview>>) {
    super('The catalog changed since preview. Review the rows and preview again.', 409, 'CATALOG_IMPORT_CONFLICT');
  }
}

async function writeCatalogRow(
  tx: Transaction,
  session: SessionContext,
  row: CatalogRow,
  now: string,
  openingAccounts: { inventory: string; equity: string } | null,
  importId?: string,
) {
  const itemId = `itm_${randomUUID()}`;
  const variantId = `var_${randomUUID()}`;
  const { activeBusinessId: businessId, activeLocationId: locationId, userId } = session;
  await tx.execute({
    sql: `INSERT INTO items (id, business_id, brand_label, category, name, hsn_sac, unit, gst_rate_bps, tax_mode, is_active, created_at)
          VALUES (?, ?, ?, ?, ?, ?, 'PCS', ?, ?, 1, ?)`,
    args: [itemId, businessId, row.brandLabel, row.category, row.name, row.hsnSac, row.gstRateBps, row.taxMode, now],
  });
  await tx.execute({
    sql: `INSERT INTO variants (id, business_id, item_id, sku, barcode, label, unit_price_paise, unit_cost_paise, reorder_point, is_active, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 4, 1, ?)`,
    args: [variantId, businessId, itemId, row.sku, row.barcode, row.label, row.unitPricePaise, row.unitCostPaise, now],
  });
  await tx.execute({
    sql: `INSERT INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
          VALUES (?, ?, ?, ?, 0, ?)`,
    args: [businessId, locationId, variantId, row.openingQty, now],
  });
  if (row.openingQty > 0) {
    const movementId = `mov_${randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO stock_movements (id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise, reference_type, reference_id, reason, actor_user_id, created_at)
            VALUES (?, ?, ?, ?, 'OPENING', ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        movementId, businessId, locationId, variantId, row.openingQty, row.unitCostPaise,
        importId ? 'CATALOG_IMPORT' : 'CATALOG_CREATE', importId ?? itemId,
        importId ? 'Opening stock on import' : 'Opening stock on create', userId, now,
      ],
    });
    const openingValue = row.openingQty * row.unitCostPaise;
    if (openingValue > 0) {
      if (!openingAccounts) {
        throw new BusinessError('Opening stock accounts must be configured.', 409, 'OPENING_ACCOUNTS_MISSING');
      }
      const journalId = `jrn_${randomUUID()}`;
      await tx.execute({
        sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
              VALUES (?, ?, ?, 'OPENING_STOCK', ?, ?, ?, ?, ?, ?)`,
        args: [journalId, businessId, now.slice(0, 10), movementId, `Opening stock ${row.sku}`, openingValue, openingValue, userId, now],
      });
      await tx.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, 0, 'Opening inventory'), (?, ?, ?, ?, 0, ?, 'Opening equity')`,
        args: [
          `jl_${randomUUID()}`, journalId, businessId, openingAccounts.inventory, openingValue,
          `jl_${randomUUID()}`, journalId, businessId, openingAccounts.equity, openingValue,
        ],
      });
    }
  }
  return { itemId, variantId };
}

async function readOpeningAccounts(tx: Transaction, session: SessionContext, openingValue: number) {
  if (openingValue === 0) return null;
  const result = await tx.execute({
    sql: "SELECT id, system_key FROM accounts WHERE business_id = ? AND system_key IN ('INVENTORY', 'OPENING_EQUITY')",
    args: [session.activeBusinessId],
  });
  const inventory = result.rows.find((row) => row.system_key === 'INVENTORY')?.id;
  const equity = result.rows.find((row) => row.system_key === 'OPENING_EQUITY')?.id;
  if (typeof inventory !== 'string' || typeof equity !== 'string') {
    throw new BusinessError('Opening stock accounts must be configured.', 409, 'OPENING_ACCOUNTS_MISSING');
  }
  return { inventory, equity };
}

async function auditCatalogWrite(
  tx: Transaction, session: SessionContext, action: string, targetType: string, targetId: string, detail: unknown, now: string,
) {
  await tx.execute({
    sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [`aud_${randomUUID()}`, session.activeBusinessId, session.userId, action, targetType, targetId, JSON.stringify(detail), now],
  });
}

export async function createCatalogItem(session: SessionContext, input: unknown) {
  assertPermission(session.role, 'catalog:write');
  const reviewed = readCatalogRow(input, 1, false);
  const row = reviewed.row;
  if (!row) throw new BusinessError(reviewed.errors.join(' '), 400, 'CATALOG_ROW_INVALID');
  if (row.openingQty > 0) assertPermission(session.role, 'inventory:adjust');

  const tx = await (await ensureBellaSchema()).transaction('write');
  try {
    const [checked] = await reviewConflicts(tx, session, [reviewed]);
    if (checked.errors.length) {
      throw new BusinessError(checked.errors.join(' '), 409, 'CATALOG_ROW_CONFLICT');
    }
    const now = new Date().toISOString();
    const accounts = await readOpeningAccounts(tx, session, row.openingQty * row.unitCostPaise);
    const result = await writeCatalogRow(tx, session, row, now, accounts);
    await auditCatalogWrite(tx, session, 'catalog.created', 'variant', result.variantId, {
      sku: row.sku, openingQty: row.openingQty, locationId: session.activeLocationId,
    }, now);
    await tx.commit();
    return result;
  } finally {
    tx.close();
  }
}

interface ImportResult {
  importId: string;
  digest: string;
  rows: Array<{ rowNumber: number; sku: string; itemId: string; variantId: string }>;
  totals: ReturnType<typeof summarize>;
}

export async function commitCatalogImport(session: SessionContext, input: unknown, digest: unknown) {
  const rows = reviewRows(session, input);
  if (rows.some(({ row }) => !row)) {
    throw new CatalogImportConflict(await evaluatePreview(await ensureBellaSchema(), session, rows));
  }
  if (typeof digest !== 'string' || digest !== sourceDigest(session, rows)) {
    throw new BusinessError('These rows or this location differ from the preview. Preview again.', 409, 'CATALOG_PREVIEW_MISMATCH');
  }
  const tx = await (await ensureBellaSchema()).transaction('write');
  try {
    const replay = await tx.execute({
      sql: "SELECT response_json FROM idempotency_keys WHERE business_id = ? AND operation = 'CATALOG_IMPORT' AND idem_key = ?",
      args: [session.activeBusinessId, digest],
    });
    if (replay.rows[0]) {
      const prior = JSON.parse(String(replay.rows[0].response_json)) as ImportResult;
      return { ...prior, replayed: true };
    }
    const preview = await evaluatePreview(tx, session, rows);
    if (!preview.canCommit) throw new CatalogImportConflict(preview);

    const now = new Date().toISOString();
    const importId = `imp_${randomUUID()}`;
    const accounts = await readOpeningAccounts(tx, session, preview.totals.openingValuePaise);
    const result: ImportResult = { importId, digest, rows: [], totals: preview.totals };
    for (const { row, rowNumber } of preview.rows) {
      if (!row) throw new Error('Approved catalog row is missing');
      const ids = await writeCatalogRow(tx, session, row, now, accounts, importId);
      result.rows.push({ rowNumber, sku: row.sku, ...ids });
    }
    await tx.execute({
      sql: `INSERT INTO idempotency_keys (business_id, operation, idem_key, payload_hash, response_json, created_at)
            VALUES (?, 'CATALOG_IMPORT', ?, ?, ?, ?)`,
      args: [session.activeBusinessId, digest, digest, JSON.stringify(result), now],
    });
    await auditCatalogWrite(tx, session, 'catalog.imported', 'catalog_import', importId, {
      digest, locationId: session.activeLocationId, rows: result.rows, totals: preview.totals,
    }, now);
    await tx.commit();
    return { ...result, replayed: false };
  } finally {
    tx.close();
  }
}
