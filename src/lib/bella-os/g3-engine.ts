import crypto from 'crypto';
import type { Client } from '@libsql/client';
import { ensureBellaSchema } from './db';
import { BusinessError, getFiscalYearCode } from './engine';
import type { SessionContext } from './auth';

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD';
export type ReturnCondition = 'RESTOCK' | 'DAMAGED';

export interface CreditNoteLineInput {
  variantId: string;
  qty: number;
  condition: ReturnCondition;
}

export interface CreateReturnInput {
  invoiceId: string;
  lines: CreditNoteLineInput[];
  reason: string;
  refundMethod: PaymentMethod;
}

export interface CreateExpenseInput {
  category: string;
  vendor: string;
  description: string;
  amountPaise: number;
  paymentMethod: PaymentMethod;
}

const VALID_METHODS = new Set<string>(['CASH', 'UPI', 'CARD']);
const VALID_CONDITIONS = new Set<string>(['RESTOCK', 'DAMAGED']);

const G3_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS credit_notes (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
    sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    credit_note_number TEXT NOT NULL,
    reason TEXT NOT NULL,
    refund_method TEXT NOT NULL CHECK(refund_method IN ('CASH', 'UPI', 'CARD')),
    taxable_reversal_paise INTEGER NOT NULL,
    cgst_reversal_paise INTEGER NOT NULL,
    sgst_reversal_paise INTEGER NOT NULL,
    igst_reversal_paise INTEGER NOT NULL,
    tax_reversal_paise INTEGER NOT NULL,
    total_refund_paise INTEGER NOT NULL,
    cogs_reversal_paise INTEGER NOT NULL DEFAULT 0,
    journal_id TEXT NOT NULL REFERENCES journals(id) ON DELETE RESTRICT,
    created_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL,
    UNIQUE(business_id, credit_note_number)
  )`,

  `CREATE TABLE IF NOT EXISTS credit_note_lines (
    id TEXT PRIMARY KEY,
    credit_note_id TEXT NOT NULL REFERENCES credit_notes(id) ON DELETE RESTRICT,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    sale_line_id TEXT NOT NULL REFERENCES sale_lines(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK(qty > 0),
    condition TEXT NOT NULL CHECK(condition IN ('RESTOCK', 'DAMAGED')),
    taxable_reversal_paise INTEGER NOT NULL,
    cgst_reversal_paise INTEGER NOT NULL,
    sgst_reversal_paise INTEGER NOT NULL,
    igst_reversal_paise INTEGER NOT NULL,
    tax_reversal_paise INTEGER NOT NULL,
    line_refund_paise INTEGER NOT NULL,
    cogs_reversal_paise INTEGER NOT NULL DEFAULT 0
  )`,

  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    category TEXT NOT NULL,
    vendor TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
    payment_method TEXT NOT NULL CHECK(payment_method IN ('CASH', 'UPI', 'CARD')),
    journal_id TEXT NOT NULL REFERENCES journals(id) ON DELETE RESTRICT,
    recorded_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS shifts (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    status TEXT NOT NULL CHECK(status IN ('OPEN', 'CLOSED')),
    opened_by TEXT NOT NULL REFERENCES users(id),
    opened_at TEXT NOT NULL,
    opening_cash_paise INTEGER NOT NULL CHECK(opening_cash_paise >= 0),
    closed_by TEXT REFERENCES users(id),
    closed_at TEXT,
    cash_sales_paise INTEGER,
    cash_expenses_paise INTEGER,
    cash_refunds_paise INTEGER,
    expected_cash_paise INTEGER,
    counted_cash_paise INTEGER,
    variance_paise INTEGER,
    variance_reason TEXT
  )`,

  `CREATE INDEX IF NOT EXISTS idx_cn_biz_date ON credit_notes(business_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_cn_invoice ON credit_notes(business_id, invoice_id)`,
  `CREATE INDEX IF NOT EXISTS idx_cnl_sale_line ON credit_note_lines(business_id, sale_line_id)`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_biz_date ON expenses(business_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_shifts_biz_loc ON shifts(business_id, location_id, opened_at)`,
];

let g3SchemaClient: Client | null = null;

export async function ensureG3Schema(): Promise<Client> {
  const db = await ensureBellaSchema();
  if (g3SchemaClient !== db) {
    for (const stmt of G3_SCHEMA_STATEMENTS) {
      await db.execute(stmt);
    }
    g3SchemaClient = db;
  }
  return db;
}

export function resetG3SchemaCache(): void {
  g3SchemaClient = null;
}

async function ensureExpenseOpsAccount(
  exec: { execute: (args: { sql: string; args: (string | number | null)[] }) => Promise<{ rows: Record<string, unknown>[] }> },
  businessId: string,
  nowIso: string
): Promise<string> {
  const existing = await exec.execute({
    sql: `SELECT id FROM accounts WHERE business_id = ? AND system_key = 'EXPENSE_OPS'`,
    args: [businessId],
  });
  if (existing.rows.length > 0) {
    return String(existing.rows[0].id);
  }
  const accountId = `acct_${businessId}_EXPENSE_OPS`;
  await exec.execute({
    sql: `INSERT OR IGNORE INTO accounts (id, business_id, code, name, account_type, system_key, is_active, created_at)
          VALUES (?, ?, '5200', 'Operating Expenses', 'EXPENSE', 'EXPENSE_OPS', 1, ?)`,
    args: [accountId, businessId, nowIso],
  });
  const after = await exec.execute({
    sql: `SELECT id FROM accounts WHERE business_id = ? AND system_key = 'EXPENSE_OPS'`,
    args: [businessId],
  });
  if (after.rows.length === 0) {
    throw new Error(`Failed to provision EXPENSE_OPS account for business ${businessId}`);
  }
  return String(after.rows[0].id);
}

function proportionalReversal(
  originalTotal: number,
  alreadyReversed: number,
  qty: number,
  soldQty: number,
  alreadyReturnedQty: number
): number {
  if (qty <= 0 || originalTotal === 0) return 0;
  if (alreadyReturnedQty + qty === soldQty) {
    return originalTotal - alreadyReversed;
  }
  return Math.round((originalTotal * qty) / soldQty);
}

export async function listReturnsData(session: SessionContext) {
  const db = await ensureG3Schema();

  const cnRes = await db.execute({
    sql: `SELECT cn.id, cn.invoice_id, cn.sale_id, cn.credit_note_number, cn.reason,
                 cn.refund_method, cn.taxable_reversal_paise, cn.cgst_reversal_paise,
                 cn.sgst_reversal_paise, cn.igst_reversal_paise, cn.tax_reversal_paise,
                 cn.total_refund_paise, cn.cogs_reversal_paise, cn.journal_id,
                 cn.created_by, cn.created_at, i.invoice_number, u.full_name as created_by_name
          FROM credit_notes cn
          JOIN invoices i ON i.id = cn.invoice_id
          JOIN users u ON u.id = cn.created_by
          WHERE cn.business_id = ?
          ORDER BY cn.created_at DESC
          LIMIT 50`,
    args: [session.activeBusinessId],
  });

  const creditNoteIds = cnRes.rows.map((r) => String(r.id));
  const linesByCn = new Map<string, Array<Record<string, unknown>>>();
  if (creditNoteIds.length > 0) {
    const placeholders = creditNoteIds.map(() => '?').join(', ');
    const cnlRes = await db.execute({
      sql: `SELECT id, credit_note_id, sale_line_id, variant_id, sku, name, qty, condition,
                   taxable_reversal_paise, cgst_reversal_paise, sgst_reversal_paise,
                   igst_reversal_paise, tax_reversal_paise, line_refund_paise, cogs_reversal_paise
            FROM credit_note_lines
            WHERE business_id = ? AND credit_note_id IN (${placeholders})`,
      args: [session.activeBusinessId, ...creditNoteIds],
    });
    for (const row of cnlRes.rows) {
      const cnId = String(row.credit_note_id);
      const list = linesByCn.get(cnId) ?? [];
      list.push({
        id: String(row.id),
        saleLineId: String(row.sale_line_id),
        variantId: String(row.variant_id),
        sku: String(row.sku),
        name: String(row.name),
        qty: Number(row.qty),
        condition: String(row.condition),
        taxableReversalPaise: Number(row.taxable_reversal_paise),
        cgstReversalPaise: Number(row.cgst_reversal_paise),
        sgstReversalPaise: Number(row.sgst_reversal_paise),
        igstReversalPaise: Number(row.igst_reversal_paise),
        taxReversalPaise: Number(row.tax_reversal_paise),
        lineRefundPaise: Number(row.line_refund_paise),
        cogsReversalPaise: Number(row.cogs_reversal_paise),
      });
      linesByCn.set(cnId, list);
    }
  }

  const creditNotes = cnRes.rows.map((r) => ({
    id: String(r.id),
    invoiceId: String(r.invoice_id),
    invoiceNumber: String(r.invoice_number),
    saleId: String(r.sale_id),
    creditNoteNumber: String(r.credit_note_number),
    reason: String(r.reason),
    refundMethod: String(r.refund_method) as PaymentMethod,
    taxableReversalPaise: Number(r.taxable_reversal_paise),
    cgstReversalPaise: Number(r.cgst_reversal_paise),
    sgstReversalPaise: Number(r.sgst_reversal_paise),
    igstReversalPaise: Number(r.igst_reversal_paise),
    taxReversalPaise: Number(r.tax_reversal_paise),
    totalRefundPaise: Number(r.total_refund_paise),
    cogsReversalPaise: Number(r.cogs_reversal_paise),
    journalId: String(r.journal_id),
    createdBy: String(r.created_by),
    createdByName: String(r.created_by_name),
    createdAt: String(r.created_at),
    lines: linesByCn.get(String(r.id)) ?? [],
  }));

  const invRes = await db.execute({
    sql: `SELECT i.id as invoice_id, i.invoice_number, i.issued_at, s.id as sale_id,
                 s.customer_name, s.grand_total_paise, s.taxable_total_paise, s.tax_total_paise
          FROM invoices i
          JOIN sales s ON s.id = i.sale_id
          WHERE i.business_id = ? AND s.status = 'POSTED'
          ORDER BY i.issued_at DESC
          LIMIT 50`,
    args: [session.activeBusinessId],
  });

  const saleLineRes = await db.execute({
    sql: `SELECT sl.id as sale_line_id, sl.sale_id, sl.variant_id, sl.sku, sl.name, sl.qty as sold_qty,
                 sl.line_total_paise, sl.taxable_value_paise, sl.tax_total_paise,
                 COALESCE((
                   SELECT SUM(cnl.qty)
                   FROM credit_note_lines cnl
                   WHERE cnl.business_id = sl.business_id AND cnl.sale_line_id = sl.id
                 ), 0) as already_returned_qty
          FROM sale_lines sl
          WHERE sl.business_id = ?`,
    args: [session.activeBusinessId],
  });

  const returnableBySale = new Map<string, Array<Record<string, unknown>>>();
  for (const r of saleLineRes.rows) {
    const soldQty = Number(r.sold_qty);
    const alreadyReturnedQty = Number(r.already_returned_qty);
    const remainingQty = soldQty - alreadyReturnedQty;
    const saleId = String(r.sale_id);
    const list = returnableBySale.get(saleId) ?? [];
    list.push({
      saleLineId: String(r.sale_line_id),
      variantId: String(r.variant_id),
      sku: String(r.sku),
      name: String(r.name),
      soldQty,
      alreadyReturnedQty,
      remainingQty,
      lineTotalPaise: Number(r.line_total_paise),
      taxableValuePaise: Number(r.taxable_value_paise),
      taxTotalPaise: Number(r.tax_total_paise),
    });
    returnableBySale.set(saleId, list);
  }

  const returnableInvoices = invRes.rows
    .map((r) => {
      const lines = (returnableBySale.get(String(r.sale_id)) ?? []).filter(
        (l) => Number(l.remainingQty) > 0
      );
      return {
        invoiceId: String(r.invoice_id),
        invoiceNumber: String(r.invoice_number),
        saleId: String(r.sale_id),
        issuedAt: String(r.issued_at),
        customerName: String(r.customer_name),
        grandTotalPaise: Number(r.grand_total_paise),
        taxableTotalPaise: Number(r.taxable_total_paise),
        taxTotalPaise: Number(r.tax_total_paise),
        returnableLines: lines,
        lines,
      };
    })
    .filter((inv) => inv.returnableLines.length > 0);

  return { creditNotes, returnableInvoices, invoices: returnableInvoices };
}

export async function createCreditNote(session: SessionContext, input: CreateReturnInput) {
  const invoiceId = input.invoiceId?.trim();
  if (!invoiceId) {
    throw new BusinessError('invoiceId is required', 400, 'MISSING_INVOICE_ID');
  }
  const reason = input.reason?.trim();
  if (!reason) {
    throw new BusinessError('reason is required for a sales return', 400, 'MISSING_REASON');
  }
  if (!VALID_METHODS.has(input.refundMethod)) {
    throw new BusinessError('refundMethod must be CASH, UPI, or CARD', 400, 'INVALID_REFUND_METHOD');
  }
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new BusinessError('At least one return line is required', 400, 'EMPTY_RETURN_LINES');
  }

  const seenVariants = new Set<string>();
  for (const line of input.lines) {
    if (!line.variantId?.trim()) {
      throw new BusinessError('Each return line requires a variantId', 400, 'MISSING_VARIANT_ID');
    }
    if (seenVariants.has(line.variantId)) {
      throw new BusinessError(`Duplicate variantId in return request: ${line.variantId}`, 400, 'DUPLICATE_VARIANT');
    }
    seenVariants.add(line.variantId);
    if (!Number.isSafeInteger(line.qty) || line.qty <= 0) {
      throw new BusinessError(`Return qty must be a positive integer for ${line.variantId}`, 400, 'INVALID_QTY');
    }
    if (!VALID_CONDITIONS.has(line.condition)) {
      throw new BusinessError(`Return condition must be RESTOCK or DAMAGED for ${line.variantId}`, 400, 'INVALID_CONDITION');
    }
  }

  const db = await ensureG3Schema();
  const tx = await db.transaction('write');
  const now = new Date();
  const nowIso = now.toISOString();

  try {
    // 1. Validate invoice belongs to activeBusinessId
    const invRes = await tx.execute({
      sql: `SELECT i.id, i.invoice_number, i.sale_id, s.location_id, s.status
            FROM invoices i
            JOIN sales s ON s.id = i.sale_id
            WHERE i.id = ? AND i.business_id = ?`,
      args: [invoiceId, session.activeBusinessId],
    });
    if (invRes.rows.length === 0) {
      throw new BusinessError('Invoice not found in active business', 404, 'INVOICE_NOT_FOUND');
    }
    const inv = invRes.rows[0];
    if (String(inv.status) !== 'POSTED') {
      throw new BusinessError('Only POSTED invoices can be returned', 409, 'INVOICE_NOT_RETURNABLE');
    }
    const saleId = String(inv.sale_id);
    const invoiceNumber = String(inv.invoice_number);
    const saleLocationId = String(inv.location_id);

    // 2. Load sale lines & previously returned totals
    const slRes = await tx.execute({
      sql: `SELECT id, variant_id, sku, name, qty, taxable_value_paise, cgst_paise, sgst_paise, igst_paise,
                   tax_total_paise, line_total_paise, cost_total_paise
            FROM sale_lines
            WHERE sale_id = ? AND business_id = ?`,
      args: [saleId, session.activeBusinessId],
    });
    const saleLineByVariant = new Map<string, Record<string, unknown>>();
    for (const r of slRes.rows) {
      saleLineByVariant.set(String(r.variant_id), r);
    }

    const prevRes = await tx.execute({
      sql: `SELECT cnl.sale_line_id,
                   COALESCE(SUM(cnl.qty), 0) as qty,
                   COALESCE(SUM(cnl.taxable_reversal_paise), 0) as taxable,
                   COALESCE(SUM(cnl.cgst_reversal_paise), 0) as cgst,
                   COALESCE(SUM(cnl.sgst_reversal_paise), 0) as sgst,
                   COALESCE(SUM(cnl.igst_reversal_paise), 0) as igst,
                   COALESCE(SUM(cnl.cogs_reversal_paise), 0) as cogs
            FROM credit_note_lines cnl
            JOIN credit_notes cn ON cn.id = cnl.credit_note_id
            WHERE cn.business_id = ? AND cn.invoice_id = ?
            GROUP BY cnl.sale_line_id`,
      args: [session.activeBusinessId, invoiceId],
    });
    const prevBySaleLine = new Map<
      string,
      { qty: number; taxable: number; cgst: number; sgst: number; igst: number; cogs: number }
    >();
    for (const r of prevRes.rows) {
      prevBySaleLine.set(String(r.sale_line_id), {
        qty: Number(r.qty),
        taxable: Number(r.taxable),
        cgst: Number(r.cgst),
        sgst: Number(r.sgst),
        igst: Number(r.igst),
        cogs: Number(r.cogs),
      });
    }

    // 3. Compute exact proportional integer-paise reversals
    interface ComputedReturnLine {
      saleLineId: string;
      variantId: string;
      sku: string;
      name: string;
      qty: number;
      condition: ReturnCondition;
      taxableReversalPaise: number;
      cgstReversalPaise: number;
      sgstReversalPaise: number;
      igstReversalPaise: number;
      taxReversalPaise: number;
      lineRefundPaise: number;
      cogsReversalPaise: number;
      unitCostPaise: number;
    }

    const computedLines: ComputedReturnLine[] = [];
    let taxableTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let cogsRestockTotal = 0;

    for (const reqLine of input.lines) {
      const sl = saleLineByVariant.get(reqLine.variantId);
      if (!sl) {
        throw new BusinessError(
          `Variant ${reqLine.variantId} is not present on invoice ${invoiceNumber}`,
          400,
          'VARIANT_NOT_ON_INVOICE'
        );
      }
      const saleLineId = String(sl.id);
      const soldQty = Number(sl.qty);
      const prev = prevBySaleLine.get(saleLineId) ?? { qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, cogs: 0 };
      const remainingQty = soldQty - prev.qty;

      if (reqLine.qty > remainingQty) {
        throw new BusinessError(
          `Over-return rejected for ${String(sl.sku)}: requested ${reqLine.qty}, remaining returnable ${remainingQty} (sold ${soldQty}, already returned ${prev.qty})`,
          409,
          'OVER_RETURN'
        );
      }

      const taxableRev = proportionalReversal(Number(sl.taxable_value_paise), prev.taxable, reqLine.qty, soldQty, prev.qty);
      const cgstRev = proportionalReversal(Number(sl.cgst_paise), prev.cgst, reqLine.qty, soldQty, prev.qty);
      const sgstRev = proportionalReversal(Number(sl.sgst_paise), prev.sgst, reqLine.qty, soldQty, prev.qty);
      const igstRev = proportionalReversal(Number(sl.igst_paise), prev.igst, reqLine.qty, soldQty, prev.qty);
      const taxRev = cgstRev + sgstRev + igstRev;
      const lineRefund = taxableRev + taxRev;

      const origCogs = Number(sl.cost_total_paise);
      const lineCogsRev =
        reqLine.condition === 'RESTOCK'
          ? proportionalReversal(origCogs, prev.cogs, reqLine.qty, soldQty, prev.qty)
          : 0;
      const unitCostPaise = soldQty > 0 ? Math.round(origCogs / soldQty) : 0;

      taxableTotal += taxableRev;
      cgstTotal += cgstRev;
      sgstTotal += sgstRev;
      igstTotal += igstRev;
      cogsRestockTotal += lineCogsRev;

      computedLines.push({
        saleLineId,
        variantId: reqLine.variantId,
        sku: String(sl.sku),
        name: String(sl.name),
        qty: reqLine.qty,
        condition: reqLine.condition,
        taxableReversalPaise: taxableRev,
        cgstReversalPaise: cgstRev,
        sgstReversalPaise: sgstRev,
        igstReversalPaise: igstRev,
        taxReversalPaise: taxRev,
        lineRefundPaise: lineRefund,
        cogsReversalPaise: lineCogsRev,
        unitCostPaise,
      });
    }

    const taxTotal = cgstTotal + sgstTotal + igstTotal;
    const totalRefundPaise = taxableTotal + taxTotal;

    // 4. Allocate credit note sequence number
    const fy = getFiscalYearCode(now);
    const cnSeqKey = `CN-${fy}`;
    const seqPrefix = session.activeBusinessSlug.slice(0, 2).toUpperCase().replace(/[^A-Z]/g, 'B');
    await tx.execute({
      sql: `INSERT OR IGNORE INTO invoice_sequences (business_id, fiscal_year, prefix, last_number)
            VALUES (?, ?, ?, 0)`,
      args: [session.activeBusinessId, cnSeqKey, `CN-${seqPrefix}`],
    });
    await tx.execute({
      sql: `UPDATE invoice_sequences SET last_number = last_number + 1
            WHERE business_id = ? AND fiscal_year = ?`,
      args: [session.activeBusinessId, cnSeqKey],
    });
    const seqRes = await tx.execute({
      sql: `SELECT prefix, last_number FROM invoice_sequences WHERE business_id = ? AND fiscal_year = ?`,
      args: [session.activeBusinessId, cnSeqKey],
    });
    const creditNoteNumber = `${String(seqRes.rows[0].prefix)}/${fy}/${String(Number(seqRes.rows[0].last_number)).padStart(4, '0')}`;

    // 5. Build and post balanced double-entry journal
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
    if (taxableTotal > 0) {
      jLines.push({
        accountId: getAcct('SALES_REVENUE'),
        debitPaise: taxableTotal,
        creditPaise: 0,
        memo: `Sales return ${creditNoteNumber} (${invoiceNumber})`,
      });
    }
    if (cgstTotal > 0) {
      jLines.push({
        accountId: getAcct('OUTPUT_CGST'),
        debitPaise: cgstTotal,
        creditPaise: 0,
        memo: `CGST reversal ${creditNoteNumber}`,
      });
    }
    if (sgstTotal > 0) {
      jLines.push({
        accountId: getAcct('OUTPUT_SGST'),
        debitPaise: sgstTotal,
        creditPaise: 0,
        memo: `SGST reversal ${creditNoteNumber}`,
      });
    }
    if (igstTotal > 0) {
      jLines.push({
        accountId: getAcct('OUTPUT_IGST'),
        debitPaise: igstTotal,
        creditPaise: 0,
        memo: `IGST reversal ${creditNoteNumber}`,
      });
    }
    if (totalRefundPaise > 0) {
      jLines.push({
        accountId: getAcct(input.refundMethod),
        debitPaise: 0,
        creditPaise: totalRefundPaise,
        memo: `${input.refundMethod} refund ${creditNoteNumber}`,
      });
    }
    if (cogsRestockTotal > 0) {
      jLines.push({
        accountId: getAcct('INVENTORY'),
        debitPaise: cogsRestockTotal,
        creditPaise: 0,
        memo: `Restock inventory ${creditNoteNumber}`,
      });
      jLines.push({
        accountId: getAcct('COGS'),
        debitPaise: 0,
        creditPaise: cogsRestockTotal,
        memo: `COGS reversal ${creditNoteNumber}`,
      });
    }

    const totalDebitPaise = jLines.reduce((s, l) => s + l.debitPaise, 0);
    const totalCreditPaise = jLines.reduce((s, l) => s + l.creditPaise, 0);
    if (totalDebitPaise !== totalCreditPaise) {
      throw new Error(`Accounting invariant violated on return: Dr ${totalDebitPaise} !== Cr ${totalCreditPaise}`);
    }

    const creditNoteId = `cn_${crypto.randomUUID()}`;
    const journalId = `jrn_${crypto.randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
            VALUES (?, ?, ?, 'CREDIT_NOTE', ?, ?, ?, ?, ?, ?)`,
      args: [
        journalId,
        session.activeBusinessId,
        nowIso.slice(0, 10),
        creditNoteId,
        `Credit Note ${creditNoteNumber} against ${invoiceNumber}`,
        totalDebitPaise,
        totalCreditPaise,
        session.userId,
        nowIso,
      ],
    });
    for (const jl of jLines) {
      await tx.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [`jl_${crypto.randomUUID()}`, journalId, session.activeBusinessId, jl.accountId, jl.debitPaise, jl.creditPaise, jl.memo],
      });
    }

    // 6. Insert credit note header
    await tx.execute({
      sql: `INSERT INTO credit_notes (
              id, business_id, location_id, invoice_id, sale_id, credit_note_number, reason, refund_method,
              taxable_reversal_paise, cgst_reversal_paise, sgst_reversal_paise, igst_reversal_paise,
              tax_reversal_paise, total_refund_paise, cogs_reversal_paise, journal_id, created_by, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        creditNoteId,
        session.activeBusinessId,
        saleLocationId,
        invoiceId,
        saleId,
        creditNoteNumber,
        reason,
        input.refundMethod,
        taxableTotal,
        cgstTotal,
        sgstTotal,
        igstTotal,
        taxTotal,
        totalRefundPaise,
        cogsRestockTotal,
        journalId,
        session.userId,
        nowIso,
      ],
    });

    // 7. Insert credit note lines & conditionally restock inventory
    const damagedNotes: Array<{ variantId: string; sku: string; qty: number; note: string }> = [];
    for (const cl of computedLines) {
      await tx.execute({
        sql: `INSERT INTO credit_note_lines (
                id, credit_note_id, business_id, sale_line_id, variant_id, sku, name, qty, condition,
                taxable_reversal_paise, cgst_reversal_paise, sgst_reversal_paise, igst_reversal_paise,
                tax_reversal_paise, line_refund_paise, cogs_reversal_paise
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `cnl_${crypto.randomUUID()}`,
          creditNoteId,
          session.activeBusinessId,
          cl.saleLineId,
          cl.variantId,
          cl.sku,
          cl.name,
          cl.qty,
          cl.condition,
          cl.taxableReversalPaise,
          cl.cgstReversalPaise,
          cl.sgstReversalPaise,
          cl.igstReversalPaise,
          cl.taxReversalPaise,
          cl.lineRefundPaise,
          cl.cogsReversalPaise,
        ],
      });

      if (cl.condition === 'RESTOCK') {
        await tx.execute({
          sql: `INSERT OR IGNORE INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
                VALUES (?, ?, ?, 0, 0, ?)`,
          args: [session.activeBusinessId, saleLocationId, cl.variantId, nowIso],
        });
        await tx.execute({
          sql: `UPDATE stock_balances
                SET on_hand_qty = on_hand_qty + ?, updated_at = ?
                WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
          args: [cl.qty, nowIso, session.activeBusinessId, saleLocationId, cl.variantId],
        });
        await tx.execute({
          sql: `INSERT INTO stock_movements (
                  id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise,
                  reference_type, reference_id, reason, actor_user_id, created_at
                ) VALUES (?, ?, ?, ?, 'RETURN_RESTOCK', ?, ?, 'CREDIT_NOTE', ?, ?, ?, ?)`,
          args: [
            `mov_${crypto.randomUUID()}`,
            session.activeBusinessId,
            saleLocationId,
            cl.variantId,
            cl.qty,
            cl.unitCostPaise,
            creditNoteId,
            `Return restock ${creditNoteNumber}: ${reason}`,
            session.userId,
            nowIso,
          ],
        });
      } else {
        // DAMAGED: do NOT increment sellable stock_balances; record DAMAGE audit note.
        damagedNotes.push({
          variantId: cl.variantId,
          sku: cl.sku,
          qty: cl.qty,
          note: `DAMAGE return ${creditNoteNumber} (${cl.sku} x${cl.qty}) — not restocked into sellable inventory`,
        });
        await tx.execute({
          sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
                VALUES (?, ?, ?, 'return.damage_noted', 'variant', ?, ?, ?)`,
          args: [
            `aud_${crypto.randomUUID()}`,
            session.activeBusinessId,
            session.userId,
            cl.variantId,
            JSON.stringify({
              movementType: 'DAMAGE',
              creditNoteId,
              creditNoteNumber,
              invoiceId,
              invoiceNumber,
              sku: cl.sku,
              qty: cl.qty,
              reason,
              restocked: false,
            }),
            nowIso,
          ],
        });
      }
    }

    // 8. Audit event for the credit note
    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'pos.credit_note_created', 'credit_note', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        creditNoteId,
        JSON.stringify({
          creditNoteNumber,
          invoiceId,
          invoiceNumber,
          refundMethod: input.refundMethod,
          totalRefundPaise,
          cogsReversalPaise: cogsRestockTotal,
          lineCount: computedLines.length,
          damagedCount: damagedNotes.length,
          reason,
        }),
        nowIso,
      ],
    });

    await tx.commit();

    return {
      creditNoteId,
      creditNoteNumber,
      invoiceId,
      invoiceNumber,
      saleId,
      refundMethod: input.refundMethod,
      reason,
      taxableReversalPaise: taxableTotal,
      cgstReversalPaise: cgstTotal,
      sgstReversalPaise: sgstTotal,
      igstReversalPaise: igstTotal,
      taxReversalPaise: taxTotal,
      totalRefundPaise,
      cogsReversalPaise: cogsRestockTotal,
      journalId,
      createdAt: nowIso,
      lines: computedLines,
      damagedNotes,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function listExpenses(session: SessionContext) {
  const db = await ensureG3Schema();
  const res = await db.execute({
    sql: `SELECT e.id, e.category, e.vendor, e.description, e.amount_paise, e.payment_method,
                 e.journal_id, e.recorded_by, e.created_at, u.full_name as recorded_by_name
          FROM expenses e
          JOIN users u ON u.id = e.recorded_by
          WHERE e.business_id = ?
          ORDER BY e.created_at DESC
          LIMIT 100`,
    args: [session.activeBusinessId],
  });
  const totalRes = await db.execute({
    sql: `SELECT COALESCE(SUM(amount_paise), 0) as total_paise, COUNT(*) as count
          FROM expenses WHERE business_id = ?`,
    args: [session.activeBusinessId],
  });
  return {
    expenses: res.rows.map((r) => ({
      id: String(r.id),
      category: String(r.category),
      vendor: String(r.vendor),
      description: String(r.description),
      amountPaise: Number(r.amount_paise),
      paymentMethod: String(r.payment_method) as PaymentMethod,
      journalId: String(r.journal_id),
      recordedBy: String(r.recorded_by),
      recordedByName: String(r.recorded_by_name),
      createdAt: String(r.created_at),
    })),
    totalExpensesPaise: Number(totalRes.rows[0]?.total_paise ?? 0),
    totalPaise: Number(totalRes.rows[0]?.total_paise ?? 0),
    count: Number(totalRes.rows[0]?.count ?? 0),
  };
}

export async function createExpense(session: SessionContext, input: CreateExpenseInput) {
  const category = input.category?.trim();
  const vendor = input.vendor?.trim();
  const description = input.description?.trim() ?? '';
  if (!category) {
    throw new BusinessError('category is required', 400, 'MISSING_CATEGORY');
  }
  if (!vendor) {
    throw new BusinessError('vendor is required', 400, 'MISSING_VENDOR');
  }
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new BusinessError('amountPaise must be a positive integer in paise', 400, 'INVALID_AMOUNT');
  }
  if (!VALID_METHODS.has(input.paymentMethod)) {
    throw new BusinessError('paymentMethod must be CASH, UPI, or CARD', 400, 'INVALID_PAYMENT_METHOD');
  }

  const db = await ensureG3Schema();
  const tx = await db.transaction('write');
  const nowIso = new Date().toISOString();

  try {
    const expenseOpsAcctId = await ensureExpenseOpsAccount(tx, session.activeBusinessId, nowIso);
    const payAcctRes = await tx.execute({
      sql: 'SELECT id FROM accounts WHERE business_id = ? AND system_key = ?',
      args: [session.activeBusinessId, input.paymentMethod],
    });
    if (payAcctRes.rows.length === 0) {
      throw new Error(`Missing system GL account "${input.paymentMethod}" for business ${session.activeBusinessId}`);
    }
    const payAcctId = String(payAcctRes.rows[0].id);

    const expenseId = `exp_${crypto.randomUUID()}`;
    const journalId = `jrn_${crypto.randomUUID()}`;
    const narration = `Expense: ${category} — ${vendor}${description ? ` (${description})` : ''}`;

    await tx.execute({
      sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
            VALUES (?, ?, ?, 'EXPENSE', ?, ?, ?, ?, ?, ?)`,
      args: [
        journalId,
        session.activeBusinessId,
        nowIso.slice(0, 10),
        expenseId,
        narration,
        input.amountPaise,
        input.amountPaise,
        session.userId,
        nowIso,
      ],
    });
    await tx.execute({
      sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
            VALUES (?, ?, ?, ?, ?, 0, ?), (?, ?, ?, ?, 0, ?, ?)`,
      args: [
        `jl_${crypto.randomUUID()}`,
        journalId,
        session.activeBusinessId,
        expenseOpsAcctId,
        input.amountPaise,
        `${category} — ${vendor}`,
        `jl_${crypto.randomUUID()}`,
        journalId,
        session.activeBusinessId,
        payAcctId,
        input.amountPaise,
        `${input.paymentMethod} paid ${vendor}`,
      ],
    });

    await tx.execute({
      sql: `INSERT INTO expenses (id, business_id, location_id, category, vendor, description, amount_paise, payment_method, journal_id, recorded_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        expenseId,
        session.activeBusinessId,
        session.activeLocationId,
        category,
        vendor,
        description,
        input.amountPaise,
        input.paymentMethod,
        journalId,
        session.userId,
        nowIso,
      ],
    });

    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'expense.recorded', 'expense', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        expenseId,
        JSON.stringify({ category, vendor, description, amountPaise: input.amountPaise, paymentMethod: input.paymentMethod }),
        nowIso,
      ],
    });

    await tx.commit();

    return {
      id: expenseId,
      category,
      vendor,
      description,
      amountPaise: input.amountPaise,
      paymentMethod: input.paymentMethod,
      journalId,
      recordedBy: session.userId,
      createdAt: nowIso,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

async function computeShiftCashTotals(
  exec: { execute: (args: { sql: string; args: (string | number | null)[] }) => Promise<{ rows: Record<string, unknown>[] }> },
  businessId: string,
  locationId: string,
  openedAt: string,
  untilIso: string
) {
  const cashSalesRes = await exec.execute({
    sql: `SELECT COALESCE(SUM(p.amount_paise), 0) as total
          FROM payments p
          JOIN sales s ON s.id = p.sale_id
          WHERE p.business_id = ? AND s.location_id = ? AND s.status = 'POSTED'
            AND p.method = 'CASH' AND p.created_at >= ? AND p.created_at <= ?`,
    args: [businessId, locationId, openedAt, untilIso],
  });
  const cashExpRes = await exec.execute({
    sql: `SELECT COALESCE(SUM(amount_paise), 0) as total
          FROM expenses
          WHERE business_id = ? AND location_id = ?
            AND payment_method = 'CASH' AND created_at >= ? AND created_at <= ?`,
    args: [businessId, locationId, openedAt, untilIso],
  });
  const cashRefRes = await exec.execute({
    sql: `SELECT COALESCE(SUM(total_refund_paise), 0) as total
          FROM credit_notes
          WHERE business_id = ? AND location_id = ?
            AND refund_method = 'CASH' AND created_at >= ? AND created_at <= ?`,
    args: [businessId, locationId, openedAt, untilIso],
  });
  return {
    cashSalesPaise: Number(cashSalesRes.rows[0]?.total ?? 0),
    cashExpensesPaise: Number(cashExpRes.rows[0]?.total ?? 0),
    cashRefundsPaise: Number(cashRefRes.rows[0]?.total ?? 0),
  };
}

export async function listShifts(session: SessionContext) {
  const db = await ensureG3Schema();
  const res = await db.execute({
    sql: `SELECT sh.id, sh.status, sh.opened_by, sh.opened_at, sh.opening_cash_paise,
                 sh.closed_by, sh.closed_at, sh.cash_sales_paise, sh.cash_expenses_paise,
                 sh.cash_refunds_paise, sh.expected_cash_paise, sh.counted_cash_paise,
                 sh.variance_paise, sh.variance_reason,
                 uo.full_name as opened_by_name,
                 uc.full_name as closed_by_name
          FROM shifts sh
          JOIN users uo ON uo.id = sh.opened_by
          LEFT JOIN users uc ON uc.id = sh.closed_by
          WHERE sh.business_id = ? AND sh.location_id = ?
          ORDER BY sh.opened_at DESC
          LIMIT 50`,
    args: [session.activeBusinessId, session.activeLocationId],
  });

  const nowIso = new Date().toISOString();
  const shifts = [];
  for (const r of res.rows) {
    const status = String(r.status) as 'OPEN' | 'CLOSED';
    const openingCashPaise = Number(r.opening_cash_paise);
    if (status === 'OPEN') {
      const live = await computeShiftCashTotals(
        db,
        session.activeBusinessId,
        session.activeLocationId,
        String(r.opened_at),
        nowIso
      );
      const expectedCashPaise = openingCashPaise + live.cashSalesPaise - live.cashExpensesPaise - live.cashRefundsPaise;
      shifts.push({
        id: String(r.id),
        status,
        openedBy: String(r.opened_by),
        openedByName: String(r.opened_by_name),
        openedAt: String(r.opened_at),
        openingCashPaise,
        closedBy: null,
        closedByName: null,
        closedAt: null,
        cashSalesPaise: live.cashSalesPaise,
        cashExpensesPaise: live.cashExpensesPaise,
        cashRefundsPaise: live.cashRefundsPaise,
        expectedCashPaise,
        countedCashPaise: null,
        variancePaise: null,
        varianceReason: null,
      });
    } else {
      shifts.push({
        id: String(r.id),
        status,
        openedBy: String(r.opened_by),
        openedByName: String(r.opened_by_name),
        openedAt: String(r.opened_at),
        openingCashPaise,
        closedBy: r.closed_by ? String(r.closed_by) : null,
        closedByName: r.closed_by_name ? String(r.closed_by_name) : null,
        closedAt: r.closed_at ? String(r.closed_at) : null,
        cashSalesPaise: r.cash_sales_paise != null ? Number(r.cash_sales_paise) : 0,
        cashExpensesPaise: r.cash_expenses_paise != null ? Number(r.cash_expenses_paise) : 0,
        cashRefundsPaise: r.cash_refunds_paise != null ? Number(r.cash_refunds_paise) : 0,
        expectedCashPaise: r.expected_cash_paise != null ? Number(r.expected_cash_paise) : openingCashPaise,
        countedCashPaise: r.counted_cash_paise != null ? Number(r.counted_cash_paise) : null,
        variancePaise: r.variance_paise != null ? Number(r.variance_paise) : null,
        varianceReason: r.variance_reason ? String(r.variance_reason) : null,
      });
    }
  }

  return {
    activeShift: shifts.find((s) => s.status === 'OPEN') ?? null,
    shifts,
  };
}

export async function openShift(session: SessionContext, openingCashPaise: number) {
  if (!Number.isSafeInteger(openingCashPaise) || openingCashPaise < 0) {
    throw new BusinessError('openingCashPaise must be a non-negative integer in paise', 400, 'INVALID_OPENING_CASH');
  }
  const db = await ensureG3Schema();
  const tx = await db.transaction('write');
  const nowIso = new Date().toISOString();

  try {
    const existing = await tx.execute({
      sql: `SELECT id FROM shifts WHERE business_id = ? AND location_id = ? AND status = 'OPEN' LIMIT 1`,
      args: [session.activeBusinessId, session.activeLocationId],
    });
    if (existing.rows.length > 0) {
      throw new BusinessError('A shift is already open for this location', 409, 'SHIFT_ALREADY_OPEN');
    }

    const shiftId = `shf_${crypto.randomUUID()}`;
    await tx.execute({
      sql: `INSERT INTO shifts (id, business_id, location_id, status, opened_by, opened_at, opening_cash_paise)
            VALUES (?, ?, ?, 'OPEN', ?, ?, ?)`,
      args: [shiftId, session.activeBusinessId, session.activeLocationId, session.userId, nowIso, openingCashPaise],
    });

    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'shift.opened', 'shift', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        shiftId,
        JSON.stringify({ locationId: session.activeLocationId, openingCashPaise }),
        nowIso,
      ],
    });

    await tx.commit();
    return {
      id: shiftId,
      status: 'OPEN' as const,
      openedBy: session.userId,
      openedAt: nowIso,
      openingCashPaise,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function closeShift(
  session: SessionContext,
  params: { shiftId: string; countedCashPaise: number; varianceReason?: string }
) {
  const shiftId = params.shiftId?.trim();
  if (!shiftId) {
    throw new BusinessError('shiftId is required', 400, 'MISSING_SHIFT_ID');
  }
  if (!Number.isSafeInteger(params.countedCashPaise) || params.countedCashPaise < 0) {
    throw new BusinessError('countedCashPaise must be a non-negative integer in paise', 400, 'INVALID_COUNTED_CASH');
  }

  const db = await ensureG3Schema();
  const tx = await db.transaction('write');
  const nowIso = new Date().toISOString();

  try {
    const shRes = await tx.execute({
      sql: `SELECT id, status, opened_at, opening_cash_paise, location_id
            FROM shifts
            WHERE id = ? AND business_id = ?`,
      args: [shiftId, session.activeBusinessId],
    });
    if (shRes.rows.length === 0) {
      throw new BusinessError('Shift not found in active business', 404, 'SHIFT_NOT_FOUND');
    }
    const sh = shRes.rows[0];
    if (String(sh.status) !== 'OPEN') {
      throw new BusinessError('Shift is already closed', 409, 'SHIFT_ALREADY_CLOSED');
    }

    const openedAt = String(sh.opened_at);
    const openingCashPaise = Number(sh.opening_cash_paise);
    const locationId = String(sh.location_id);

    const { cashSalesPaise, cashExpensesPaise, cashRefundsPaise } = await computeShiftCashTotals(
      tx,
      session.activeBusinessId,
      locationId,
      openedAt,
      nowIso
    );
    const expectedCashPaise = openingCashPaise + cashSalesPaise - cashExpensesPaise - cashRefundsPaise;
    const variancePaise = params.countedCashPaise - expectedCashPaise;
    const varianceReason = params.varianceReason?.trim() || null;

    await tx.execute({
      sql: `UPDATE shifts
            SET status = 'CLOSED', closed_by = ?, closed_at = ?,
                cash_sales_paise = ?, cash_expenses_paise = ?, cash_refunds_paise = ?,
                expected_cash_paise = ?, counted_cash_paise = ?, variance_paise = ?, variance_reason = ?
            WHERE id = ? AND business_id = ?`,
      args: [
        session.userId,
        nowIso,
        cashSalesPaise,
        cashExpensesPaise,
        cashRefundsPaise,
        expectedCashPaise,
        params.countedCashPaise,
        variancePaise,
        varianceReason,
        shiftId,
        session.activeBusinessId,
      ],
    });

    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'shift.closed', 'shift', ?, ?, ?)`,
      args: [
        `aud_${crypto.randomUUID()}`,
        session.activeBusinessId,
        session.userId,
        shiftId,
        JSON.stringify({
          locationId,
          openingCashPaise,
          cashSalesPaise,
          cashExpensesPaise,
          cashRefundsPaise,
          expectedCashPaise,
          countedCashPaise: params.countedCashPaise,
          variancePaise,
          varianceReason,
        }),
        nowIso,
      ],
    });

    await tx.commit();
    return {
      id: shiftId,
      status: 'CLOSED' as const,
      openedAt,
      closedAt: nowIso,
      openingCashPaise,
      cashSalesPaise,
      cashExpensesPaise,
      cashRefundsPaise,
      expectedCashPaise,
      countedCashPaise: params.countedCashPaise,
      variancePaise,
      varianceReason,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
