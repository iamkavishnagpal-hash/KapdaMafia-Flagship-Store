import crypto from 'crypto';
import { ensureBellaSchema } from './db';
import { BusinessError } from './engine';
import type { SessionContext } from './auth';

export async function ensureG6Schema(): Promise<void> {
  const db = await ensureBellaSchema();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
      po_number TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      supplier_phone TEXT,
      status TEXT NOT NULL CHECK(status IN ('ORDERED', 'RECEIVED')),
      total_cost_paise INTEGER NOT NULL CHECK(total_cost_paise >= 0),
      journal_id TEXT,
      created_by TEXT NOT NULL REFERENCES users(id),
      received_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(business_id, po_number)
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS purchase_order_lines (
      id TEXT PRIMARY KEY,
      po_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
      variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
      sku TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK(qty > 0),
      unit_cost_paise INTEGER NOT NULL CHECK(unit_cost_paise >= 0),
      line_total_paise INTEGER NOT NULL CHECK(line_total_paise >= 0)
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_po_biz ON purchase_orders(business_id, created_at)`);
}

async function ensureAccountsPayableAccount(
  tx: { execute: (args: { sql: string; args: (string | number | null)[] }) => Promise<{ rows: Record<string, unknown>[] }> },
  businessId: string,
  now: string
): Promise<string> {
  const existing = await tx.execute({
    sql: `SELECT id FROM accounts WHERE business_id = ? AND system_key = 'ACCOUNTS_PAYABLE'`,
    args: [businessId],
  });
  if (existing.rows.length > 0) return String(existing.rows[0].id);

  const id = `acct_${businessId}_AP`;
  await tx.execute({
    sql: `INSERT OR IGNORE INTO accounts (id, business_id, code, name, account_type, system_key, is_active, created_at)
          VALUES (?, ?, '2000', 'Accounts Payable (Suppliers)', 'LIABILITY', 'ACCOUNTS_PAYABLE', 1, ?)`,
    args: [id, businessId, now],
  });
  return id;
}

export async function listPartiesCrm(session: SessionContext) {
  const db = await ensureBellaSchema();
  const res = await db.execute({
    sql: `SELECT customer_name,
                 COALESCE(customer_phone, '') as customer_phone,
                 COUNT(*) as order_count,
                 COALESCE(SUM(grand_total_paise), 0) as total_spent_paise,
                 COALESCE(SUM(taxable_total_paise), 0) as net_sales_paise,
                 MAX(created_at) as last_order_at
          FROM sales
          WHERE business_id = ? AND status = 'POSTED'
          GROUP BY customer_name, COALESCE(customer_phone, '')
          ORDER BY total_spent_paise DESC`,
    args: [session.activeBusinessId],
  });
  return res.rows.map((r) => ({
    name: String(r.customer_name),
    phone: String(r.customer_phone) || null,
    orderCount: Number(r.order_count),
    totalSpentPaise: Number(r.total_spent_paise),
    netSalesPaise: Number(r.net_sales_paise),
    lastOrderAt: String(r.last_order_at),
  }));
}

export async function listPurchaseOrders(session: SessionContext) {
  await ensureG6Schema();
  const db = await ensureBellaSchema();
  const poRes = await db.execute({
    sql: `SELECT id, po_number, supplier_name, supplier_phone, status, total_cost_paise, journal_id, created_at, received_at
          FROM purchase_orders WHERE business_id = ? ORDER BY created_at DESC LIMIT 50`,
    args: [session.activeBusinessId],
  });
  const lineRes = await db.execute({
    sql: `SELECT po_id, variant_id, sku, qty, unit_cost_paise, line_total_paise
          FROM purchase_order_lines WHERE business_id = ?`,
    args: [session.activeBusinessId],
  });
  const linesByPo = new Map<string, Array<{ variantId: string; sku: string; qty: number; unitCostPaise: number; lineTotalPaise: number }>>();
  for (const l of lineRes.rows) {
    const pid = String(l.po_id);
    const arr = linesByPo.get(pid) ?? [];
    arr.push({
      variantId: String(l.variant_id),
      sku: String(l.sku),
      qty: Number(l.qty),
      unitCostPaise: Number(l.unit_cost_paise),
      lineTotalPaise: Number(l.line_total_paise),
    });
    linesByPo.set(pid, arr);
  }
  return poRes.rows.map((r) => ({
    id: String(r.id),
    poNumber: String(r.po_number),
    supplierName: String(r.supplier_name),
    supplierPhone: r.supplier_phone ? String(r.supplier_phone) : null,
    status: String(r.status) as 'ORDERED' | 'RECEIVED',
    totalCostPaise: Number(r.total_cost_paise),
    journalId: r.journal_id ? String(r.journal_id) : null,
    createdAt: String(r.created_at),
    receivedAt: r.received_at ? String(r.received_at) : null,
    lines: linesByPo.get(String(r.id)) ?? [],
  }));
}

export async function createPurchaseOrder(
  session: SessionContext,
  params: {
    supplierName: string;
    supplierPhone?: string;
    lines: Array<{ variantId: string; qty: number; unitCostPaise?: number }>;
  }
) {
  await ensureG6Schema();
  const supplierName = params.supplierName?.trim();
  if (!supplierName) throw new BusinessError('Supplier name is required', 400, 'INVALID_SUPPLIER');
  if (!Array.isArray(params.lines) || params.lines.length === 0) {
    throw new BusinessError('At least one PO line is required', 400, 'EMPTY_PO');
  }

  const db = await ensureBellaSchema();
  const tx = await db.transaction('write');
  const now = new Date().toISOString();
  try {
    const poId = `po_${crypto.randomUUID()}`;
    const poNumber = `PO-${now.slice(0, 10).replace(/-/g, '')}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    let totalCostPaise = 0;
    const resolvedLines: Array<{ variantId: string; sku: string; qty: number; unitCostPaise: number; lineTotalPaise: number }> = [];

    for (const line of params.lines) {
      if (!Number.isSafeInteger(line.qty) || line.qty <= 0) {
        throw new BusinessError('PO line qty must be a positive integer', 400, 'INVALID_QTY');
      }
      const vRes = await tx.execute({
        sql: 'SELECT id, sku, unit_cost_paise FROM variants WHERE id = ? AND business_id = ?',
        args: [line.variantId, session.activeBusinessId],
      });
      if (vRes.rows.length === 0) {
        throw new BusinessError(`Variant not found in active business: ${line.variantId}`, 404, 'VARIANT_NOT_FOUND');
      }
      const costPaise =
        Number.isSafeInteger(line.unitCostPaise) && (line.unitCostPaise ?? -1) >= 0
          ? line.unitCostPaise!
          : Number(vRes.rows[0].unit_cost_paise);
      const lineTotal = costPaise * line.qty;
      totalCostPaise += lineTotal;
      resolvedLines.push({
        variantId: String(vRes.rows[0].id),
        sku: String(vRes.rows[0].sku),
        qty: line.qty,
        unitCostPaise: costPaise,
        lineTotalPaise: lineTotal,
      });
    }

    await tx.execute({
      sql: `INSERT INTO purchase_orders (id, business_id, location_id, po_number, supplier_name, supplier_phone, status, total_cost_paise, created_by, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'ORDERED', ?, ?, ?)`,
      args: [poId, session.activeBusinessId, session.activeLocationId, poNumber, supplierName, params.supplierPhone?.trim() || null, totalCostPaise, session.userId, now],
    });
    for (const l of resolvedLines) {
      await tx.execute({
        sql: `INSERT INTO purchase_order_lines (id, po_id, business_id, variant_id, sku, qty, unit_cost_paise, line_total_paise)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [`pol_${crypto.randomUUID()}`, poId, session.activeBusinessId, l.variantId, l.sku, l.qty, l.unitCostPaise, l.lineTotalPaise],
      });
    }
    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'purchase_order.created', 'purchase_order', ?, ?, ?)`,
      args: [`aud_${crypto.randomUUID()}`, session.activeBusinessId, session.userId, poId, JSON.stringify({ poNumber, supplierName, totalCostPaise }), now],
    });
    await tx.commit();
    return { poId, poNumber, status: 'ORDERED', totalCostPaise, lines: resolvedLines };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function receivePurchaseOrderGrn(session: SessionContext, poId: string) {
  await ensureG6Schema();
  const db = await ensureBellaSchema();
  const tx = await db.transaction('write');
  const now = new Date().toISOString();

  try {
    const poRes = await tx.execute({
      sql: `SELECT id, po_number, supplier_name, status, total_cost_paise, location_id
            FROM purchase_orders WHERE id = ? AND business_id = ?`,
      args: [poId, session.activeBusinessId],
    });
    if (poRes.rows.length === 0) {
      throw new BusinessError('Purchase order not found in active business', 404, 'PO_NOT_FOUND');
    }
    const po = poRes.rows[0];
    if (String(po.status) === 'RECEIVED') {
      throw new BusinessError('Purchase order has already been received (GRN completed)', 409, 'PO_ALREADY_RECEIVED');
    }

    const linesRes = await tx.execute({
      sql: `SELECT variant_id, sku, qty, unit_cost_paise, line_total_paise
            FROM purchase_order_lines WHERE po_id = ? AND business_id = ?`,
      args: [poId, session.activeBusinessId],
    });
    const locId = String(po.location_id);
    const poNumber = String(po.po_number);
    const totalCostPaise = Number(po.total_cost_paise);

    for (const l of linesRes.rows) {
      const variantId = String(l.variant_id);
      const qty = Number(l.qty);
      const costPaise = Number(l.unit_cost_paise);

      await tx.execute({
        sql: `INSERT OR IGNORE INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
              VALUES (?, ?, ?, 0, 0, ?)`,
        args: [session.activeBusinessId, locId, variantId, now],
      });
      await tx.execute({
        sql: `UPDATE stock_balances SET on_hand_qty = on_hand_qty + ?, updated_at = ?
              WHERE business_id = ? AND location_id = ? AND variant_id = ?`,
        args: [qty, now, session.activeBusinessId, locId, variantId],
      });
      await tx.execute({
        sql: `INSERT INTO stock_movements (id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise, reference_type, reference_id, reason, actor_user_id, created_at)
              VALUES (?, ?, ?, ?, 'ADJUSTMENT_IN', ?, ?, 'PURCHASE_GRN', ?, ?, ?, ?)`,
        args: [`mov_${crypto.randomUUID()}`, session.activeBusinessId, locId, variantId, qty, costPaise, poId, `GRN received ${poNumber}`, session.userId, now],
      });
    }

    let journalId: string | null = null;
    if (totalCostPaise > 0) {
      const invRes = await tx.execute({
        sql: `SELECT id FROM accounts WHERE business_id = ? AND system_key = 'INVENTORY'`,
        args: [session.activeBusinessId],
      });
      const invAcctId = String(invRes.rows[0].id);
      const apAcctId = await ensureAccountsPayableAccount(tx, session.activeBusinessId, now);

      journalId = `jrn_${crypto.randomUUID()}`;
      await tx.execute({
        sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
              VALUES (?, ?, ?, 'PURCHASE_GRN', ?, ?, ?, ?, ?, ?)`,
        args: [journalId, session.activeBusinessId, now.slice(0, 10), poId, `GRN ${poNumber} (${String(po.supplier_name)})`, totalCostPaise, totalCostPaise, session.userId, now],
      });
      await tx.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, 0, ?), (?, ?, ?, ?, 0, ?, ?)`,
        args: [
          `jl_${crypto.randomUUID()}`, journalId, session.activeBusinessId, invAcctId, totalCostPaise, `Inventory in ${poNumber}`,
          `jl_${crypto.randomUUID()}`, journalId, session.activeBusinessId, apAcctId, totalCostPaise, `Supplier payable ${poNumber}`,
        ],
      });
    }

    await tx.execute({
      sql: `UPDATE purchase_orders SET status = 'RECEIVED', received_at = ?, journal_id = ? WHERE id = ? AND business_id = ?`,
      args: [now, journalId, poId, session.activeBusinessId],
    });
    await tx.execute({
      sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
            VALUES (?, ?, ?, 'purchase_order.grn_received', 'purchase_order', ?, ?, ?)`,
      args: [`aud_${crypto.randomUUID()}`, session.activeBusinessId, session.userId, poId, JSON.stringify({ poNumber, totalCostPaise, journalId }), now],
    });

    await tx.commit();
    return { ok: true, poId, poNumber, status: 'RECEIVED', journalId, totalCostPaise };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function listAuditEvents(session: SessionContext) {
  const db = await ensureBellaSchema();
  const res = await db.execute({
    sql: `SELECT a.id, a.action, a.target_type, a.target_id, a.detail_json, a.created_at,
                 COALESCE(u.full_name, 'System') as actor_name, COALESCE(u.email, 'system') as actor_email
          FROM audit_events a
          LEFT JOIN users u ON u.id = a.actor_user_id
          WHERE a.business_id = ?
          ORDER BY a.created_at DESC
          LIMIT 100`,
    args: [session.activeBusinessId],
  });
  return res.rows.map((r) => ({
    id: String(r.id),
    action: String(r.action),
    targetType: String(r.target_type),
    targetId: String(r.target_id),
    detail: (() => {
      try {
        return JSON.parse(String(r.detail_json));
      } catch {
        return {};
      }
    })(),
    actorName: String(r.actor_name),
    actorEmail: String(r.actor_email),
    createdAt: String(r.created_at),
  }));
}
