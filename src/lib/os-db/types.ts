export type WorldType = 'clothing' | 'shoes';
export type ProductStatus = 'published' | 'draft' | 'archived';
export type PartyType = 'customer' | 'supplier' | 'both';
export type DocType =
  | 'tax_invoice'
  | 'estimate'
  | 'proforma'
  | 'credit_note'
  | 'delivery_challan'
  | 'bill_of_supply';
export type PaymentMode = 'cash' | 'upi' | 'card' | 'cod' | 'credit' | 'split';
export type PaymentStatus = 'paid' | 'partial' | 'unpaid' | 'refunded';
export type FulfillmentStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export interface OsProduct {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  world: WorldType;
  category: string;
  description: string;
  price: number;
  mrp: number;
  cost_price: number;
  hsn_code: string;
  gst_rate: number;
  color: string;
  gsm: string;
  fabric: string;
  fit: string;
  care: string;
  shipping: string;
  image_url: string;
  fit_image_url: string;
  gallery: string[];
  stock: Record<string, number>;
  low_stock_threshold: number;
  status: ProductStatus;
  featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface OsParty {
  id: string;
  name: string;
  phone: string;
  email: string;
  gstin: string;
  type: PartyType;
  billing_address: string;
  state_code: string;
  opening_balance: number;
  balance: number;
  credit_limit: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  product_id: string;
  sku: string;
  name: string;
  size: string;
  hsn_code: string;
  qty: number;
  unit_price: number;
  mrp: number;
  discount_pct: number;
  gst_rate: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  line_total: number;
}

export interface ShippingAddress {
  name?: string;
  phone?: string;
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export type OrderSource = 'pos' | 'online' | 'amazon' | 'flipkart' | 'meesho' | 'whatsapp';

export interface OsChannel {
  id: string;
  name: string;
  type: 'pos' | 'website' | 'amazon' | 'flipkart' | 'meesho' | 'whatsapp';
  status: 'connected' | 'disconnected';
  seller_id: string;
  webhook_secret: string;
  last_sync_at: string;
  config: Record<string, unknown>;
  updated_at: string;
}

export interface OsWhatsAppMessage {
  id: string;
  customer_phone: string;
  customer_name: string;
  direction: 'inbound' | 'outbound';
  message_text: string;
  intent: string;
  reply_text: string;
  status: string;
  created_at: string;
}

export interface OsInvoice {
  id: string;
  invoice_no: string;
  source: OrderSource;
  doc_type: DocType;
  party_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_gstin: string;
  place_of_supply: string;
  is_interstate: boolean;
  shipping_address: ShippingAddress;
  items: InvoiceItem[];
  subtotal: number;
  discount_total: number;
  taxable_amount: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  round_off: number;
  grand_total: number;
  paid_amount: number;
  balance_due: number;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  courier_name: string;
  tracking_no: string;
  notes: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OsPurchaseItem {
  product_id: string;
  name: string;
  size: string;
  qty: number;
  cost_price: number;
  gst_rate: number;
  line_total: number;
}

export interface OsPurchase {
  id: string;
  bill_no: string;
  supplier_id: string | null;
  supplier_name: string;
  supplier_gstin: string;
  items: OsPurchaseItem[];
  subtotal: number;
  gst_total: number;
  grand_total: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  notes: string;
  created_at: string;
}

export interface OsExpense {
  id: string;
  category: string;
  title: string;
  amount: number;
  payment_mode: PaymentMode;
  party_name: string;
  notes: string;
  expense_date: string;
  created_at: string;
}

export interface OsPayment {
  id: string;
  party_id: string | null;
  party_name: string;
  invoice_id: string | null;
  purchase_id: string | null;
  direction: 'in' | 'out';
  amount: number;
  mode: PaymentMode;
  reference: string;
  notes: string;
  created_at: string;
}

export interface BusinessProfileSettings {
  legal_name: string;
  trade_name: string;
  gstin: string;
  pan: string;
  financial_year: string;
  currency: string;
  brand_separation_mode: 'shared_entity_brand_split' | 'separate_legal_entities';
  shoes_mafia_legal_name: string;
  shoes_mafia_gstin: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  state_name: string;
  state_code: string;
  upi_id: string;
  invoice_prefix: string;
  next_invoice_seq: number;
  terms_and_conditions: string;
}

export interface StorefrontCmsSettings {
  clothing_ticker: string;
  shoes_ticker: string;
  clothing_eyebrow: string;
  clothing_headline: string;
  clothing_cta: string;
  shoes_eyebrow: string;
  shoes_headline: string;
  shoes_cta: string;
  store_address: string;
  store_hours: string;
  support_email: string;
  support_whatsapp: string;
  shipping_note: string;
  return_policy_note: string;
}

export interface OsUser {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'cashier';
  role_id: string;
  active: boolean;
  created_at: string;
}

export interface OsRole {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  is_system: boolean;
  created_at: string;
}

export interface OsCollection {
  id: string;
  slug: string;
  title: string;
  description: string;
  world: WorldType;
  image_url: string;
  product_ids: string[];
  published: boolean;
  sort_order: number;
  updated_at: string;
}

export interface OsDiscount {
  id: string;
  code: string;
  title: string;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  min_order_amount: number;
  usage_limit: number;
  used_count: number;
  active: boolean;
  expires_at: string;
  created_at: string;
}

export interface OsGiftCard {
  id: string;
  code: string;
  initial_balance: number;
  remaining_balance: number;
  customer_name: string;
  customer_phone: string;
  active: boolean;
  expires_at: string;
  created_at: string;
}

export interface OsAbandonedCheckout {
  id: string;
  customer_name: string;
  customer_phone: string;
  items: Array<{ id: string; size: string; quantity: number; name?: string; price?: number }>;
  subtotal: number;
  recovery_status: 'abandoned' | 'recovered' | 'contacted';
  created_at: string;
  updated_at: string;
}

export interface ShippingZoneSettings {
  free_shipping_threshold: number;
  standard_rate: number;
  express_local_rate: number;
  cod_enabled: boolean;
  cod_fee: number;
}

export interface OsWarehouse {
  id: string;
  name: string;
  code: string;
  address: string;
  is_primary: boolean;
  active: boolean;
  created_at: string;
}

export interface OsStockTransfer {
  id: string;
  transfer_no: string;
  from_warehouse_id: string;
  to_warehouse_id: string;
  items: Array<{ product_id: string; name: string; size: string; qty: number }>;
  status: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export interface OsPurchaseOrder {
  id: string;
  po_no: string;
  supplier_id: string | null;
  supplier_name: string;
  supplier_gstin: string;
  items: OsPurchaseItem[];
  subtotal: number;
  gst_total: number;
  grand_total: number;
  status: 'draft' | 'ordered' | 'received' | 'billed' | 'cancelled';
  grn_no: string;
  received_at: string;
  notes: string;
  created_by: string;
  created_at: string;
}

export interface OsAccount {
  id: string;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  balance: number;
  is_system: boolean;
  updated_at: string;
}

export interface OsJournalLine {
  account_id: string;
  account_name: string;
  debit: number;
  credit: number;
}

export interface OsJournalEntry {
  id: string;
  entry_no: string;
  entry_date: string;
  ref_type: string;
  ref_id: string;
  narration: string;
  lines: OsJournalLine[];
  total_debit: number;
  total_credit: number;
  created_by: string;
  created_at: string;
}

export interface OsEmployee {
  id: string;
  emp_code: string;
  name: string;
  phone: string;
  email: string;
  department: string;
  designation: string;
  branch: string;
  base_salary: number;
  upi_or_bank: string;
  status: 'active' | 'inactive';
  joined_at: string;
  created_at: string;
}

export interface OsAttendance {
  id: string;
  employee_id: string;
  employee_name: string;
  att_date: string;
  status: 'present' | 'half_day' | 'absent' | 'leave';
  check_in: string;
  check_out: string;
  notes: string;
}

export interface OsLeave {
  id: string;
  employee_id: string;
  employee_name: string;
  from_date: string;
  to_date: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  approved_by: string;
  created_at: string;
}

export interface OsPayroll {
  id: string;
  month_key: string;
  employee_id: string;
  employee_name: string;
  days_worked: number;
  base_salary: number;
  deductions: number;
  bonus: number;
  net_pay: number;
  status: 'draft' | 'paid';
  paid_at: string;
  created_at: string;
}

export interface OsPosShift {
  id: string;
  shift_no: string;
  cashier_email: string;
  warehouse_id: string;
  opening_cash: number;
  cash_sales: number;
  upi_sales: number;
  card_sales: number;
  expected_cash: number;
  counted_cash: number;
  variance: number;
  status: 'open' | 'closed';
  opened_at: string;
  closed_at: string;
}

export interface OsMigrationBatch {
  id: string;
  batch_no: string;
  source_system: 'mybillbook' | 'vyapar' | 'excel' | 'csv';
  import_type: string;
  file_name: string;
  total_rows: number;
  imported_rows: number;
  skipped_rows: number;
  failed_rows: number;
  reconciliation: Record<string, unknown>;
  status: string;
  approved_by: string;
  created_at: string;
}
