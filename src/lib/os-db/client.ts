import { createClient, type Client as LibsqlClient, type InValue } from '@libsql/client';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { seedDatabase } from './seed';

export type DbDriver = 'postgres' | 'supabase_bridge' | 'libsql';

let pgPool: Pool | null = null;
let libsqlClient: LibsqlClient | null = null;
let initPromise: Promise<void> | null = null;

export function getDbDriver(): DbDriver {
  if (process.env.POSTGRES_URL || process.env.DATABASE_URL) {
    return 'postgres';
  }
  if (
    process.env.SUPABASE_DB_BRIDGE_URL &&
    process.env.SUPABASE_DB_BRIDGE_KEY &&
    process.env.SUPABASE_ANON_KEY
  ) {
    return 'supabase_bridge';
  }
  return 'libsql';
}

export function getDbStatusInfo() {
  const driver = getDbDriver();
  if (driver === 'postgres') {
    return { driver: 'postgres', persistent: true, label: 'Cloud PostgreSQL' };
  }
  if (driver === 'supabase_bridge') {
    return { driver: 'supabase_bridge', persistent: true, label: 'Supabase Cloud PostgreSQL (ap-south-1)' };
  }
  if (process.env.TURSO_DATABASE_URL) {
    return { driver: 'libsql', persistent: true, label: 'Turso Cloud libSQL' };
  }
  const onVercel = Boolean(process.env.VERCEL);
  return {
    driver: 'libsql',
    persistent: !onVercel,
    label: onVercel ? 'Ephemeral /tmp SQLite (Connect POSTGRES_URL for cloud persistence)' : 'Local SQLite (data/kapda-os.db)',
  };
}

function getPgPool(): Pool {
  if (!pgPool) {
    const conn = process.env.POSTGRES_URL || process.env.DATABASE_URL;
    pgPool = new Pool({
      connectionString: conn,
      ssl: conn?.includes('localhost') || conn?.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pgPool;
}

function getLibsql(): LibsqlClient {
  if (!libsqlClient) {
    if (process.env.TURSO_DATABASE_URL) {
      libsqlClient = createClient({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      });
    } else {
      const baseDir = process.env.VERCEL ? '/tmp' : path.join(process.cwd(), 'data');
      if (!fs.existsSync(baseDir)) {
        fs.mkdirSync(baseDir, { recursive: true });
      }
      const dbPath = path.join(baseDir, 'kapda-os.db');
      libsqlClient = createClient({ url: `file:${dbPath}` });
    }
  }
  return libsqlClient;
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function bridgeQuery<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const url = process.env.SUPABASE_DB_BRIDGE_URL!;
  const bridgeKey = process.env.SUPABASE_DB_BRIDGE_KEY!;
  const anonKey = process.env.SUPABASE_ANON_KEY!;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${anonKey}`,
      'x-km-bridge-key': bridgeKey,
    },
    body: JSON.stringify({ sql: toPgSql(sql), params }),
    cache: 'no-store',
  });
  const data = (await res.json()) as { rows?: T[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Supabase bridge error (${res.status})`);
  }
  return data.rows ?? [];
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS os_users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'cashier',
    role_id TEXT NOT NULL DEFAULT 'role_cashier',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_products (
    id TEXT PRIMARY KEY,
    sku TEXT NOT NULL,
    barcode TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    world TEXT NOT NULL DEFAULT 'clothing',
    category TEXT NOT NULL DEFAULT 'tees',
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL DEFAULT 0,
    mrp REAL NOT NULL DEFAULT 0,
    cost_price REAL NOT NULL DEFAULT 0,
    hsn_code TEXT NOT NULL DEFAULT '6109',
    gst_rate REAL NOT NULL DEFAULT 5,
    color TEXT NOT NULL DEFAULT '#1c1c1c',
    gsm TEXT NOT NULL DEFAULT '',
    fabric TEXT NOT NULL DEFAULT '',
    fit TEXT NOT NULL DEFAULT '',
    care TEXT NOT NULL DEFAULT '',
    shipping TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    fit_image_url TEXT NOT NULL DEFAULT '',
    gallery_json TEXT NOT NULL DEFAULT '[]',
    stock_json TEXT NOT NULL DEFAULT '{}',
    low_stock_threshold INTEGER NOT NULL DEFAULT 3,
    status TEXT NOT NULL DEFAULT 'published',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_parties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    gstin TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'customer',
    billing_address TEXT NOT NULL DEFAULT '',
    state_code TEXT NOT NULL DEFAULT '06',
    opening_balance REAL NOT NULL DEFAULT 0,
    balance REAL NOT NULL DEFAULT 0,
    credit_limit REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_invoices (
    id TEXT PRIMARY KEY,
    invoice_no TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL DEFAULT 'pos',
    doc_type TEXT NOT NULL DEFAULT 'tax_invoice',
    party_id TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    customer_gstin TEXT NOT NULL DEFAULT '',
    place_of_supply TEXT NOT NULL DEFAULT '06-Haryana',
    is_interstate INTEGER NOT NULL DEFAULT 0,
    shipping_address_json TEXT NOT NULL DEFAULT '{}',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    discount_total REAL NOT NULL DEFAULT 0,
    taxable_amount REAL NOT NULL DEFAULT 0,
    cgst_total REAL NOT NULL DEFAULT 0,
    sgst_total REAL NOT NULL DEFAULT 0,
    igst_total REAL NOT NULL DEFAULT 0,
    round_off REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    balance_due REAL NOT NULL DEFAULT 0,
    payment_mode TEXT NOT NULL DEFAULT 'cash',
    payment_status TEXT NOT NULL DEFAULT 'paid',
    fulfillment_status TEXT NOT NULL DEFAULT 'delivered',
    courier_name TEXT NOT NULL DEFAULT '',
    tracking_no TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'owner',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_purchases (
    id TEXT PRIMARY KEY,
    bill_no TEXT NOT NULL,
    supplier_id TEXT,
    supplier_name TEXT NOT NULL,
    supplier_gstin TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    gst_total REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'paid',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_expenses (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    payment_mode TEXT NOT NULL DEFAULT 'cash',
    party_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    expense_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_payments (
    id TEXT PRIMARY KEY,
    party_id TEXT,
    party_name TEXT NOT NULL DEFAULT '',
    invoice_id TEXT,
    purchase_id TEXT,
    direction TEXT NOT NULL DEFAULT 'in',
    amount REAL NOT NULL DEFAULT 0,
    mode TEXT NOT NULL DEFAULT 'cash',
    reference TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_stock_ledger (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    size TEXT NOT NULL,
    delta INTEGER NOT NULL,
    reason TEXT NOT NULL,
    ref_id TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_roles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    permissions_json TEXT NOT NULL DEFAULT '[]',
    is_system INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_audit_logs (
    id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    resource TEXT NOT NULL,
    resource_id TEXT NOT NULL DEFAULT '',
    details_json TEXT NOT NULL DEFAULT '{}',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_warehouses (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    address TEXT NOT NULL DEFAULT '',
    is_primary INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_stock_transfers (
    id TEXT PRIMARY KEY,
    transfer_no TEXT NOT NULL UNIQUE,
    from_warehouse_id TEXT NOT NULL,
    to_warehouse_id TEXT NOT NULL,
    items_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'completed',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_purchase_orders (
    id TEXT PRIMARY KEY,
    po_no TEXT NOT NULL UNIQUE,
    supplier_id TEXT,
    supplier_name TEXT NOT NULL,
    supplier_gstin TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    gst_total REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ordered',
    grn_no TEXT NOT NULL DEFAULT '',
    received_at TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_accounts (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    balance REAL NOT NULL DEFAULT 0,
    is_system INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_journal_entries (
    id TEXT PRIMARY KEY,
    entry_no TEXT NOT NULL UNIQUE,
    entry_date TEXT NOT NULL,
    ref_type TEXT NOT NULL DEFAULT '',
    ref_id TEXT NOT NULL DEFAULT '',
    narration TEXT NOT NULL,
    lines_json TEXT NOT NULL DEFAULT '[]',
    total_debit REAL NOT NULL DEFAULT 0,
    total_credit REAL NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_employees (
    id TEXT PRIMARY KEY,
    emp_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT 'Store Operations',
    designation TEXT NOT NULL DEFAULT 'Sales Associate',
    branch TEXT NOT NULL DEFAULT 'NIT-5 Flagship',
    base_salary REAL NOT NULL DEFAULT 18000,
    upi_or_bank TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    joined_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_attendance (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    att_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'present',
    check_in TEXT NOT NULL DEFAULT '',
    check_out TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS os_leaves (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    from_date TEXT NOT NULL,
    to_date TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    approved_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_payroll (
    id TEXT PRIMARY KEY,
    month_key TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    days_worked INTEGER NOT NULL DEFAULT 26,
    base_salary REAL NOT NULL DEFAULT 0,
    deductions REAL NOT NULL DEFAULT 0,
    bonus REAL NOT NULL DEFAULT 0,
    net_pay REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft',
    paid_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_pos_shifts (
    id TEXT PRIMARY KEY,
    shift_no TEXT NOT NULL UNIQUE,
    cashier_email TEXT NOT NULL,
    warehouse_id TEXT NOT NULL DEFAULT 'wh_nit5',
    opening_cash REAL NOT NULL DEFAULT 0,
    cash_sales REAL NOT NULL DEFAULT 0,
    upi_sales REAL NOT NULL DEFAULT 0,
    card_sales REAL NOT NULL DEFAULT 0,
    expected_cash REAL NOT NULL DEFAULT 0,
    counted_cash REAL NOT NULL DEFAULT 0,
    variance REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    opened_at TEXT NOT NULL,
    closed_at TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS os_bundles (
    id TEXT PRIMARY KEY,
    bundle_product_id TEXT NOT NULL UNIQUE,
    components_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_migration_batches (
    id TEXT PRIMARY KEY,
    batch_no TEXT NOT NULL UNIQUE,
    source_system TEXT NOT NULL,
    import_type TEXT NOT NULL,
    file_name TEXT NOT NULL,
    total_rows INTEGER NOT NULL DEFAULT 0,
    imported_rows INTEGER NOT NULL DEFAULT 0,
    skipped_rows INTEGER NOT NULL DEFAULT 0,
    failed_rows INTEGER NOT NULL DEFAULT 0,
    reconciliation_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'completed',
    approved_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_collections (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    world TEXT NOT NULL DEFAULT 'clothing',
    image_url TEXT NOT NULL DEFAULT '',
    product_ids_json TEXT NOT NULL DEFAULT '[]',
    published INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 10,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_discounts (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT 'percentage',
    value REAL NOT NULL DEFAULT 0,
    min_order_amount REAL NOT NULL DEFAULT 0,
    usage_limit INTEGER NOT NULL DEFAULT 0,
    used_count INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_gift_cards (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    initial_balance REAL NOT NULL DEFAULT 0,
    remaining_balance REAL NOT NULL DEFAULT 0,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_abandoned_checkouts (
    id TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL DEFAULT 0,
    recovery_status TEXT NOT NULL DEFAULT 'abandoned',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_channels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'connected',
    seller_id TEXT NOT NULL DEFAULT '',
    webhook_secret TEXT NOT NULL DEFAULT '',
    last_sync_at TEXT NOT NULL DEFAULT '',
    config_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS os_whatsapp_messages (
    id TEXT PRIMARY KEY,
    customer_phone TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    direction TEXT NOT NULL DEFAULT 'inbound',
    message_text TEXT NOT NULL DEFAULT '',
    intent TEXT NOT NULL DEFAULT 'general',
    reply_text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'received',
    created_at TEXT NOT NULL
  )`,
];

async function rawExecute(sql: string, params: unknown[] = []): Promise<void> {
  const driver = getDbDriver();
  if (driver === 'postgres') {
    await getPgPool().query(toPgSql(sql), params);
  } else if (driver === 'supabase_bridge') {
    await bridgeQuery(sql, params);
  } else {
    await getLibsql().execute({ sql, args: params as InValue[] });
  }
}

async function rawQueryAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const driver = getDbDriver();
  if (driver === 'postgres') {
    const res = await getPgPool().query(toPgSql(sql), params);
    return res.rows as T[];
  } else if (driver === 'supabase_bridge') {
    return bridgeQuery<T>(sql, params);
  } else {
    const res = await getLibsql().execute({ sql, args: params as InValue[] });
    return res.rows as unknown as T[];
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      if (getDbDriver() !== 'supabase_bridge') {
        for (const stmt of SCHEMA_STATEMENTS) {
          await rawExecute(stmt);
        }
      }
      await seedDatabase({
        queryAll: rawQueryAll,
        execute: rawExecute,
      });
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

export async function dbAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ensureDbReady();
  return rawQueryAll<T>(sql, params);
}

export async function dbOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await dbAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function dbExec(sql: string, params: unknown[] = []): Promise<void> {
  await ensureDbReady();
  await rawExecute(sql, params);
}
