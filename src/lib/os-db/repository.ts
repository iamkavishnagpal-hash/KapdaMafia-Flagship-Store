import crypto from 'crypto';
import { dbAll, dbExec, dbOne } from './client';
import { deductBundleComponentsIfAny } from './erp-repository';
import { computeGstBill, type BillLineInput } from './gst';
import { DEFAULT_BUSINESS_PROFILE, DEFAULT_STOREFRONT_CMS } from './seed';
import type {
  BusinessProfileSettings,
  DocType,
  FulfillmentStatus,
  InvoiceItem,
  OsAbandonedCheckout,
  OsChannel,
  OsCollection,
  OsDiscount,
  OsExpense,
  OsGiftCard,
  OsInvoice,
  OsParty,
  OsPayment,
  OsProduct,
  OsPurchase,
  OsPurchaseItem,
  OsRole,
  OsUser,
  OsWhatsAppMessage,
  OrderSource,
  ShippingZoneSettings,
  PartyType,
  PaymentMode,
  PaymentStatus,
  ProductStatus,
  ShippingAddress,
  StorefrontCmsSettings,
  WorldType,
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

function mapProduct(row: Record<string, unknown>): OsProduct {
  return {
    id: String(row.id),
    sku: String(row.sku || ''),
    barcode: String(row.barcode || ''),
    name: String(row.name || ''),
    world: (row.world === 'shoes' ? 'shoes' : 'clothing') as WorldType,
    category: String(row.category || 'tees'),
    description: String(row.description || ''),
    price: Number(row.price || 0),
    mrp: Number(row.mrp || 0),
    cost_price: Number(row.cost_price || 0),
    hsn_code: String(row.hsn_code || '6109'),
    gst_rate: Number(row.gst_rate ?? 5),
    color: String(row.color || '#1c1c1c'),
    gsm: String(row.gsm || ''),
    fabric: String(row.fabric || ''),
    fit: String(row.fit || ''),
    care: String(row.care || ''),
    shipping: String(row.shipping || ''),
    image_url: String(row.image_url || ''),
    fit_image_url: String(row.fit_image_url || ''),
    gallery: parseJson<string[]>(row.gallery_json, []),
    stock: parseJson<Record<string, number>>(row.stock_json, {}),
    low_stock_threshold: Number(row.low_stock_threshold ?? 3),
    status: (['published', 'draft', 'archived'].includes(String(row.status))
      ? row.status
      : 'published') as ProductStatus,
    featured: Boolean(Number(row.featured)),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

function mapInvoice(row: Record<string, unknown>): OsInvoice {
  const validSources: OrderSource[] = ['pos', 'online', 'amazon', 'flipkart', 'meesho', 'whatsapp'];
  const src = validSources.includes(row.source as OrderSource) ? (row.source as OrderSource) : 'pos';
  return {
    id: String(row.id),
    invoice_no: String(row.invoice_no),
    source: src,
    doc_type: (row.doc_type || 'tax_invoice') as DocType,
    party_id: row.party_id ? String(row.party_id) : null,
    customer_name: String(row.customer_name || ''),
    customer_phone: String(row.customer_phone || ''),
    customer_gstin: String(row.customer_gstin || ''),
    place_of_supply: String(row.place_of_supply || ''),
    is_interstate: Boolean(Number(row.is_interstate)),
    shipping_address: parseJson<ShippingAddress>(row.shipping_address_json, {}),
    items: parseJson<InvoiceItem[]>(row.items_json, []),
    subtotal: Number(row.subtotal || 0),
    discount_total: Number(row.discount_total || 0),
    taxable_amount: Number(row.taxable_amount || 0),
    cgst_total: Number(row.cgst_total || 0),
    sgst_total: Number(row.sgst_total || 0),
    igst_total: Number(row.igst_total || 0),
    round_off: Number(row.round_off || 0),
    grand_total: Number(row.grand_total || 0),
    paid_amount: Number(row.paid_amount || 0),
    balance_due: Number(row.balance_due || 0),
    payment_mode: (row.payment_mode || 'cash') as PaymentMode,
    payment_status: (row.payment_status || 'paid') as PaymentStatus,
    fulfillment_status: (row.fulfillment_status || 'delivered') as FulfillmentStatus,
    courier_name: String(row.courier_name || ''),
    tracking_no: String(row.tracking_no || ''),
    notes: String(row.notes || ''),
    created_by: String(row.created_by || 'owner'),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

// ─── SETTINGS ───────────────────────────────────────────────────────────────

export async function getBusinessProfile(): Promise<BusinessProfileSettings> {
  const row = await dbOne<{ value_json: string }>('SELECT value_json FROM os_settings WHERE key = ?', [
    'business_profile',
  ]);
  return { ...DEFAULT_BUSINESS_PROFILE, ...parseJson<Partial<BusinessProfileSettings>>(row?.value_json, {}) };
}

export async function saveBusinessProfile(patch: Partial<BusinessProfileSettings>): Promise<BusinessProfileSettings> {
  const current = await getBusinessProfile();
  const next = { ...current, ...patch };
  const now = new Date().toISOString();
  await dbExec(
    `INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    ['business_profile', JSON.stringify(next), now]
  );
  return next;
}

export async function getStorefrontCms(): Promise<StorefrontCmsSettings> {
  const row = await dbOne<{ value_json: string }>('SELECT value_json FROM os_settings WHERE key = ?', [
    'storefront_cms',
  ]);
  return { ...DEFAULT_STOREFRONT_CMS, ...parseJson<Partial<StorefrontCmsSettings>>(row?.value_json, {}) };
}

export async function saveStorefrontCms(patch: Partial<StorefrontCmsSettings>): Promise<StorefrontCmsSettings> {
  const current = await getStorefrontCms();
  const next = { ...current, ...patch };
  const now = new Date().toISOString();
  await dbExec(
    `INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    ['storefront_cms', JSON.stringify(next), now]
  );
  return next;
}

// ─── PRODUCTS ───────────────────────────────────────────────────────────────

export async function listProducts(opts: { publishedOnly?: boolean; world?: WorldType } = {}): Promise<OsProduct[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.publishedOnly) {
    where.push('status = ?');
    params.push('published');
  }
  if (opts.world) {
    where.push('world = ?');
    params.push(opts.world);
  }
  const sql = `SELECT * FROM os_products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY featured DESC, created_at ASC`;
  const rows = await dbAll<Record<string, unknown>>(sql, params);
  return rows.map(mapProduct);
}

export async function getProductById(id: string): Promise<OsProduct | null> {
  const row = await dbOne<Record<string, unknown>>('SELECT * FROM os_products WHERE id = ?', [id]);
  return row ? mapProduct(row) : null;
}

export async function upsertProduct(input: Partial<OsProduct> & { name: string }): Promise<OsProduct> {
  const now = new Date().toISOString();
  const slugBase = (input.id || input.name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const id = slugBase || uid('prod');
  const existing = await getProductById(id);

  const merged: OsProduct = {
    id,
    sku: input.sku ?? existing?.sku ?? `KM-${id.slice(0, 4).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    barcode: input.barcode ?? existing?.barcode ?? `890${Math.floor(100000 + Math.random() * 899999)}`,
    name: input.name,
    world: input.world ?? existing?.world ?? 'clothing',
    category: input.category ?? existing?.category ?? 'tees',
    description: input.description ?? existing?.description ?? '',
    price: Number(input.price ?? existing?.price ?? 0),
    mrp: Number(input.mrp ?? existing?.mrp ?? input.price ?? 0),
    cost_price: Number(input.cost_price ?? existing?.cost_price ?? 0),
    hsn_code: input.hsn_code ?? existing?.hsn_code ?? '6109',
    gst_rate: Number(input.gst_rate ?? existing?.gst_rate ?? 5),
    color: input.color ?? existing?.color ?? '#1c1c1c',
    gsm: input.gsm ?? existing?.gsm ?? '',
    fabric: input.fabric ?? existing?.fabric ?? '',
    fit: input.fit ?? existing?.fit ?? '',
    care: input.care ?? existing?.care ?? '',
    shipping: input.shipping ?? existing?.shipping ?? '',
    image_url: input.image_url ?? existing?.image_url ?? '',
    fit_image_url: input.fit_image_url ?? existing?.fit_image_url ?? '',
    gallery: input.gallery ?? existing?.gallery ?? [],
    stock: input.stock ?? existing?.stock ?? { S: 5, M: 5, L: 5, XL: 5 },
    low_stock_threshold: Number(input.low_stock_threshold ?? existing?.low_stock_threshold ?? 3),
    status: input.status ?? existing?.status ?? 'published',
    featured: input.featured ?? existing?.featured ?? false,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  await dbExec(
    `INSERT INTO os_products (
      id, sku, barcode, name, world, category, description,
      price, mrp, cost_price, hsn_code, gst_rate, color,
      gsm, fabric, fit, care, shipping,
      image_url, fit_image_url, gallery_json, stock_json,
      low_stock_threshold, status, featured, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sku = excluded.sku, barcode = excluded.barcode, name = excluded.name,
      world = excluded.world, category = excluded.category, description = excluded.description,
      price = excluded.price, mrp = excluded.mrp, cost_price = excluded.cost_price,
      hsn_code = excluded.hsn_code, gst_rate = excluded.gst_rate, color = excluded.color,
      gsm = excluded.gsm, fabric = excluded.fabric, fit = excluded.fit,
      care = excluded.care, shipping = excluded.shipping,
      image_url = excluded.image_url, fit_image_url = excluded.fit_image_url,
      gallery_json = excluded.gallery_json, stock_json = excluded.stock_json,
      low_stock_threshold = excluded.low_stock_threshold, status = excluded.status,
      featured = excluded.featured, updated_at = excluded.updated_at`,
    [
      merged.id,
      merged.sku,
      merged.barcode,
      merged.name,
      merged.world,
      merged.category,
      merged.description,
      merged.price,
      merged.mrp,
      merged.cost_price,
      merged.hsn_code,
      merged.gst_rate,
      merged.color,
      merged.gsm,
      merged.fabric,
      merged.fit,
      merged.care,
      merged.shipping,
      merged.image_url,
      merged.fit_image_url,
      JSON.stringify(merged.gallery),
      JSON.stringify(merged.stock),
      merged.low_stock_threshold,
      merged.status,
      merged.featured ? 1 : 0,
      merged.created_at,
      merged.updated_at,
    ]
  );
  return merged;
}

export async function deleteProduct(id: string): Promise<void> {
  await dbExec('DELETE FROM os_products WHERE id = ?', [id]);
}

export async function adjustProductStock(
  productId: string,
  size: string,
  delta: number,
  reason: string,
  refId = '',
  actor = 'system'
): Promise<void> {
  const prod = await getProductById(productId);
  if (!prod) return;
  const stock = { ...prod.stock };
  const prev = Number(stock[size] ?? 0);
  stock[size] = Math.max(0, prev + delta);
  const now = new Date().toISOString();

  await dbExec('UPDATE os_products SET stock_json = ?, updated_at = ? WHERE id = ?', [
    JSON.stringify(stock),
    now,
    productId,
  ]);
  await dbExec(
    `INSERT INTO os_stock_ledger (id, product_id, size, delta, reason, ref_id, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [uid('stk'), productId, size, delta, reason, refId, actor, now]
  );
}

// ─── PARTIES (CUSTOMERS & SUPPLIERS) ────────────────────────────────────────

export async function listParties(type?: PartyType): Promise<OsParty[]> {
  const sql = type
    ? 'SELECT * FROM os_parties WHERE type = ? OR type = ? ORDER BY name ASC'
    : 'SELECT * FROM os_parties ORDER BY name ASC';
  const rows = await dbAll<Record<string, unknown>>(sql, type ? [type, 'both'] : []);
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    gstin: String(r.gstin || ''),
    type: (r.type || 'customer') as PartyType,
    billing_address: String(r.billing_address || ''),
    state_code: String(r.state_code || '06'),
    opening_balance: Number(r.opening_balance || 0),
    balance: Number(r.balance || 0),
    credit_limit: Number(r.credit_limit || 0),
    notes: String(r.notes || ''),
    created_at: String(r.created_at || ''),
    updated_at: String(r.updated_at || ''),
  }));
}

export async function findDuplicateParties(input: {
  phone?: string;
  gstin?: string;
  email?: string;
  excludeId?: string;
}): Promise<OsParty[]> {
  const all = await listParties();
  const cleanPhone = (input.phone || '').replace(/\D/g, '').slice(-10);
  const cleanGst = (input.gstin || '').trim().toUpperCase();
  const cleanEmail = (input.email || '').trim().toLowerCase();

  return all.filter((p) => {
    if (input.excludeId && p.id === input.excludeId) return false;
    const pPhone = p.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone && cleanPhone.length >= 10 && pPhone === cleanPhone) return true;
    if (cleanGst && cleanGst.length === 15 && p.gstin.toUpperCase() === cleanGst) return true;
    if (cleanEmail && p.email.toLowerCase() === cleanEmail) return true;
    return false;
  });
}

export async function upsertParty(input: Partial<OsParty> & { name: string }): Promise<OsParty> {
  const now = new Date().toISOString();
  const id = input.id || uid('party');
  const existing = await dbOne<Record<string, unknown>>('SELECT * FROM os_parties WHERE id = ?', [id]);
  const opening = Number(input.opening_balance ?? existing?.opening_balance ?? 0);
  const balance = existing ? Number(existing.balance) : opening;

  const party: OsParty = {
    id,
    name: input.name,
    phone: input.phone ?? String(existing?.phone || ''),
    email: input.email ?? String(existing?.email || ''),
    gstin: (input.gstin ?? String(existing?.gstin || '')).toUpperCase(),
    type: (input.type ?? existing?.type ?? 'customer') as PartyType,
    billing_address: input.billing_address ?? String(existing?.billing_address || ''),
    state_code: input.state_code ?? String(existing?.state_code || '06'),
    opening_balance: opening,
    balance,
    credit_limit: Number(input.credit_limit ?? existing?.credit_limit ?? 0),
    notes: input.notes ?? String(existing?.notes || ''),
    created_at: String(existing?.created_at || now),
    updated_at: now,
  };

  await dbExec(
    `INSERT INTO os_parties (id, name, phone, email, gstin, type, billing_address, state_code, opening_balance, balance, credit_limit, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, phone = excluded.phone, email = excluded.email, gstin = excluded.gstin,
       type = excluded.type, billing_address = excluded.billing_address, state_code = excluded.state_code,
       credit_limit = excluded.credit_limit, notes = excluded.notes, updated_at = excluded.updated_at`,
    [
      party.id,
      party.name,
      party.phone,
      party.email,
      party.gstin,
      party.type,
      party.billing_address,
      party.state_code,
      party.opening_balance,
      party.balance,
      party.credit_limit,
      party.notes,
      party.created_at,
      party.updated_at,
    ]
  );
  return party;
}

// ─── INVOICES & ONLINE ORDERS ───────────────────────────────────────────────

export async function listInvoices(filters: { source?: OrderSource; limit?: number } = {}): Promise<OsInvoice[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters.source) {
    where.push('source = ?');
    params.push(filters.source);
  }
  const limit = filters.limit ? `LIMIT ${Math.min(500, Math.max(1, filters.limit))}` : 'LIMIT 200';
  const rows = await dbAll<Record<string, unknown>>(
    `SELECT * FROM os_invoices ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC ${limit}`,
    params
  );
  return rows.map(mapInvoice);
}

export async function getInvoiceByIdOrNo(idOrNo: string): Promise<OsInvoice | null> {
  const row = await dbOne<Record<string, unknown>>(
    'SELECT * FROM os_invoices WHERE id = ? OR invoice_no = ? LIMIT 1',
    [idOrNo, idOrNo]
  );
  return row ? mapInvoice(row) : null;
}

export interface CreateInvoiceInput {
  source: OrderSource;
  doc_type?: DocType;
  party_id?: string | null;
  customer_name: string;
  customer_phone?: string;
  customer_gstin?: string;
  place_of_supply?: string;
  is_interstate?: boolean;
  shipping_address?: ShippingAddress;
  lines: BillLineInput[];
  extra_discount?: number;
  paid_amount?: number;
  payment_mode?: PaymentMode;
  notes?: string;
  created_by?: string;
}

export async function createInvoiceOrOrder(input: CreateInvoiceInput): Promise<OsInvoice> {
  const now = new Date().toISOString();
  const profile = await getBusinessProfile();
  const docType: DocType = input.doc_type || 'tax_invoice';

  const seq = profile.next_invoice_seq || 101;
  const prefixMap: Record<DocType, string> = {
    tax_invoice: profile.invoice_prefix || 'KM/26-27/',
    estimate: 'EST-',
    proforma: 'PI-',
    credit_note: 'CN-',
    delivery_challan: 'DC-',
    bill_of_supply: 'BOS-',
  };
  const prefix = prefixMap[docType] || profile.invoice_prefix || 'KM/26-27/';
  const invoiceNo = `${prefix}${String(seq).padStart(4, '0')}`;
  await saveBusinessProfile({ next_invoice_seq: seq + 1 });

  const effectiveLines =
    docType === 'bill_of_supply'
      ? input.lines.map((l) => ({ ...l, gst_rate: 0 }))
      : input.lines;

  const bill = computeGstBill(effectiveLines, {
    isInterstate: input.is_interstate,
    extraDiscount: input.extra_discount,
    taxInclusive: true,
  });

  const nonFinancialDoc = ['estimate', 'proforma', 'delivery_challan'].includes(docType);
  const paymentMode: PaymentMode = input.payment_mode || (input.source === 'online' ? 'cod' : 'cash');
  let paidAmount = nonFinancialDoc
    ? 0
    : input.paid_amount ?? (paymentMode === 'credit' || paymentMode === 'cod' ? 0 : bill.grand_total);
  paidAmount = Math.min(bill.grand_total, Math.max(0, Number(paidAmount)));
  const balanceDue = Math.max(0, Math.round((bill.grand_total - paidAmount) * 100) / 100);

  const paymentStatus: PaymentStatus =
    nonFinancialDoc
      ? 'unpaid'
      : balanceDue <= 0
      ? 'paid'
      : paidAmount > 0
      ? 'partial'
      : 'unpaid';

  const fulfillmentStatus: FulfillmentStatus = input.source === 'pos' ? 'delivered' : 'pending';
  const id = uid(input.source === 'online' ? 'ord' : 'inv');

  await dbExec(
    `INSERT INTO os_invoices (
      id, invoice_no, source, doc_type, party_id, customer_name, customer_phone, customer_gstin,
      place_of_supply, is_interstate, shipping_address_json, items_json,
      subtotal, discount_total, taxable_amount, cgst_total, sgst_total, igst_total, round_off, grand_total,
      paid_amount, balance_due, payment_mode, payment_status, fulfillment_status,
      courier_name, tracking_no, notes, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      invoiceNo,
      input.source,
      docType,
      input.party_id || null,
      input.customer_name || 'Walk-in Customer',
      input.customer_phone || '',
      (input.customer_gstin || '').toUpperCase(),
      input.place_of_supply || `${profile.state_code}-${profile.state_name}`,
      input.is_interstate ? 1 : 0,
      JSON.stringify(input.shipping_address || {}),
      JSON.stringify(bill.items),
      bill.subtotal,
      bill.discount_total,
      bill.taxable_amount,
      bill.cgst_total,
      bill.sgst_total,
      bill.igst_total,
      bill.round_off,
      bill.grand_total,
      paidAmount,
      balanceDue,
      paymentMode,
      paymentStatus,
      fulfillmentStatus,
      '',
      '',
      input.notes || '',
      input.created_by || (input.source === 'online' ? 'storefront' : 'owner'),
      now,
      now,
    ]
  );

  // Deduct stock (or restore for credit_note) & log ledger if financial doc
  if (!nonFinancialDoc) {
    const stockSign = docType === 'credit_note' ? 1 : -1;
    for (const item of bill.items) {
      await adjustProductStock(
        item.product_id,
        item.size,
        stockSign * item.qty,
        docType === 'credit_note' ? 'sales_return' : input.source === 'online' ? 'online_order' : 'pos_sale',
        invoiceNo,
        input.created_by || 'system'
      );
      await deductBundleComponentsIfAny(item.product_id, item.qty, stockSign, invoiceNo, input.created_by || 'system');
    }

    // Update party receivable balance if credit/partial
    if (input.party_id && balanceDue > 0) {
      await dbExec('UPDATE os_parties SET balance = balance + ?, updated_at = ? WHERE id = ?', [
        balanceDue,
        now,
        input.party_id,
      ]);
    }

    // Record payment-in if paid > 0
    if (paidAmount > 0) {
      await dbExec(
        `INSERT INTO os_payments (id, party_id, party_name, invoice_id, purchase_id, direction, amount, mode, reference, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uid('pay'),
          input.party_id || null,
          input.customer_name || 'Walk-in Customer',
          id,
          null,
          'in',
          paidAmount,
          paymentMode,
          invoiceNo,
          `${input.source.toUpperCase()} invoice settlement`,
          now,
        ]
      );
    }
  }

  return (await getInvoiceByIdOrNo(id))!;
}

export async function updateInvoiceOrOrder(
  id: string,
  patch: {
    fulfillment_status?: FulfillmentStatus;
    payment_status?: PaymentStatus;
    courier_name?: string;
    tracking_no?: string;
    notes?: string;
  }
): Promise<OsInvoice | null> {
  const existing = await getInvoiceByIdOrNo(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  await dbExec(
    `UPDATE os_invoices SET
      fulfillment_status = ?, payment_status = ?, courier_name = ?, tracking_no = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      patch.fulfillment_status ?? existing.fulfillment_status,
      patch.payment_status ?? existing.payment_status,
      patch.courier_name ?? existing.courier_name,
      patch.tracking_no ?? existing.tracking_no,
      patch.notes ?? existing.notes,
      now,
      existing.id,
    ]
  );
  return getInvoiceByIdOrNo(existing.id);
}

// ─── PAYMENTS (KHATA IN / OUT) ──────────────────────────────────────────────

export async function recordPayment(input: {
  party_id?: string | null;
  party_name: string;
  invoice_id?: string | null;
  direction: 'in' | 'out';
  amount: number;
  mode: PaymentMode;
  reference?: string;
  notes?: string;
}): Promise<OsPayment> {
  const now = new Date().toISOString();
  const id = uid('pay');
  const amount = Math.max(0, Number(input.amount));

  await dbExec(
    `INSERT INTO os_payments (id, party_id, party_name, invoice_id, purchase_id, direction, amount, mode, reference, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.party_id || null,
      input.party_name,
      input.invoice_id || null,
      null,
      input.direction,
      amount,
      input.mode,
      input.reference || '',
      input.notes || '',
      now,
    ]
  );

  if (input.party_id && amount > 0) {
    const delta = input.direction === 'in' ? -amount : amount;
    await dbExec('UPDATE os_parties SET balance = balance + ?, updated_at = ? WHERE id = ?', [
      delta,
      now,
      input.party_id,
    ]);
  }

  if (input.invoice_id && input.direction === 'in' && amount > 0) {
    const inv = await getInvoiceByIdOrNo(input.invoice_id);
    if (inv) {
      const nextPaid = Math.min(inv.grand_total, inv.paid_amount + amount);
      const nextBal = Math.max(0, Math.round((inv.grand_total - nextPaid) * 100) / 100);
      const nextStatus: PaymentStatus = nextBal <= 0 ? 'paid' : 'partial';
      await dbExec(
        'UPDATE os_invoices SET paid_amount = ?, balance_due = ?, payment_status = ?, updated_at = ? WHERE id = ?',
        [nextPaid, nextBal, nextStatus, now, inv.id]
      );
    }
  }

  return {
    id,
    party_id: input.party_id || null,
    party_name: input.party_name,
    invoice_id: input.invoice_id || null,
    purchase_id: null,
    direction: input.direction,
    amount,
    mode: input.mode,
    reference: input.reference || '',
    notes: input.notes || '',
    created_at: now,
  };
}

export async function listPayments(): Promise<OsPayment[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_payments ORDER BY created_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    party_id: r.party_id ? String(r.party_id) : null,
    party_name: String(r.party_name || ''),
    invoice_id: r.invoice_id ? String(r.invoice_id) : null,
    purchase_id: r.purchase_id ? String(r.purchase_id) : null,
    direction: r.direction === 'out' ? 'out' : 'in',
    amount: Number(r.amount || 0),
    mode: (r.mode || 'cash') as PaymentMode,
    reference: String(r.reference || ''),
    notes: String(r.notes || ''),
    created_at: String(r.created_at || ''),
  }));
}

// ─── PURCHASES & EXPENSES ───────────────────────────────────────────────────

export async function listPurchases(): Promise<OsPurchase[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_purchases ORDER BY created_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    bill_no: String(r.bill_no),
    supplier_id: r.supplier_id ? String(r.supplier_id) : null,
    supplier_name: String(r.supplier_name || ''),
    supplier_gstin: String(r.supplier_gstin || ''),
    items: parseJson<OsPurchaseItem[]>(r.items_json, []),
    subtotal: Number(r.subtotal || 0),
    gst_total: Number(r.gst_total || 0),
    grand_total: Number(r.grand_total || 0),
    paid_amount: Number(r.paid_amount || 0),
    payment_status: (r.payment_status || 'paid') as PaymentStatus,
    notes: String(r.notes || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createPurchase(input: {
  bill_no: string;
  supplier_id?: string | null;
  supplier_name: string;
  supplier_gstin?: string;
  items: OsPurchaseItem[];
  paid_amount?: number;
  notes?: string;
}): Promise<OsPurchase> {
  const now = new Date().toISOString();
  const id = uid('pur');
  const subtotal = input.items.reduce((s, x) => s + x.cost_price * x.qty, 0);
  const gstTotal = input.items.reduce((s, x) => s + (x.cost_price * x.qty * (x.gst_rate || 0)) / 100, 0);
  const grandTotal = Math.round(subtotal + gstTotal);
  const paid = Math.min(grandTotal, Math.max(0, Number(input.paid_amount ?? grandTotal)));
  const status: PaymentStatus = paid >= grandTotal ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

  await dbExec(
    `INSERT INTO os_purchases (id, bill_no, supplier_id, supplier_name, supplier_gstin, items_json, subtotal, gst_total, grand_total, paid_amount, payment_status, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.bill_no,
      input.supplier_id || null,
      input.supplier_name,
      (input.supplier_gstin || '').toUpperCase(),
      JSON.stringify(input.items),
      subtotal,
      gstTotal,
      grandTotal,
      paid,
      status,
      input.notes || '',
      now,
    ]
  );

  for (const item of input.items) {
    if (item.product_id && item.size && item.qty > 0) {
      await adjustProductStock(item.product_id, item.size, item.qty, 'purchase_in', input.bill_no, 'owner');
    }
  }

  const due = grandTotal - paid;
  if (input.supplier_id && due > 0) {
    await dbExec('UPDATE os_parties SET balance = balance - ?, updated_at = ? WHERE id = ?', [
      due,
      now,
      input.supplier_id,
    ]);
  }

  return {
    id,
    bill_no: input.bill_no,
    supplier_id: input.supplier_id || null,
    supplier_name: input.supplier_name,
    supplier_gstin: (input.supplier_gstin || '').toUpperCase(),
    items: input.items,
    subtotal,
    gst_total: gstTotal,
    grand_total: grandTotal,
    paid_amount: paid,
    payment_status: status,
    notes: input.notes || '',
    created_at: now,
  };
}

export async function listExpenses(): Promise<OsExpense[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_expenses ORDER BY expense_date DESC, created_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    category: String(r.category || 'General'),
    title: String(r.title || ''),
    amount: Number(r.amount || 0),
    payment_mode: (r.payment_mode || 'cash') as PaymentMode,
    party_name: String(r.party_name || ''),
    notes: String(r.notes || ''),
    expense_date: String(r.expense_date || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createExpense(input: Omit<OsExpense, 'id' | 'created_at'>): Promise<OsExpense> {
  const now = new Date().toISOString();
  const id = uid('exp');
  await dbExec(
    `INSERT INTO os_expenses (id, category, title, amount, payment_mode, party_name, notes, expense_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.category, input.title, Number(input.amount), input.payment_mode, input.party_name || '', input.notes || '', input.expense_date || now.slice(0, 10), now]
  );
  return { ...input, id, created_at: now };
}

// ─── USERS ──────────────────────────────────────────────────────────────────

export async function listUsers(): Promise<OsUser[]> {
  const rows = await dbAll<Record<string, unknown>>(
    'SELECT id, name, email, role, role_id, active, created_at FROM os_users ORDER BY created_at ASC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    role: (r.role || 'cashier') as OsUser['role'],
    role_id: String(r.role_id || (r.role === 'owner' ? 'role_owner' : r.role === 'manager' ? 'role_manager' : 'role_cashier')),
    active: Boolean(Number(r.active)),
    created_at: String(r.created_at),
  }));
}

export async function createStaffUser(input: {
  name: string;
  email: string;
  password_hash: string;
  role: OsUser['role'];
  role_id?: string;
}): Promise<OsUser> {
  const id = uid('usr');
  const now = new Date().toISOString();
  const roleId = input.role_id || (input.role === 'owner' ? 'role_owner' : input.role === 'manager' ? 'role_manager' : 'role_cashier');
  await dbExec(
    `INSERT INTO os_users (id, name, email, password_hash, role, role_id, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.name.trim(), input.email.trim().toLowerCase(), input.password_hash, input.role, roleId, 1, now]
  );
  return {
    id,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    role: input.role,
    role_id: roleId,
    active: true,
    created_at: now,
  };
}

export async function updateStaffUser(
  id: string,
  patch: { role?: OsUser['role']; role_id?: string; active?: boolean; password_hash?: string }
): Promise<void> {
  if (patch.password_hash) {
    await dbExec('UPDATE os_users SET password_hash = ? WHERE id = ?', [patch.password_hash, id]);
  }
  if (patch.role) {
    await dbExec('UPDATE os_users SET role = ? WHERE id = ?', [patch.role, id]);
  }
  if (patch.role_id) {
    await dbExec('UPDATE os_users SET role_id = ? WHERE id = ?', [patch.role_id, id]);
  }
  if (typeof patch.active === 'boolean') {
    await dbExec('UPDATE os_users SET active = ? WHERE id = ?', [patch.active ? 1 : 0, id]);
  }
}

// ─── SHOPIFY-STYLE GRANULAR ROLES ───────────────────────────────────────────

export async function listRoles(): Promise<OsRole[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_roles ORDER BY is_system DESC, created_at ASC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    description: String(r.description || ''),
    permissions: parseJson<string[]>(r.permissions_json, []),
    is_system: Boolean(Number(r.is_system)),
    created_at: String(r.created_at || ''),
  }));
}

export async function upsertRole(input: {
  id?: string;
  name: string;
  description?: string;
  permissions: string[];
}): Promise<OsRole> {
  const now = new Date().toISOString();
  const id = input.id || uid('role');
  const existing = await dbOne<Record<string, unknown>>('SELECT * FROM os_roles WHERE id = ?', [id]);
  const isSystem = existing ? Number(existing.is_system) : 0;

  await dbExec(
    `INSERT INTO os_roles (id, name, description, permissions_json, is_system, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, description = excluded.description, permissions_json = excluded.permissions_json`,
    [id, input.name.trim(), input.description || '', JSON.stringify(input.permissions), isSystem, String(existing?.created_at || now)]
  );
  return {
    id,
    name: input.name.trim(),
    description: input.description || '',
    permissions: input.permissions,
    is_system: Boolean(isSystem),
    created_at: String(existing?.created_at || now),
  };
}

export async function deleteRole(id: string): Promise<void> {
  await dbExec('DELETE FROM os_roles WHERE id = ? AND is_system = 0', [id]);
}

export async function getRolePermissionsByUser(userId: string, fallbackRole: string): Promise<string[]> {
  const userRow = await dbOne<{ role_id: string }>('SELECT role_id FROM os_users WHERE id = ?', [userId]);
  const roleId = userRow?.role_id || (fallbackRole === 'owner' ? 'role_owner' : fallbackRole === 'manager' ? 'role_manager' : 'role_cashier');
  const roleRow = await dbOne<{ permissions_json: string }>('SELECT permissions_json FROM os_roles WHERE id = ?', [roleId]);
  if (roleRow) {
    return parseJson<string[]>(roleRow.permissions_json, []);
  }
  return [];
}

// ─── SHOPIFY COLLECTIONS ────────────────────────────────────────────────────

export async function listCollections(): Promise<OsCollection[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_collections ORDER BY sort_order ASC, title ASC');
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    description: String(r.description || ''),
    world: (r.world === 'shoes' ? 'shoes' : 'clothing') as WorldType,
    image_url: String(r.image_url || ''),
    product_ids: parseJson<string[]>(r.product_ids_json, []),
    published: Boolean(Number(r.published)),
    sort_order: Number(r.sort_order || 0),
    updated_at: String(r.updated_at || ''),
  }));
}

export async function upsertCollection(input: Partial<OsCollection> & { title: string }): Promise<OsCollection> {
  const now = new Date().toISOString();
  const slug = (input.slug || input.title).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = input.id || `col_${slug}`;
  await dbExec(
    `INSERT INTO os_collections (id, slug, title, description, world, image_url, product_ids_json, published, sort_order, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       slug = excluded.slug, title = excluded.title, description = excluded.description, world = excluded.world,
       image_url = excluded.image_url, product_ids_json = excluded.product_ids_json, published = excluded.published,
       sort_order = excluded.sort_order, updated_at = excluded.updated_at`,
    [
      id,
      slug,
      input.title.trim(),
      input.description || '',
      input.world || 'clothing',
      input.image_url || '',
      JSON.stringify(input.product_ids || []),
      input.published === false ? 0 : 1,
      Number(input.sort_order ?? 10),
      now,
    ]
  );
  return (await listCollections()).find((c) => c.id === id)!;
}

export async function deleteCollection(id: string): Promise<void> {
  await dbExec('DELETE FROM os_collections WHERE id = ?', [id]);
}

// ─── SHOPIFY DISCOUNTS & GIFT CARDS ─────────────────────────────────────────

export async function listDiscounts(): Promise<OsDiscount[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_discounts ORDER BY created_at DESC');
  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    title: String(r.title || ''),
    type: (r.type || 'percentage') as OsDiscount['type'],
    value: Number(r.value || 0),
    min_order_amount: Number(r.min_order_amount || 0),
    usage_limit: Number(r.usage_limit || 0),
    used_count: Number(r.used_count || 0),
    active: Boolean(Number(r.active)),
    expires_at: String(r.expires_at || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function upsertDiscount(input: Partial<OsDiscount> & { code: string }): Promise<OsDiscount> {
  const now = new Date().toISOString();
  const code = input.code.trim().toUpperCase().replace(/\s+/g, '');
  const id = input.id || uid('disc');
  await dbExec(
    `INSERT INTO os_discounts (id, code, title, type, value, min_order_amount, usage_limit, used_count, active, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       code = excluded.code, title = excluded.title, type = excluded.type, value = excluded.value,
       min_order_amount = excluded.min_order_amount, usage_limit = excluded.usage_limit,
       active = excluded.active, expires_at = excluded.expires_at`,
    [
      id,
      code,
      input.title || code,
      input.type || 'percentage',
      Number(input.value || 0),
      Number(input.min_order_amount || 0),
      Number(input.usage_limit || 0),
      Number(input.used_count || 0),
      input.active === false ? 0 : 1,
      input.expires_at || '',
      input.created_at || now,
    ]
  );
  return (await listDiscounts()).find((d) => d.id === id)!;
}

export async function validateDiscountCode(code: string, subtotal: number): Promise<{ valid: boolean; discountAmount: number; reason?: string; discount?: OsDiscount }> {
  const clean = code.trim().toUpperCase();
  if (!clean) return { valid: false, discountAmount: 0, reason: 'Enter a promo code.' };
  const rows = await listDiscounts();
  const d = rows.find((x) => x.code === clean);
  if (!d || !d.active) return { valid: false, discountAmount: 0, reason: 'Promo code not found or inactive.' };
  if (d.expires_at && new Date(d.expires_at) < new Date()) return { valid: false, discountAmount: 0, reason: 'Promo code has expired.' };
  if (d.usage_limit > 0 && d.used_count >= d.usage_limit) return { valid: false, discountAmount: 0, reason: 'Promo code usage limit reached.' };
  if (subtotal < d.min_order_amount) return { valid: false, discountAmount: 0, reason: `Minimum order ₹${d.min_order_amount} required.` };
  const amt = d.type === 'percentage' ? Math.round((subtotal * d.value) / 100) : d.type === 'fixed_amount' ? Math.min(subtotal, d.value) : 0;
  return { valid: true, discountAmount: amt, discount: d };
}

export async function listGiftCards(): Promise<OsGiftCard[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_gift_cards ORDER BY created_at DESC');
  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    initial_balance: Number(r.initial_balance || 0),
    remaining_balance: Number(r.remaining_balance || 0),
    customer_name: String(r.customer_name || ''),
    customer_phone: String(r.customer_phone || ''),
    active: Boolean(Number(r.active)),
    expires_at: String(r.expires_at || ''),
    created_at: String(r.created_at || ''),
  }));
}

export async function createGiftCard(input: {
  initial_balance: number;
  customer_name?: string;
  customer_phone?: string;
  expires_at?: string;
}): Promise<OsGiftCard> {
  const id = uid('gc');
  const now = new Date().toISOString();
  const code = `KMGC-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const bal = Math.max(100, Number(input.initial_balance || 500));
  await dbExec(
    `INSERT INTO os_gift_cards (id, code, initial_balance, remaining_balance, customer_name, customer_phone, active, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, code, bal, bal, input.customer_name || '', input.customer_phone || '', 1, input.expires_at || '', now]
  );
  return {
    id,
    code,
    initial_balance: bal,
    remaining_balance: bal,
    customer_name: input.customer_name || '',
    customer_phone: input.customer_phone || '',
    active: true,
    expires_at: input.expires_at || '',
    created_at: now,
  };
}

// ─── ABANDONED CHECKOUTS & SHIPPING ZONES ───────────────────────────────────

export async function listAbandonedCheckouts(): Promise<OsAbandonedCheckout[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_abandoned_checkouts ORDER BY updated_at DESC LIMIT 100');
  return rows.map((r) => ({
    id: String(r.id),
    customer_name: String(r.customer_name || ''),
    customer_phone: String(r.customer_phone || ''),
    items: parseJson<OsAbandonedCheckout['items']>(r.items_json, []),
    subtotal: Number(r.subtotal || 0),
    recovery_status: (r.recovery_status || 'abandoned') as OsAbandonedCheckout['recovery_status'],
    created_at: String(r.created_at || ''),
    updated_at: String(r.updated_at || ''),
  }));
}

export async function upsertAbandonedCheckout(input: {
  customer_name: string;
  customer_phone: string;
  items: OsAbandonedCheckout['items'];
  subtotal: number;
}): Promise<void> {
  const now = new Date().toISOString();
  const id = `ab_${input.customer_phone.replace(/\D/g, '').slice(-10) || uid('x')}`;
  await dbExec(
    `INSERT INTO os_abandoned_checkouts (id, customer_name, customer_phone, items_json, subtotal, recovery_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       customer_name = excluded.customer_name, items_json = excluded.items_json,
       subtotal = excluded.subtotal, recovery_status = 'abandoned', updated_at = excluded.updated_at`,
    [id, input.customer_name, input.customer_phone, JSON.stringify(input.items), Number(input.subtotal || 0), 'abandoned', now, now]
  );
}

export async function getShippingZoneSettings(): Promise<ShippingZoneSettings> {
  const row = await dbOne<{ value_json: string }>('SELECT value_json FROM os_settings WHERE key = ?', ['shipping_zones']);
  return {
    free_shipping_threshold: 1999,
    standard_rate: 99,
    express_local_rate: 49,
    cod_enabled: true,
    cod_fee: 0,
    ...parseJson<Partial<ShippingZoneSettings>>(row?.value_json, {}),
  };
}

export async function saveShippingZoneSettings(patch: Partial<ShippingZoneSettings>): Promise<ShippingZoneSettings> {
  const current = await getShippingZoneSettings();
  const next = { ...current, ...patch };
  await dbExec(
    `INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
    ['shipping_zones', JSON.stringify(next), new Date().toISOString()]
  );
  return next;
}

// ─── OMNICHANNEL & WHATSAPP ─────────────────────────────────────────────────

export async function listChannels(): Promise<OsChannel[]> {
  const rows = await dbAll<Record<string, unknown>>('SELECT * FROM os_channels ORDER BY id ASC');
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: String(r.type) as OsChannel['type'],
    status: (r.status === 'disconnected' ? 'disconnected' : 'connected') as OsChannel['status'],
    seller_id: String(r.seller_id || ''),
    webhook_secret: String(r.webhook_secret || ''),
    last_sync_at: String(r.last_sync_at || ''),
    config: parseJson<Record<string, unknown>>(r.config_json, {}),
    updated_at: String(r.updated_at || ''),
  }));
}

export async function updateChannel(
  id: string,
  patch: { status?: 'connected' | 'disconnected'; seller_id?: string; last_sync_at?: string }
): Promise<OsChannel | null> {
  const now = new Date().toISOString();
  const rows = await listChannels();
  const existing = rows.find((c) => c.id === id || c.type === id);
  if (!existing) return null;
  await dbExec(
    'UPDATE os_channels SET status = ?, seller_id = ?, last_sync_at = ?, updated_at = ? WHERE id = ?',
    [
      patch.status ?? existing.status,
      patch.seller_id ?? existing.seller_id,
      patch.last_sync_at ?? now,
      now,
      existing.id,
    ]
  );
  const updated = await listChannels();
  return updated.find((c) => c.id === existing.id) ?? null;
}

export async function listWhatsAppMessages(limit = 60): Promise<OsWhatsAppMessage[]> {
  const safeLimit = Math.min(200, Math.max(1, limit));
  const rows = await dbAll<Record<string, unknown>>(
    `SELECT * FROM os_whatsapp_messages ORDER BY created_at DESC LIMIT ${safeLimit}`
  );
  return rows.map((r) => ({
    id: String(r.id),
    customer_phone: String(r.customer_phone || ''),
    customer_name: String(r.customer_name || ''),
    direction: (r.direction === 'outbound' ? 'outbound' : 'inbound') as 'inbound' | 'outbound',
    message_text: String(r.message_text || ''),
    intent: String(r.intent || 'general'),
    reply_text: String(r.reply_text || ''),
    status: String(r.status || 'received'),
    created_at: String(r.created_at || ''),
  }));
}

export async function logWhatsAppMessage(input: {
  customer_phone: string;
  customer_name?: string;
  direction: 'inbound' | 'outbound';
  message_text: string;
  intent?: string;
  reply_text?: string;
  status?: string;
}): Promise<OsWhatsAppMessage> {
  const id = uid('wa');
  const now = new Date().toISOString();
  await dbExec(
    `INSERT INTO os_whatsapp_messages (id, customer_phone, customer_name, direction, message_text, intent, reply_text, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.customer_phone,
      input.customer_name || '',
      input.direction,
      input.message_text,
      input.intent || 'general',
      input.reply_text || '',
      input.status || 'received',
      now,
    ]
  );
  return {
    id,
    customer_phone: input.customer_phone,
    customer_name: input.customer_name || '',
    direction: input.direction,
    message_text: input.message_text,
    intent: input.intent || 'general',
    reply_text: input.reply_text || '',
    status: input.status || 'received',
    created_at: now,
  };
}
