import crypto from 'crypto';
import { ensureBellaSchema } from './db';
import { computeTotals, type PricedLineInput, type SupplyType, type ComputedTotals, type TaxMode } from './money';
import type { SessionContext } from './auth';

export class BusinessError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 400, code = 'BUSINESS_ERROR') {
    super(message);
    this.name = 'BusinessError';
    this.status = status;
    this.code = code;
  }
}

export interface QuoteRequestLine {
  variantId: string;
  qty: number;
  discountPaise?: number;
}

export interface PaymentTenderInput {
  method: 'CASH' | 'UPI' | 'CARD';
  amountPaise: number;
  reference?: string;
}

export interface CatalogVariantRow {
  variantId: string;
  itemId: string;
  brandLabel: string;
  category: string;
  itemName: string;
  variantLabel: string;
  sku: string;
  barcode: string | null;
  hsnSac: string;
  unit: string;
  gstRateBps: number;
  taxMode: TaxMode;
  unitPricePaise: number;
  unitCostPaise: number;
  reorderPoint: number;
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
}

export function getFiscalYearCode(date: Date): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `FY${String(startYear).slice(-2)}-${endShort}`;
}

function canonicalPayloadHash(payload: unknown): string {
  const sortKeys = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(sortKeys);
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(val as Record<string, unknown>).sort()) {
        out[k] = sortKeys((val as Record<string, unknown>)[k]);
      }
      return out;
    }
    return val;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(payload))).digest('hex');
}

export async function listCatalog(session: SessionContext, query?: string): Promise<CatalogVariantRow[]> {
  const db = await ensureBellaSchema();
  const search = query?.trim().toLowerCase() ?? '';
  const sql = `
    SELECT v.id as variant_id, v.item_id, i.brand_label, i.category, i.name as item_name,
           v.label as variant_label, v.sku, v.barcode, i.hsn_sac, i.unit,
           i.gst_rate_bps, i.tax_mode, v.unit_price_paise, v.unit_cost_paise, v.reorder_point,
           COALESCE(sb.on_hand_qty, 0) as on_hand_qty,
           COALESCE(sb.reserved_qty, 0) as reserved_qty
    FROM variants v
    JOIN items i ON i.id = v.item_id
    LEFT JOIN stock_balances sb
      ON sb.business_id = v.business_id AND sb.location_id = ? AND sb.variant_id = v.id
    WHERE v.business_id = ? AND v.is_active = 1 AND i.is_active = 1
    ORDER BY i.brand_label ASC, i.name ASC, v.sku ASC
  `;
  const res = await db.execute({ sql, args: [session.activeLocationId, session.activeBusinessId] });

  return res.rows
    .map((r) => {
      const onHandQty = Number(r.on_hand_qty);
      const reservedQty = Number(r.reserved_qty);
      return {
        variantId: String(r.variant_id),
        itemId: String(r.item_id),
        brandLabel: String(r.brand_label),
        category: String(r.category),
        itemName: String(r.item_name),
        variantLabel: String(r.variant_label),
        sku: String(r.sku),
        barcode: r.barcode ? String(r.barcode) : null,
        hsnSac: String(r.hsn_sac),
        unit: String(r.unit),
        gstRateBps: Number(r.gst_rate_bps),
        taxMode: String(r.tax_mode) as TaxMode,
        unitPricePaise: Number(r.unit_price_paise),
        unitCostPaise: Number(r.unit_cost_paise),
        reorderPoint: Number(r.reorder_point),
        onHandQty,
        reservedQty,
        availableQty: Math.max(0, onHandQty - reservedQty),
      };
    })
    .filter((row) => {
      if (!search) return true;
      return (
        row.sku.toLowerCase().includes(search) ||
        row.itemName.toLowerCase().includes(search) ||
        row.variantLabel.toLowerCase().includes(search) ||
        row.brandLabel.toLowerCase().includes(search) ||
        (row.barcode?.toLowerCase().includes(search) ?? false)
      );
    });
}

async function resolvePricedLines(
  businessId: string,
  lines: QuoteRequestLine[],
  exec: { execute: (args: { sql: string; args: (string | number | null)[] }) => Promise<{ rows: Record<string, unknown>[] }> }
): Promise<PricedLineInput[]> {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new BusinessError('At least one line item is required', 400, 'EMPTY_CART');
  }
  const priced: PricedLineInput[] = [];
  for (const reqLine of lines) {
    if (!Number.isSafeInteger(reqLine.qty) || reqLine.qty <= 0) {
      throw new BusinessError(`Quantity must be a positive integer for variant ${reqLine.variantId}`, 400, 'INVALID_QTY');
    }
    const res = await exec.execute({
      sql: `SELECT v.id, v.sku, v.label, v.unit_price_paise, v.unit_cost_paise,
                   i.name as item_name, i.hsn_sac, i.gst_rate_bps, i.tax_mode
            FROM variants v
            JOIN items i ON i.id = v.item_id
            WHERE v.id = ? AND v.business_id = ? AND v.is_active = 1`,
      args: [reqLine.variantId, businessId],
    });
    if (res.rows.length === 0) {
      throw new BusinessError(`Variant not found in active business: ${reqLine.variantId}`, 404, 'VARIANT_NOT_FOUND');
    }
    const r = res.rows[0];
    priced.push({
      variantId: String(r.id),
      sku: String(r.sku),
      name: `${String(r.item_name)} — ${String(r.label)}`,
      hsnSac: String(r.hsn_sac),
      unitPricePaise: Number(r.unit_price_paise),
      unitCostPaise: Number(r.unit_cost_paise),
      qty: reqLine.qty,
      discountPaise: reqLine.discountPaise ?? 0,
      gstRateBps: Number(r.gst_rate_bps),
      taxMode: String(r.tax_mode) as TaxMode,
    });
  }
  return priced;
}

export async function createQuote(
  session: SessionContext,
  params: { lines: QuoteRequestLine[]; supplyType?: SupplyType }
): Promise<{ quoteId: string; version: number; expiresAt: string; totals: ComputedTotals }> {
  const db = await ensureBellaSchema();
  const supplyType: SupplyType = params.supplyType ?? 'INTRA_STATE';
  const priced = await resolvePricedLines(session.activeBusinessId, params.lines, db);
  const totals = computeTotals(priced, supplyType, true);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const quoteId = `qte_${crypto.randomUUID()}`;

  await db.execute({
    sql: `INSERT INTO quotes (id, business_id, location_id, party_id, supply_type, version, payload_json, grand_total_paise, tax_total_paise, created_by, expires_at, created_at)
          VALUES (?, ?, ?, NULL, ?, 1, ?, ?, ?, ?, ?, ?)`,
    args: [
      quoteId,
      session.activeBusinessId,
      session.activeLocationId,
      supplyType,
      JSON.stringify(totals),
      totals.grandTotalPaise,
      totals.taxTotalPaise,
      session.userId,
      expiresAt,
      now.toISOString(),
    ],
  });

  return { quoteId, version: 1, expiresAt, totals };
}

export interface PostedSaleReceipt {
  replayed: boolean;
  saleId: string;
  invoiceId: string;
  invoiceNumber: string;
  fiscalYear: string;
  issuedAt: string;
  businessName: string;
  businessGstin: string | null;
  locationName: string;
  customerName: string;
  customerPhone: string | null;
  totals: ComputedTotals;
  payments: Array<{ method: 'CASH' | 'UPI' | 'CARD'; evidenceType: string; amountPaise: number; reference: string | null }>;
  journalId: string;
}

export async function postSale(
  session: SessionContext,
  params: {
    idempotencyKey: string;
    quoteId?: string;
    lines: QuoteRequestLine[];
    supplyType?: SupplyType;
    customerName?: string;
    customerPhone?: string;
    payments: PaymentTenderInput[];
  }
): Promise<PostedSaleReceipt> {
  const idemKey = params.idempotencyKey?.trim();
  if (!idemKey || idemKey.length < 8) {
    throw new BusinessError('A valid idempotencyKey (min 8 chars) is required', 400, 'INVALID_IDEMPOTENCY_KEY');
  }
  if (!Array.isArray(params.payments) || params.payments.length === 0) {
    throw new BusinessError('At least one payment tender is required', 400, 'MISSING_PAYMENT');
  }

  const normalizedPayload = {
    quoteId: params.quoteId ?? null,
    lines: params.lines.map((l) => ({ variantId: l.variantId, qty: l.qty, discountPaise: l.discountPaise ?? 0 })),
    supplyType: params.supplyType ?? 'INTRA_STATE',
    customerName: (params.customerName ?? 'Walk-in Customer').trim(),
    customerPhone: params.customerPhone?.trim() || null,
    payments: params.payments.map((p) => ({ method: p.method, amountPaise: p.amountPaise, reference: p.reference?.trim() || null })),
  };
  const payloadHash = canonicalPayloadHash(normalizedPayload);

  const db = await ensureBellaSchema();
  const tx = await db.transaction('write');

  try {
    // 1. Check scoped idempotency key FIRST inside write transaction.
    const existingIdem = await tx.execute({
      sql: `SELECT payload_hash, response_json FROM idempotency_keys
            WHERE business_id = ? AND operation = 'POS_SALE' AND idem_key = ?`,
      args: [session.activeBusinessId, idemKey],
    });
    if (existingIdem.rows.length > 0) {
      const row = existingIdem.rows[0];
      if (String(row.payload_hash) !== payloadHash) {
        await tx.rollback();
        throw new BusinessError(
          'Idempotency key already used with a different sale payload',
          409,
          'IDEMPOTENCY_CONFLICT'
        );
      }
      await tx.commit();
      const stored = JSON.parse(String(row.response_json)) as PostedSaleReceipt;
      return { ...stored, replayed: true };
    }

    // 2. Price items server-side (and verify against quoteId if supplied).
    const priced = await resolvePricedLines(session.activeBusinessId, normalizedPayload.lines, tx);
    const totals = computeTotals(priced, normalizedPayload.supplyType as SupplyType, true);

    if (normalizedPayload.quoteId) {
      const qRes = await tx.execute({
        sql: `SELECT grand_total_paise, expires_at, consumed_at, location_id, payload_json FROM quotes
              WHERE id = ? AND business_id = ?`,
        args: [normalizedPayload.quoteId, session.activeBusinessId],
      });
      if (qRes.rows.length === 0) {
        throw new BusinessError('Quote not found in active business', 404, 'QUOTE_NOT_FOUND');
      }
      const q = qRes.rows[0];
      if (q.consumed_at) {
        throw new BusinessError('Quote has already been converted to a sale', 409, 'QUOTE_ALREADY_USED');
      }
      if (new Date(String(q.expires_at)).getTime() <= Date.now()) {
        throw new BusinessError('Quote has expired; please refresh quote', 409, 'QUOTE_EXPIRED');
      }
      if (String(q.location_id) !== session.activeLocationId || String(q.payload_json) !== JSON.stringify(totals)) {
        throw new BusinessError('Quote details or location changed; please refresh quote', 409, 'QUOTE_DETAILS_MISMATCH');
      }
      if (Number(q.grand_total_paise) !== totals.grandTotalPaise) {
        throw new BusinessError(
          `Quote mismatch: quoted ${Number(q.grand_total_paise)} paise vs computed ${totals.grandTotalPaise} paise`,
          409,
          'QUOTE_PRICE_MISMATCH'
        );
      }
    }

    // 3. Validate payment tenders equal grandTotalPaise exactly.
    let paymentSum = 0;
    for (const p of normalizedPayload.payments) {
      if (!Number.isSafeInteger(p.amountPaise) || p.amountPaise <= 0) {
        throw new BusinessError('Payment amount must be a positive integer in paise', 400, 'INVALID_PAYMENT');
      }
      paymentSum += p.amountPaise;
    }
    if (paymentSum !== totals.grandTotalPaise) {
      throw new BusinessError(
        `Payment sum (${paymentSum}) does not match grand total (${totals.grandTotalPaise})`,
        400,
        'PAYMENT_TOTAL_MISMATCH'
      );
    }

    // 4. Atomic conditional stock deduction (deterministic order prevents deadlocks).
    const sortedLines = [...totals.lines].sort((a, b) => a.variantId.localeCompare(b.variantId));
    const now = new Date();
    const nowIso = now.toISOString();

    for (const line of sortedLines) {
      const upd = await tx.execute({
        sql: `UPDATE stock_balances
              SET on_hand_qty = on_hand_qty - ?, updated_at = ?
              WHERE business_id = ? AND location_id = ? AND variant_id = ?
                AND (on_hand_qty - reserved_qty) >= ?`,
        args: [line.qty, nowIso, session.activeBusinessId, session.activeLocationId, line.variantId, line.qty],
      });
      if (Number(upd.rowsAffected) !== 1) {
        throw new BusinessError(
          `Insufficient available stock for ${line.sku} (requested ${line.qty})`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
    }

    // 5. Allocate concurrency-safe FY invoice sequence number.
    const fy = getFiscalYearCode(now);
    const seqPrefix = session.activeBusinessSlug.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'B');
    await tx.execute({
      sql: `INSERT OR IGNORE INTO invoice_sequences (business_id, fiscal_year, prefix, last_number)
            VALUES (?, ?, ?, 0)`,
      args: [session.activeBusinessId, fy, seqPrefix],
    });
    await tx.execute({
      sql: `UPDATE invoice_sequences SET last_number = last_number + 1
            WHERE business_id = ? AND fiscal_year = ?`,
      args: [session.activeBusinessId, fy],
    });
    const seqRes = await tx.execute({
      sql: `SELECT prefix, last_number FROM invoice_sequences WHERE business_id = ? AND fiscal_year = ?`,
      args: [session.activeBusinessId, fy],
    });
    const invPrefix = String(seqRes.rows[0].prefix);
    const invSeq = Number(seqRes.rows[0].last_number);
    const invoiceNumber = `${invPrefix}/${fy}/${String(invSeq).padStart(4, '0')}`;

    // 6. Insert sale header + immutable sale lines.
    const saleId = `sal_${crypto.randomUUID()}`;
    const invoiceId = `inv_${crypto.randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO sales (
              id, business_id, location_id, quote_id, party_id, customer_name, customer_phone,
              supply_type, gross_subtotal_paise, discount_total_paise, taxable_total_paise,
              cgst_total_paise, sgst_total_paise, igst_total_paise, tax_total_paise,
              round_off_paise, grand_total_paise, cost_total_paise, status, cashier_user_id, created_at
            ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'POSTED', ?, ?)`,
      args: [
        saleId,
        session.activeBusinessId,
        session.activeLocationId,
        normalizedPayload.quoteId,
        normalizedPayload.customerName,
        normalizedPayload.customerPhone,
        normalizedPayload.supplyType,
        totals.grossSubtotalPaise,
        totals.totalDiscountPaise,
        totals.taxableTotalPaise,
        totals.cgstTotalPaise,
        totals.sgstTotalPaise,
        totals.igstTotalPaise,
        totals.taxTotalPaise,
        totals.roundOffPaise,
        totals.grandTotalPaise,
        totals.totalCostPaise,
        session.userId,
        nowIso,
      ],
    });

    for (const line of totals.lines) {
      await tx.execute({
        sql: `INSERT INTO sale_lines (
                id, sale_id, business_id, variant_id, sku, name, hsn_sac, qty, unit_price_paise,
                gross_line_paise, discount_paise, taxable_value_paise, gst_rate_bps, tax_mode,
                cgst_paise, sgst_paise, igst_paise, tax_total_paise, line_total_paise, cost_total_paise
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `sl_${crypto.randomUUID()}`,
          saleId,
          session.activeBusinessId,
          line.variantId,
          line.sku,
          line.name,
          line.hsnSac,
          line.qty,
          line.unitPricePaise,
          line.grossLinePaise,
          line.discountPaise,
          line.taxableValuePaise,
          line.gstRateBps,
          line.taxMode,
          line.cgstPaise,
          line.sgstPaise,
          line.igstPaise,
          line.taxTotalPaise,
          line.lineTotalPaise,
          line.costTotalPaise,
        ],
      });

      // Append-only stock movement
      await tx.execute({
        sql: `INSERT INTO stock_movements (
                id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise,
                reference_type, reference_id, reason, actor_user_id, created_at
              ) VALUES (?, ?, ?, ?, 'SALE', ?, ?, 'SALE', ?, ?, ?, ?)`,
        args: [
          `mov_${crypto.randomUUID()}`,
          session.activeBusinessId,
          session.activeLocationId,
          line.variantId,
          -line.qty,
          Math.round(line.costTotalPaise / line.qty),
          saleId,
          `POS Sale ${invoiceNumber}`,
          session.userId,
          nowIso,
        ],
      });
    }

    if (normalizedPayload.quoteId) {
      await tx.execute({
        sql: 'UPDATE quotes SET consumed_at = ? WHERE id = ? AND business_id = ?',
        args: [nowIso, normalizedPayload.quoteId, session.activeBusinessId],
      });
    }

    // 7. Insert payment records (explicitly tagging CASH_RECORDED vs MANUAL_REFERENCE).
    const recordedPayments = normalizedPayload.payments.map((p) => ({
      method: p.method,
      evidenceType: p.method === 'CASH' ? 'CASH_RECORDED' : 'MANUAL_REFERENCE',
      amountPaise: p.amountPaise,
      reference: p.reference,
    }));

    for (const p of recordedPayments) {
      await tx.execute({
        sql: `INSERT INTO payments (id, business_id, sale_id, method, evidence_type, reference, amount_paise, recorded_by, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `pay_${crypto.randomUUID()}`,
          session.activeBusinessId,
          saleId,
          p.method,
          p.evidenceType,
          p.reference,
          p.amountPaise,
          session.userId,
          nowIso,
        ],
      });
    }

    // 8. Build and validate balanced double-entry journal posting.
    const acctRes = await tx.execute({
      sql: 'SELECT id, system_key FROM accounts WHERE business_id = ? AND system_key IS NOT NULL',
      args: [session.activeBusinessId],
    });
    const acctByKey = new Map<string, string>();
    for (const r of acctRes.rows) {
      acctByKey.set(String(r.system_key), String(r.id));
    }
    const getAcct = (k: string) => {
      const id = acctByKey.get(k);
      if (!id) throw new Error(`Missing system GL account "${k}" for business ${session.activeBusinessId}`);
      return id;
    };

    const jLines: Array<{ accountId: string; debitPaise: number; creditPaise: number; memo: string }> = [];
    for (const p of recordedPayments) {
      jLines.push({
        accountId: getAcct(p.method),
        debitPaise: p.amountPaise,
        creditPaise: 0,
        memo: `${p.method} tender ${invoiceNumber}`,
      });
    }
    if (totals.taxableTotalPaise > 0) {
      jLines.push({
        accountId: getAcct('SALES_REVENUE'),
        debitPaise: 0,
        creditPaise: totals.taxableTotalPaise,
        memo: `Net sales revenue ${invoiceNumber}`,
      });
    }
    if (totals.cgstTotalPaise > 0) {
      jLines.push({ accountId: getAcct('OUTPUT_CGST'), debitPaise: 0, creditPaise: totals.cgstTotalPaise, memo: `CGST ${invoiceNumber}` });
    }
    if (totals.sgstTotalPaise > 0) {
      jLines.push({ accountId: getAcct('OUTPUT_SGST'), debitPaise: 0, creditPaise: totals.sgstTotalPaise, memo: `SGST ${invoiceNumber}` });
    }
    if (totals.igstTotalPaise > 0) {
      jLines.push({ accountId: getAcct('OUTPUT_IGST'), debitPaise: 0, creditPaise: totals.igstTotalPaise, memo: `IGST ${invoiceNumber}` });
    }
    if (totals.roundOffPaise > 0) {
      // Grand total rounded up -> small rounding income (credit)
      jLines.push({ accountId: getAcct('ROUND_OFF'), debitPaise: 0, creditPaise: totals.roundOffPaise, memo: `Round off ${invoiceNumber}` });
    } else if (totals.roundOffPaise < 0) {
      // Grand total rounded down -> small rounding expense (debit)
      jLines.push({ accountId: getAcct('ROUND_OFF'), debitPaise: Math.abs(totals.roundOffPaise), creditPaise: 0, memo: `Round off ${invoiceNumber}` });
    }
    if (totals.totalCostPaise > 0) {
      jLines.push({ accountId: getAcct('COGS'), debitPaise: totals.totalCostPaise, creditPaise: 0, memo: `COGS ${invoiceNumber}` });
      jLines.push({ accountId: getAcct('INVENTORY'), debitPaise: 0, creditPaise: totals.totalCostPaise, memo: `Inventory out ${invoiceNumber}` });
    }

    const totalDebitPaise = jLines.reduce((s, l) => s + l.debitPaise, 0);
    const totalCreditPaise = jLines.reduce((s, l) => s + l.creditPaise, 0);
    if (totalDebitPaise !== totalCreditPaise) {
      throw new Error(`Accounting invariant violated: Dr ${totalDebitPaise} !== Cr ${totalCreditPaise}`);
    }

    const journalId = `jrn_${crypto.randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
            VALUES (?, ?, ?, 'POS_SALE', ?, ?, ?, ?, ?, ?)`,
      args: [journalId, session.activeBusinessId, nowIso.slice(0, 10), saleId, `POS Sale ${invoiceNumber}`, totalDebitPaise, totalCreditPaise, session.userId, nowIso],
    });
    for (const jl of jLines) {
      await tx.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [`jl_${crypto.randomUUID()}`, journalId, session.activeBusinessId, jl.accountId, jl.debitPaise, jl.creditPaise, jl.memo],
      });
    }

    // 9. Persist immutable invoice snapshot.
    const receipt: PostedSaleReceipt = {
      replayed: false,
      saleId,
      invoiceId,
      invoiceNumber,
      fiscalYear: fy,
      issuedAt: nowIso,
      businessName: session.activeBusinessName,
      businessGstin: session.activeBusinessGstin,
      locationName: session.activeLocationName,
      customerName: normalizedPayload.customerName,
      customerPhone: normalizedPayload.customerPhone,
      totals,
      payments: recordedPayments,
      journalId,
    };

    await tx.execute({
      sql: `INSERT INTO invoices (id, business_id, sale_id, invoice_number, fiscal_year, issued_at, snapshot_json)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [invoiceId, session.activeBusinessId, saleId, invoiceNumber, fy, nowIso, JSON.stringify(receipt)],
    });

    // 10. Persist idempotency response, outbox event, and audit event.
    await tx.execute({
      sql: `INSERT INTO idempotency_keys (business_id, operation, idem_key, payload_hash, response_json, created_at)
            VALUES (?, 'POS_SALE', ?, ?, ?, ?)`,
      args: [session.activeBusinessId, idemKey, payloadHash, JSON.stringify(receipt), nowIso],
    });

    await tx.execute({
      sql: `INSERT INTO outbox_events (id, business_id, event_type, aggregate_type, aggregate_id, payload_json, status, created_at)
            VALUES (?, ?, 'sale.posted', 'sale', ?, ?, 'PENDING', ?)`,
      args: [
        `evt_${crypto.randomUUID()}`,
        session.activeBusinessId,
        saleId,
        JSON.stringify({ saleId, invoiceNumber, grandTotalPaise: totals.grandTotalPaise }),
        nowIso,
      ],
    });

    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'pos.sale_posted', 'invoice', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        invoiceId,
        JSON.stringify({ invoiceNumber, grandTotalPaise: totals.grandTotalPaise, lineCount: totals.lines.length }),
        nowIso,
      ],
    });

    await tx.commit();
    return receipt;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function recordOpeningOrAdjustStock(
  session: SessionContext,
  params: { variantId: string; qtyDelta: number; reason: string; movementType: 'OPENING' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'DAMAGE' }
): Promise<{ onHandQty: number; movementId: string }> {
  if (!Number.isSafeInteger(params.qtyDelta) || params.qtyDelta === 0) {
    throw new BusinessError('Quantity delta must be a non-zero integer', 400, 'INVALID_QTY_DELTA');
  }
  const db = await ensureBellaSchema();
  const tx = await db.transaction('write');
  const nowIso = new Date().toISOString();

  try {
    const vRes = await tx.execute({
      sql: 'SELECT id, sku, unit_cost_paise FROM variants WHERE id = ? AND business_id = ?',
      args: [params.variantId, session.activeBusinessId],
    });
    if (vRes.rows.length === 0) {
      throw new BusinessError('Variant not found in active business', 404, 'VARIANT_NOT_FOUND');
    }
    const unitCostPaise = Number(vRes.rows[0].unit_cost_paise);

    await tx.execute({
      sql: `INSERT OR IGNORE INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
            VALUES (?, ?, ?, 0, 0, ?)`,
      args: [session.activeBusinessId, session.activeLocationId, params.variantId, nowIso],
    });

    if (params.qtyDelta < 0) {
      const upd = await tx.execute({
        sql: `UPDATE stock_balances SET on_hand_qty = on_hand_qty + ?, updated_at = ?
              WHERE business_id = ? AND location_id = ? AND variant_id = ? AND (on_hand_qty + ?) >= 0`,
        args: [params.qtyDelta, nowIso, session.activeBusinessId, session.activeLocationId, params.variantId, params.qtyDelta],
      });
      if (Number(upd.rowsAffected) !== 1) {
        throw new BusinessError('Adjustment would result in negative stock', 409, 'NEGATIVE_STOCK');
      }
    } else {
      await tx.execute({
        sql: `UPDATE stock_balances SET on_hand_qty = on_hand_qty + ?, updated_at = ?
              WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
        args: [params.qtyDelta, nowIso, session.activeBusinessId, session.activeLocationId, params.variantId],
      });
    }

    const balRes = await tx.execute({
      sql: `SELECT on_hand_qty FROM stock_balances WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
      args: [session.activeBusinessId, session.activeLocationId, params.variantId],
    });
    const onHandQty = Number(balRes.rows[0].on_hand_qty);

    const movementId = `mov_${crypto.randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO stock_movements (id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise, reference_type, reference_id, reason, actor_user_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'MANUAL_STOCK', ?, ?, ?, ?)`,
      args: [movementId, session.activeBusinessId, session.activeLocationId, params.variantId, params.movementType, params.qtyDelta, unitCostPaise, movementId, params.reason.trim() || params.movementType, session.userId, nowIso],
    });

    const absValue = Math.abs(params.qtyDelta) * unitCostPaise;
    if (absValue > 0 && params.movementType === 'OPENING') {
      const acctRes = await tx.execute({
        sql: 'SELECT id, system_key FROM accounts WHERE business_id = ? AND system_key IN (?, ?)',
        args: [session.activeBusinessId, 'INVENTORY', 'OPENING_EQUITY'],
      });
      const map = new Map(acctRes.rows.map((r) => [String(r.system_key), String(r.id)]));
      const jId = `jrn_${crypto.randomUUID()}`;
      await tx.execute({
        sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
              VALUES (?, ?, ?, 'OPENING_STOCK', ?, ?, ?, ?, ?, ?)`,
        args: [jId, session.activeBusinessId, nowIso.slice(0, 10), movementId, `Opening stock ${String(vRes.rows[0].sku)}`, absValue, absValue, session.userId, nowIso],
      });
      await tx.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, 0, 'Opening stock'), (?, ?, ?, ?, 0, ?, 'Opening equity')`,
        args: [
          `jl_${crypto.randomUUID()}`, jId, session.activeBusinessId, map.get('INVENTORY')!, absValue,
          `jl_${crypto.randomUUID()}`, jId, session.activeBusinessId, map.get('OPENING_EQUITY')!, absValue,
        ],
      });
    }

    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'inventory.adjusted', 'variant', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        params.variantId,
        JSON.stringify({ qtyDelta: params.qtyDelta, onHandQty, movementType: params.movementType, reason: params.reason }),
        nowIso,
      ],
    });

    await tx.commit();
    return { onHandQty, movementId };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function getDailyReport(session: SessionContext) {
  const db = await ensureBellaSchema();

  const salesAgg = await db.execute({
    sql: `SELECT COUNT(*) as count,
                 COALESCE(SUM(grand_total_paise), 0) as gross_collections,
                 COALESCE(SUM(discount_total_paise), 0) as discounts,
                 COALESCE(SUM(taxable_total_paise), 0) as net_sales,
                 COALESCE(SUM(cgst_total_paise), 0) as cgst,
                 COALESCE(SUM(sgst_total_paise), 0) as sgst,
                 COALESCE(SUM(igst_total_paise), 0) as igst,
                 COALESCE(SUM(tax_total_paise), 0) as tax_total,
                 COALESCE(SUM(cost_total_paise), 0) as cogs_total
          FROM sales WHERE business_id = ? AND status = 'POSTED'`,
    args: [session.activeBusinessId],
  });

  const tenderRes = await db.execute({
    sql: `SELECT method, COALESCE(SUM(amount_paise), 0) as total
          FROM payments WHERE business_id = ? GROUP BY method ORDER BY method`,
    args: [session.activeBusinessId],
  });

  const slabRes = await db.execute({
    sql: `SELECT gst_rate_bps,
                 COALESCE(SUM(taxable_value_paise), 0) as taxable_paise,
                 COALESCE(SUM(cgst_paise), 0) as cgst_paise,
                 COALESCE(SUM(sgst_paise), 0) as sgst_paise,
                 COALESCE(SUM(igst_paise), 0) as igst_paise,
                 COALESCE(SUM(tax_total_paise), 0) as tax_total_paise
          FROM sale_lines WHERE business_id = ?
          GROUP BY gst_rate_bps ORDER BY gst_rate_bps`,
    args: [session.activeBusinessId],
  });

  const recentInvoices = await db.execute({
    sql: `SELECT i.id, i.invoice_number, i.issued_at, s.customer_name, s.grand_total_paise, s.taxable_total_paise, s.tax_total_paise
          FROM invoices i
          JOIN sales s ON s.id = i.sale_id
          WHERE i.business_id = ?
          ORDER BY i.issued_at DESC LIMIT 20`,
    args: [session.activeBusinessId],
  });

  const tbRes = await db.execute({
    sql: `SELECT a.code, a.name, a.account_type,
                 COALESCE(SUM(jl.debit_paise), 0) as debit_paise,
                 COALESCE(SUM(jl.credit_paise), 0) as credit_paise
          FROM accounts a
          LEFT JOIN journal_lines jl ON jl.account_id = a.id AND jl.business_id = a.business_id
          WHERE a.business_id = ?
          GROUP BY a.id, a.code, a.name, a.account_type
          ORDER BY a.code ASC`,
    args: [session.activeBusinessId],
  });

  const stockAgg = await db.execute({
    sql: `SELECT COALESCE(SUM(sb.on_hand_qty), 0) as units,
                 COALESCE(SUM(sb.on_hand_qty * v.unit_cost_paise), 0) as cost_value_paise,
                 COALESCE(SUM(sb.on_hand_qty * v.unit_price_paise), 0) as retail_value_paise
          FROM stock_balances sb
          JOIN variants v ON v.id = sb.variant_id
          WHERE sb.business_id = ? AND sb.location_id = ?`,
    args: [session.activeBusinessId, session.activeLocationId],
  });

  const movementsRes = await db.execute({
    sql: `SELECT m.id, m.movement_type, m.qty_delta, m.reason, m.reference_type, m.created_at, v.sku, u.full_name as actor_name
          FROM stock_movements m
          JOIN variants v ON v.id = m.variant_id
          JOIN users u ON u.id = m.actor_user_id
          WHERE m.business_id = ?
          ORDER BY m.created_at DESC LIMIT 25`,
    args: [session.activeBusinessId],
  });

  const sa = salesAgg.rows[0];
  const trialBalance = tbRes.rows.map((r) => ({
    code: String(r.code),
    name: String(r.name),
    accountType: String(r.account_type),
    debitPaise: Number(r.debit_paise),
    creditPaise: Number(r.credit_paise),
  }));
  const tbTotalDebit = trialBalance.reduce((s, r) => s + r.debitPaise, 0);
  const tbTotalCredit = trialBalance.reduce((s, r) => s + r.creditPaise, 0);

  return {
    business: {
      id: session.activeBusinessId,
      name: session.activeBusinessName,
      industryPack: session.activeIndustryPack,
      isDemo: session.activeBusinessIsDemo,
      gstin: session.activeBusinessGstin,
      locationName: session.activeLocationName,
    },
    salesSummary: {
      invoiceCount: Number(sa.count),
      grossCollectionsPaise: Number(sa.gross_collections),
      discountsPaise: Number(sa.discounts),
      netSalesPaise: Number(sa.net_sales),
      cgstPaise: Number(sa.cgst),
      sgstPaise: Number(sa.sgst),
      igstPaise: Number(sa.igst),
      taxTotalPaise: Number(sa.tax_total),
      cogsPaise: Number(sa.cogs_total),
      grossProfitPaise: Number(sa.net_sales) - Number(sa.cogs_total),
    },
    tenders: tenderRes.rows.map((r) => ({ method: String(r.method), amountPaise: Number(r.total) })),
    taxBreakdown: slabRes.rows.map((r) => ({
      gstRateBps: Number(r.gst_rate_bps),
      taxablePaise: Number(r.taxable_paise),
      cgstPaise: Number(r.cgst_paise),
      sgstPaise: Number(r.sgst_paise),
      igstPaise: Number(r.igst_paise),
      taxTotalPaise: Number(r.tax_total_paise),
    })),
    stockValuation: {
      units: Number(stockAgg.rows[0]?.units ?? 0),
      costValuePaise: Number(stockAgg.rows[0]?.cost_value_paise ?? 0),
      retailValuePaise: Number(stockAgg.rows[0]?.retail_value_paise ?? 0),
    },
    trialBalance: {
      rows: trialBalance,
      totalDebitPaise: tbTotalDebit,
      totalCreditPaise: tbTotalCredit,
      isBalanced: tbTotalDebit === tbTotalCredit,
    },
    recentInvoices: recentInvoices.rows.map((r) => ({
      id: String(r.id),
      invoiceNumber: String(r.invoice_number),
      issuedAt: String(r.issued_at),
      customerName: String(r.customer_name),
      grandTotalPaise: Number(r.grand_total_paise),
      taxableTotalPaise: Number(r.taxable_total_paise),
      taxTotalPaise: Number(r.tax_total_paise),
    })),
    recentMovements: movementsRes.rows.map((r) => ({
      id: String(r.id),
      movementType: String(r.movement_type),
      qtyDelta: Number(r.qty_delta),
      reason: String(r.reason),
      referenceType: String(r.reference_type),
      createdAt: String(r.created_at),
      sku: String(r.sku),
      actorName: String(r.actor_name),
    })),
  };
}
