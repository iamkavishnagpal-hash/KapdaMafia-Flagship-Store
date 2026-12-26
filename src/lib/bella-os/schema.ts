export const SCHEMA_VERSION = 1;

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS businesses (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    industry_pack TEXT NOT NULL CHECK(industry_pack IN ('retail', 'coffee_qsr', 'services')),
    legal_name TEXT NOT NULL,
    gstin TEXT,
    state_code TEXT NOT NULL DEFAULT '06',
    currency TEXT NOT NULL DEFAULT 'INR',
    fiscal_year_start_month INTEGER NOT NULL DEFAULT 4,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    state_code TEXT NOT NULL DEFAULT '06',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(business_id, code)
  )`,

  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS memberships (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    default_location_id TEXT REFERENCES locations(id) ON DELETE SET NULL,
    role TEXT NOT NULL CHECK(role IN ('owner', 'manager', 'cashier', 'accountant', 'stock', 'auditor')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, business_id)
  )`,

  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    active_business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    active_location_id TEXT REFERENCES locations(id) ON DELETE SET NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    account_type TEXT NOT NULL CHECK(account_type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
    system_key TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE(business_id, code),
    UNIQUE(business_id, system_key)
  )`,

  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    brand_label TEXT NOT NULL DEFAULT 'Core',
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    hsn_sac TEXT NOT NULL DEFAULT '6109',
    unit TEXT NOT NULL DEFAULT 'PCS',
    gst_rate_bps INTEGER NOT NULL CHECK(gst_rate_bps >= 0 AND gst_rate_bps <= 2800),
    tax_mode TEXT NOT NULL CHECK(tax_mode IN ('INCLUSIVE', 'EXCLUSIVE')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS variants (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    sku TEXT NOT NULL,
    barcode TEXT,
    label TEXT NOT NULL,
    unit_price_paise INTEGER NOT NULL CHECK(unit_price_paise >= 0),
    unit_cost_paise INTEGER NOT NULL CHECK(unit_cost_paise >= 0),
    reorder_point INTEGER NOT NULL DEFAULT 3,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE(business_id, sku)
  )`,

  `CREATE TABLE IF NOT EXISTS stock_balances (
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    on_hand_qty INTEGER NOT NULL CHECK(on_hand_qty >= 0),
    reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK(reserved_qty >= 0),
    updated_at TEXT NOT NULL,
    PRIMARY KEY(business_id, location_id, variant_id)
  )`,

  `CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    movement_type TEXT NOT NULL CHECK(movement_type IN ('OPENING', 'SALE', 'RETURN_RESTOCK', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE')),
    qty_delta INTEGER NOT NULL CHECK(qty_delta != 0),
    unit_cost_paise INTEGER NOT NULL CHECK(unit_cost_paise >= 0),
    reference_type TEXT NOT NULL,
    reference_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    actor_user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS parties (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    party_type TEXT NOT NULL CHECK(party_type IN ('CUSTOMER', 'SUPPLIER', 'BOTH')),
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    gstin TEXT,
    state_code TEXT NOT NULL DEFAULT '06',
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS invoice_sequences (
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    fiscal_year TEXT NOT NULL,
    prefix TEXT NOT NULL,
    last_number INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(business_id, fiscal_year)
  )`,

  `CREATE TABLE IF NOT EXISTS quotes (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    party_id TEXT REFERENCES parties(id) ON DELETE SET NULL,
    supply_type TEXT NOT NULL CHECK(supply_type IN ('INTRA_STATE', 'INTER_STATE')),
    version INTEGER NOT NULL DEFAULT 1,
    payload_json TEXT NOT NULL,
    grand_total_paise INTEGER NOT NULL,
    tax_total_paise INTEGER NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id),
    expires_at TEXT NOT NULL,
    consumed_at TEXT,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
    quote_id TEXT REFERENCES quotes(id),
    party_id TEXT REFERENCES parties(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT,
    supply_type TEXT NOT NULL CHECK(supply_type IN ('INTRA_STATE', 'INTER_STATE')),
    gross_subtotal_paise INTEGER NOT NULL,
    discount_total_paise INTEGER NOT NULL,
    taxable_total_paise INTEGER NOT NULL,
    cgst_total_paise INTEGER NOT NULL,
    sgst_total_paise INTEGER NOT NULL,
    igst_total_paise INTEGER NOT NULL,
    tax_total_paise INTEGER NOT NULL,
    round_off_paise INTEGER NOT NULL,
    grand_total_paise INTEGER NOT NULL,
    cost_total_paise INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('POSTED', 'REVERSED')),
    cashier_user_id TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS sale_lines (
    id TEXT PRIMARY KEY,
    sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    hsn_sac TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK(qty > 0),
    unit_price_paise INTEGER NOT NULL,
    gross_line_paise INTEGER NOT NULL,
    discount_paise INTEGER NOT NULL,
    taxable_value_paise INTEGER NOT NULL,
    gst_rate_bps INTEGER NOT NULL,
    tax_mode TEXT NOT NULL,
    cgst_paise INTEGER NOT NULL,
    sgst_paise INTEGER NOT NULL,
    igst_paise INTEGER NOT NULL,
    tax_total_paise INTEGER NOT NULL,
    line_total_paise INTEGER NOT NULL,
    cost_total_paise INTEGER NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    sale_id TEXT UNIQUE NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    invoice_number TEXT NOT NULL,
    fiscal_year TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    UNIQUE(business_id, invoice_number)
  )`,

  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
    method TEXT NOT NULL CHECK(method IN ('CASH', 'UPI', 'CARD')),
    evidence_type TEXT NOT NULL CHECK(evidence_type IN ('CASH_RECORDED', 'MANUAL_REFERENCE', 'PROVIDER_VERIFIED')),
    reference TEXT,
    amount_paise INTEGER NOT NULL CHECK(amount_paise > 0),
    recorded_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS journals (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    entry_date TEXT NOT NULL,
    reference_type TEXT NOT NULL,
    reference_id TEXT NOT NULL,
    narration TEXT NOT NULL,
    total_debit_paise INTEGER NOT NULL,
    total_credit_paise INTEGER NOT NULL CHECK(total_debit_paise = total_credit_paise),
    posted_by TEXT NOT NULL REFERENCES users(id),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS journal_lines (
    id TEXT PRIMARY KEY,
    journal_id TEXT NOT NULL REFERENCES journals(id) ON DELETE RESTRICT,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
    debit_paise INTEGER NOT NULL DEFAULT 0 CHECK(debit_paise >= 0),
    credit_paise INTEGER NOT NULL DEFAULT 0 CHECK(credit_paise >= 0),
    memo TEXT,
    CHECK((debit_paise > 0 AND credit_paise = 0) OR (credit_paise > 0 AND debit_paise = 0))
  )`,

  `CREATE TABLE IF NOT EXISTS idempotency_keys (
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    operation TEXT NOT NULL,
    idem_key TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    response_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY(business_id, operation, idem_key)
  )`,

  `CREATE TABLE IF NOT EXISTS outbox_events (
    id TEXT PRIMARY KEY,
    business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE RESTRICT,
    event_type TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'DISPATCHED', 'FAILED')),
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    business_id TEXT,
    actor_user_id TEXT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    detail_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE INDEX IF NOT EXISTS idx_variants_biz ON variants(business_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sales_biz_date ON sales(business_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_movements_biz_var ON stock_movements(business_id, variant_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_journal_lines_acct ON journal_lines(business_id, account_id)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_biz_date ON audit_events(business_id, created_at)`,
];
