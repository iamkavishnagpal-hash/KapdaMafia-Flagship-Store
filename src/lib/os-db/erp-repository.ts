import crypto from 'crypto';
import { dbAll, dbExec, dbOne } from './client';
import { adjustProductStock } from './repository';
import type {
  OsAccount,
  OsAttendance,
  OsEmployee,
  OsJournalEntry,
  OsJournalLine,
  OsLeave,
  OsMigrationBatch,
  OsPayroll,
  OsPosShift,
  OsPurchaseItem,
  OsPurchaseOrder,
  OsStockTransfer,
  OsWarehouse,
} from './types';

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return (raw as T) ?? fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ─── WAREHOUSES & TRANSFERS ─────────────────────────────────────────────────

export async function listWarehouses(): Promise<OsWarehouse[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_warehouses ORDER BY is_primary DESC, name ASC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    code: String(r.code),
    address: String(r.address || ''),
    is_primary: Boolean(Number(r.is_primary)),
    active: Boolean(Number(r.active)),
    created_at: String(r.created_at || ''),
  }));
}

export async function listStockTransfers(): Promise<OsStockTransfer[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_stock_transfers ORDER BY created_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    transfer_no: String(r.transfer_no),
    from_warehouse_id: String(r.from_warehouse_id),
    to_warehouse_id: String(r.to_warehouse_id),
    items: parseJson<OsStockTransfer['items']>(r.items_json, []),
    status: String(r.status || 'completed'),
    notes: String(r.notes || ''),
    created_by: String(r.created_by || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createStockTransfer(input: {
  from_warehouse_id: string;
  to_warehouse_id: string;
  items: OsStockTransfer['items'];
  notes?: string;
  created_by: string;
}): Promise<OsStockTransfer> {
  const id = uid('trf');
  const now = new Date().toISOString();
  const transferNo = `TRF-${Date.now().toString().slice(-6)}`;
  await dbExec(
    `INSERT INTO os_stock_transfers (id, transfer_no, from_warehouse_id, to_warehouse_id, items_json, status, notes, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, transferNo, input.from_warehouse_id, input.to_warehouse_id, JSON.stringify(input.items), 'completed', input.notes || '', input.created_by, now]
  );
  return {
    id,
    transfer_no: transferNo,
    from_warehouse_id: input.from_warehouse_id,
    to_warehouse_id: input.to_warehouse_id,
    items: input.items,
    status: 'completed',
    notes: input.notes || '',
    created_by: input.created_by,
    created_at: now,
  };
}

// ─── PURCHASE ORDERS & GRN ──────────────────────────────────────────────────

export async function listPurchaseOrders(): Promise<OsPurchaseOrder[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_purchase_orders ORDER BY created_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    po_no: String(r.po_no),
    supplier_id: r.supplier_id ? String(r.supplier_id) : null,
    supplier_name: String(r.supplier_name),
    supplier_gstin: String(r.supplier_gstin || ''),
    items: parseJson<OsPurchaseItem[]>(r.items_json, []),
    subtotal: Number(r.subtotal || 0),
    gst_total: Number(r.gst_total || 0),
    grand_total: Number(r.grand_total || 0),
    status: (r.status || 'ordered') as OsPurchaseOrder['status'],
    grn_no: String(r.grn_no || ''),
    received_at: String(r.received_at || ''),
    notes: String(r.notes || ''),
    created_by: String(r.created_by || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createPurchaseOrder(input: {
  supplier_id?: string | null;
  supplier_name: string;
  supplier_gstin?: string;
  items: OsPurchaseItem[];
  notes?: string;
  created_by: string;
}): Promise<OsPurchaseOrder> {
  const id = uid('po');
  const now = new Date().toISOString();
  const poNo = `PO-${Date.now().toString().slice(-6)}`;
  const subtotal = input.items.reduce((s, x) => s + x.cost_price * x.qty, 0);
  const gstTotal = input.items.reduce((s, x) => s + (x.cost_price * x.qty * (x.gst_rate || 5)) / 100, 0);
  const grandTotal = Math.round(subtotal + gstTotal);

  await dbExec(
    `INSERT INTO os_purchase_orders (id, po_no, supplier_id, supplier_name, supplier_gstin, items_json, subtotal, gst_total, grand_total, status, grn_no, received_at, notes, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, poNo, input.supplier_id || null, input.supplier_name, input.supplier_gstin || '', JSON.stringify(input.items), subtotal, gstTotal, grandTotal, 'ordered', '', '', input.notes || '', input.created_by, now]
  );
  return (await listPurchaseOrders()).find((x) => x.id === id)!;
}

export async function receivePurchaseOrderGRN(poId: string, actor: string): Promise<OsPurchaseOrder | null> {
  const po = (await listPurchaseOrders()).find((x) => x.id === poId);
  if (!po || po.status === 'received' || po.status === 'billed') return po || null;
  const now = new Date().toISOString();
  const grnNo = `GRN-${Date.now().toString().slice(-6)}`;

  for (const item of po.items) {
    if (item.product_id && item.size && item.qty > 0) {
      await adjustProductStock(item.product_id, item.size, item.qty, 'po_grn_in', grnNo, actor);
    }
  }
  await dbExec('UPDATE os_purchase_orders SET status = ?, grn_no = ?, received_at = ? WHERE id = ?', [
    'received',
    grnNo,
    now,
    po.id,
  ]);
  return (await listPurchaseOrders()).find((x) => x.id === po.id) ?? null;
}

// ─── DOUBLE-ENTRY ACCOUNTING ────────────────────────────────────────────────

export async function listAccounts(): Promise<OsAccount[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_accounts ORDER BY code ASC');
  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    type: String(r.type) as OsAccount['type'],
    balance: Number(r.balance || 0),
    is_system: Boolean(Number(r.is_system)),
    updated_at: String(r.updated_at || ''),
  }));
}

export async function listJournalEntries(): Promise<OsJournalEntry[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_journal_entries ORDER BY created_at DESC LIMIT 120');
  return rows.map((r) => ({
    id: String(r.id),
    entry_no: String(r.entry_no),
    entry_date: String(r.entry_date),
    ref_type: String(r.ref_type || ''),
    ref_id: String(r.ref_id || ''),
    narration: String(r.narration),
    lines: parseJson<OsJournalLine[]>(r.lines_json, []),
    total_debit: Number(r.total_debit || 0),
    total_credit: Number(r.total_credit || 0),
    created_by: String(r.created_by || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function postJournalEntry(input: {
  entry_date?: string;
  ref_type?: string;
  ref_id?: string;
  narration: string;
  lines: OsJournalLine[];
  created_by: string;
}): Promise<OsJournalEntry> {
  const totalDebit = Math.round(input.lines.reduce((s, l) => s + Number(l.debit || 0), 0) * 100) / 100;
  const totalCredit = Math.round(input.lines.reduce((s, l) => s + Number(l.credit || 0), 0) * 100) / 100;
  if (Math.abs(totalDebit - totalCredit) > 0.05 || totalDebit <= 0) {
    throw new Error(`Unbalanced journal entry: Debit ₹${totalDebit} ≠ Credit ₹${totalCredit}`);
  }
  const id = uid('jrn');
  const now = new Date().toISOString();
  const entryNo = `JV-${Date.now().toString().slice(-6)}`;
  const entryDate = input.entry_date || now.slice(0, 10);

  await dbExec(
    `INSERT INTO os_journal_entries (id, entry_no, entry_date, ref_type, ref_id, narration, lines_json, total_debit, total_credit, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, entryNo, entryDate, input.ref_type || 'manual', input.ref_id || '', input.narration, JSON.stringify(input.lines), totalDebit, totalCredit, input.created_by, now]
  );

  for (const l of input.lines) {
    const netDelta = Number(l.debit || 0) - Number(l.credit || 0);
    await dbExec('UPDATE os_accounts SET balance = balance + ?, updated_at = ? WHERE id = ?', [
      netDelta,
      now,
      l.account_id,
    ]);
  }

  return (await listJournalEntries()).find((j) => j.id === id)!;
}

// ─── HR, ATTENDANCE, LEAVES & PAYROLL ───────────────────────────────────────

export async function listEmployees(): Promise<OsEmployee[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_employees ORDER BY emp_code ASC');
  return rows.map((r) => ({
    id: String(r.id),
    emp_code: String(r.emp_code),
    name: String(r.name),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    department: String(r.department || ''),
    designation: String(r.designation || ''),
    branch: String(r.branch || ''),
    base_salary: Number(r.base_salary || 0),
    upi_or_bank: String(r.upi_or_bank || ''),
    status: (r.status === 'inactive' ? 'inactive' : 'active') as OsEmployee['status'],
    joined_at: String(r.joined_at || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function upsertEmployee(input: Partial<OsEmployee> & { name: string }): Promise<OsEmployee> {
  const now = new Date().toISOString();
  const id = input.id || uid('emp');
  const empCode = input.emp_code || `KM-EMP-${String(Math.floor(100 + Math.random() * 899))}`;
  await dbExec(
    `INSERT INTO os_employees (id, emp_code, name, phone, email, department, designation, branch, base_salary, upi_or_bank, status, joined_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, phone = excluded.phone, email = excluded.email, department = excluded.department,
       designation = excluded.designation, branch = excluded.branch, base_salary = excluded.base_salary,
       upi_or_bank = excluded.upi_or_bank, status = excluded.status`,
    [
      id,
      empCode,
      input.name.trim(),
      input.phone || '',
      input.email || '',
      input.department || 'Store Operations',
      input.designation || 'Sales Associate',
      input.branch || 'NIT-5 Flagship',
      Number(input.base_salary || 18000),
      input.upi_or_bank || '',
      input.status || 'active',
      input.joined_at || now.slice(0, 10),
      input.created_at || now,
    ]
  );
  return (await listEmployees()).find((e) => e.id === id)!;
}

export async function listAttendance(attDate?: string): Promise<OsAttendance[]> {
  const rows = attDate
    ? await dbAll<Record<string, unknown>>('SELECT * FROM os_attendance WHERE att_date = ? ORDER BY employee_name ASC', [attDate])
    : await dbAll<Record<string, unknown>>('SELECT * FROM os_attendance ORDER BY att_date DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    employee_id: String(r.employee_id),
    employee_name: String(r.employee_name),
    att_date: String(r.att_date),
    status: String(r.status) as OsAttendance['status'],
    check_in: String(r.check_in || ''),
    check_out: String(r.check_out || ''),
    notes: String(r.notes || ''),
  }));
}

export async function markAttendance(input: Omit<OsAttendance, 'id'>): Promise<OsAttendance> {
  const attDate = input.att_date || (input as { date?: string }).date || new Date().toISOString().slice(0, 10);
  const id = `att_${input.employee_id}_${attDate}`;
  await dbExec(
    `INSERT INTO os_attendance (id, employee_id, employee_name, att_date, status, check_in, check_out, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out, notes = excluded.notes`,
    [id, input.employee_id || '', input.employee_name || '', attDate, input.status || 'present', input.check_in || '11:00', input.check_out || '', input.notes || '']
  );
  return { id, ...input, att_date: attDate };
}

export async function listLeaves(): Promise<OsLeave[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_leaves ORDER BY created_at DESC LIMIT 60');
  return rows.map((r) => ({
    id: String(r.id),
    employee_id: String(r.employee_id),
    employee_name: String(r.employee_name),
    from_date: String(r.from_date),
    to_date: String(r.to_date),
    reason: String(r.reason || ''),
    status: String(r.status) as OsLeave['status'],
    approved_by: String(r.approved_by || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createOrUpdateLeave(input: Partial<OsLeave>): Promise<void> {
  const now = new Date().toISOString();
  if (input.id && input.status) {
    await dbExec('UPDATE os_leaves SET status = ?, approved_by = ? WHERE id = ?', [
      input.status,
      input.approved_by || 'owner',
      input.id,
    ]);
    return;
  }
  const id = uid('lv');
  await dbExec(
    `INSERT INTO os_leaves (id, employee_id, employee_name, from_date, to_date, reason, status, approved_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.employee_id || '', input.employee_name || '', input.from_date || now.slice(0, 10), input.to_date || now.slice(0, 10), input.reason || '', 'pending', '', now]
  );
}

export async function listPayroll(): Promise<OsPayroll[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_payroll ORDER BY month_key DESC, employee_name ASC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    month_key: String(r.month_key),
    employee_id: String(r.employee_id),
    employee_name: String(r.employee_name),
    days_worked: Number(r.days_worked || 0),
    base_salary: Number(r.base_salary || 0),
    deductions: Number(r.deductions || 0),
    bonus: Number(r.bonus || 0),
    net_pay: Number(r.net_pay || 0),
    status: (r.status === 'paid' ? 'paid' : 'draft') as OsPayroll['status'],
    paid_at: String(r.paid_at || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function generateMonthlyPayroll(monthKey: string): Promise<OsPayroll[]> {
  const emps = (await listEmployees()).filter((e) => e.status === 'active' && e.base_salary > 0);
  const now = new Date().toISOString();
  for (const e of emps) {
    const id = `pay_${monthKey}_${e.id}`;
    const existing = await dbOne('SELECT id FROM os_payroll WHERE id = ?', [id]);
    if (!existing) {
      await dbExec(
        `INSERT INTO os_payroll (id, month_key, employee_id, employee_name, days_worked, base_salary, deductions, bonus, net_pay, status, paid_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, monthKey, e.id, e.name, 26, e.base_salary, 0, 0, e.base_salary, 'draft', '', now]
      );
    }
  }
  return listPayroll();
}

// ─── POS SHIFTS & CASH REGISTER ─────────────────────────────────────────────

export async function listPosShifts(): Promise<OsPosShift[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_pos_shifts ORDER BY opened_at DESC LIMIT 30');
  return rows.map((r) => ({
    id: String(r.id),
    shift_no: String(r.shift_no),
    cashier_email: String(r.cashier_email),
    warehouse_id: String(r.warehouse_id || 'wh_nit5'),
    opening_cash: Number(r.opening_cash || 0),
    cash_sales: Number(r.cash_sales || 0),
    upi_sales: Number(r.upi_sales || 0),
    card_sales: Number(r.card_sales || 0),
    expected_cash: Number(r.expected_cash || 0),
    counted_cash: Number(r.counted_cash || 0),
    variance: Number(r.variance || 0),
    status: (r.status === 'closed' ? 'closed' : 'open') as OsPosShift['status'],
    opened_at: String(r.opened_at || ''),
    closed_at: String(r.closed_at || ''),
  }));
}

export async function openPosShift(cashierEmail: string, openingCash: number): Promise<OsPosShift> {
  const id = uid('shf');
  const now = new Date().toISOString();
  const shiftNo = `SHF-${Date.now().toString().slice(-6)}`;
  await dbExec(
    `INSERT INTO os_pos_shifts (id, shift_no, cashier_email, warehouse_id, opening_cash, cash_sales, upi_sales, card_sales, expected_cash, counted_cash, variance, status, opened_at, closed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, shiftNo, cashierEmail, 'wh_nit5', openingCash, 0, 0, 0, openingCash, 0, 0, 'open', now, '']
  );
  return (await listPosShifts()).find((s) => s.id === id)!;
}

export async function closePosShift(id: string, countedCash: number): Promise<OsPosShift | null> {
  const shift = (await listPosShifts()).find((s) => s.id === id);
  if (!shift) return null;
  const now = new Date().toISOString();
  const expected = shift.opening_cash + shift.cash_sales;
  const variance = countedCash - expected;
  await dbExec(
    'UPDATE os_pos_shifts SET expected_cash = ?, counted_cash = ?, variance = ?, status = ?, closed_at = ? WHERE id = ?',
    [expected, countedCash, variance, 'closed', now, id]
  );
  return (await listPosShifts()).find((s) => s.id === id) ?? null;
}

// ─── BUNDLE COMPONENT STOCK DEDUCTION ───────────────────────────────────────

export async function deductBundleComponentsIfAny(
  productId: string,
  qty: number,
  stockSign: number,
  refId: string,
  actor: string
): Promise<void> {
  const row = await dbOne<{ components_json: string }>(
    'SELECT components_json FROM os_bundles WHERE bundle_product_id = ?',
    [productId]
  );
  if (!row) return;
  const comps = parseJson<Array<{ product_id: string; size: string; qty: number }>>(row.components_json, []);
  for (const c of comps) {
    await adjustProductStock(
      c.product_id,
      c.size || 'M',
      stockSign * (c.qty || 1) * qty,
      'bundle_component',
      refId,
      actor
    );
  }
}

// ─── DATA MIGRATION BATCHES ─────────────────────────────────────────────────

export async function listMigrationBatches(): Promise<OsMigrationBatch[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_migration_batches ORDER BY created_at DESC LIMIT 50');
  return rows.map((r) => ({
    id: String(r.id),
    batch_no: String(r.batch_no),
    source_system: String(r.source_system) as OsMigrationBatch['source_system'],
    import_type: String(r.import_type),
    file_name: String(r.file_name),
    total_rows: Number(r.total_rows || 0),
    imported_rows: Number(r.imported_rows || 0),
    skipped_rows: Number(r.skipped_rows || 0),
    failed_rows: Number(r.failed_rows || 0),
    reconciliation: parseJson<Record<string, unknown>>(r.reconciliation_json, {}),
    status: String(r.status || 'completed'),
    approved_by: String(r.approved_by || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function recordMigrationBatch(input: Omit<OsMigrationBatch, 'id' | 'batch_no' | 'created_at'>): Promise<OsMigrationBatch> {
  const id = uid('mig');
  const now = new Date().toISOString();
  const batchNo = `MIG-${Date.now().toString().slice(-6)}`;
  await dbExec(
    `INSERT INTO os_migration_batches (id, batch_no, source_system, import_type, file_name, total_rows, imported_rows, skipped_rows, failed_rows, reconciliation_json, status, approved_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      batchNo,
      input.source_system,
      input.import_type,
      input.file_name,
      input.total_rows,
      input.imported_rows,
      input.skipped_rows,
      input.failed_rows,
      JSON.stringify(input.reconciliation || {}),
      input.status,
      input.approved_by,
      now,
    ]
  );
  return (await listMigrationBatches()).find((m) => m.id === id)!;
}
