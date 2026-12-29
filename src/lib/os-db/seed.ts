import catalog from '../../../data/catalog.json';
import { hashPassword } from './auth';
import type { BusinessProfileSettings, StorefrontCmsSettings } from './types';

interface SeedDb {
  queryAll: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
  execute: (sql: string, params?: unknown[]) => Promise<void>;
}

const HSN_BY_CAT: Record<string, { hsn: string; gst: number; gsm: string; fabric: string; fit: string }> = {
  tees: { hsn: '6109', gst: 5, gsm: '280 GSM', fabric: '100% Combed Loopback Cotton', fit: 'Boxy Drop-Shoulder' },
  hoodies: { hsn: '6110', gst: 12, gsm: '440 GSM', fabric: 'Heavyweight Brushed Fleece', fit: 'Oversized Architectural' },
  pants: { hsn: '6203', gst: 12, gsm: '340 GSM', fabric: 'Cotton Twill', fit: 'Relaxed Wide-Leg' },
  denim: { hsn: '6203', gst: 12, gsm: '14 oz', fabric: 'Raw Selvedge Denim', fit: 'Baggy Tapered' },
  jackets: { hsn: '6201', gst: 12, gsm: '420 GSM', fabric: 'Heavy Canvas & Cotton Lining', fit: 'Structured Cropped' },
  vests: { hsn: '6109', gst: 5, gsm: '260 GSM', fabric: 'Ribbed Combed Cotton', fit: 'Tailored Street Fit' },
  shoes: { hsn: '6404', gst: 12, gsm: 'Dual-Density EVA', fabric: 'Nubuck Leather & Mesh', fit: 'True to UK Size' },
  bundles: { hsn: '6109', gst: 5, gsm: '320 GSM', fabric: 'Curated Combo Pack', fit: 'Oversized Streetwear' },
};

export const DEFAULT_BUSINESS_PROFILE: BusinessProfileSettings = {
  legal_name: 'Kapda Mafia Retail Pvt. Ltd.',
  trade_name: 'KAPDA MAFIA × SHOES MAFIA',
  gstin: '06AABCK1234F1Z5',
  pan: 'AABCK1234F',
  financial_year: '2026-27',
  currency: 'INR',
  brand_separation_mode: 'shared_entity_brand_split',
  shoes_mafia_legal_name: '',
  shoes_mafia_gstin: '',
  phone: '+91 98110 00000',
  whatsapp: '+91 98110 00000',
  email: 'support@kapdamafia.in',
  address: 'NIT-5, Faridabad, Haryana 121001',
  state_name: 'Haryana',
  state_code: '06',
  upi_id: 'kapdamafia@upi',
  invoice_prefix: 'KM/26-27/',
  next_invoice_seq: 101,
  terms_and_conditions:
    '1. Goods once sold can be exchanged within 7 days with original tags.\n2. All disputes subject to Faridabad jurisdiction.\n3. This is a computer generated GST Tax Invoice.',
};

export const DEFAULT_STOREFRONT_CMS: StorefrontCmsSettings = {
  clothing_ticker: "INDIAN STREETWEAR • MEN'S CLOTHING • NIT-5 FARIDABAD •",
  shoes_ticker: "SHOES MAFIA • MEN'S FOOTWEAR • LIMITED DROPS •",
  clothing_eyebrow: 'KAPDA MAFIA',
  clothing_headline: 'Streetwear edit.',
  clothing_cta: 'Shop menswear',
  shoes_eyebrow: 'SHOES MAFIA',
  shoes_headline: 'The on-foot edit.',
  shoes_cta: 'Shop footwear',
  store_address: 'NIT-5, Faridabad, Haryana 121001',
  store_hours: 'Mon–Sun · 11:00 AM – 9:30 PM',
  support_email: 'support@kapdamafia.in',
  support_whatsapp: '+91 98110 00000',
  shipping_note: 'Dispatched within 24–48 hrs across India. Free shipping above ₹1,999.',
  return_policy_note: '7-day size exchange on unworn pieces with original tags intact.',
};

export async function seedDatabase(db: SeedDb): Promise<void> {
  const now = new Date().toISOString();

  // 0. Seed Roles & Core Accounts if empty
  const existingRoles = await db.queryAll<{ id: string }>('SELECT id FROM os_roles LIMIT 1');
  if (existingRoles.length === 0) {
    await db.execute(
      `INSERT INTO os_roles (id, name, description, permissions_json, is_system, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      ['role_owner', 'Store Owner', 'Full access', JSON.stringify(['dashboard.view','orders.view','orders.edit','orders.refund','pos.access','products.view','products.edit','products.delete','inventory.adjust','customers.view','customers.edit','discounts.manage','analytics.view','reports.export','online_store.edit','channels.manage','assistant.use','staff.manage','settings.manage','hr.manage','accounting.manage','migration.manage']), 1, now]
    );
    await db.execute(
      `INSERT INTO os_roles (id, name, description, permissions_json, is_system, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      ['role_cashier', 'POS Cashier', 'Counter billing', JSON.stringify(['dashboard.view','pos.access','orders.view','products.view','customers.view','customers.edit']), 1, now]
    );
  }
  const existingAcc = await db.queryAll<{ id: string }>('SELECT id FROM os_accounts LIMIT 1');
  if (existingAcc.length === 0) {
    await db.execute(`INSERT INTO os_accounts (id, code, name, type, balance, is_system, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, ['acc_cash', '1001', 'Cash in Hand', 'asset', 0, 1, now]);
    await db.execute(`INSERT INTO os_accounts (id, code, name, type, balance, is_system, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, ['acc_cap', '3001', 'Owner Capital', 'equity', 0, 1, now]);
  }

  // 1. Seed Users
  const existingUsers = await db.queryAll<{ id: string }>('SELECT id FROM os_users LIMIT 1');
  if (existingUsers.length === 0) {
    const ownerPass = process.env.ADMIN_PASSWORD || 'admin123';
    await db.execute(
      `INSERT INTO os_users (id, name, email, password_hash, role, role_id, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['usr_owner', 'Kavish (Owner)', 'owner@kapdamafia.in', hashPassword(ownerPass), 'owner', 'role_owner', 1, now]
    );
    await db.execute(
      `INSERT INTO os_users (id, name, email, password_hash, role, role_id, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['usr_cashier', 'NIT-5 Counter Cashier', 'cashier@kapdamafia.in', hashPassword('pos123'), 'cashier', 'role_cashier', 1, now]
    );
  }

  // 2. Seed Settings
  const existingSettings = await db.queryAll<{ key: string }>('SELECT key FROM os_settings LIMIT 1');
  if (existingSettings.length === 0) {
    await db.execute(`INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)`, [
      'business_profile',
      JSON.stringify(DEFAULT_BUSINESS_PROFILE),
      now,
    ]);
    await db.execute(`INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)`, [
      'storefront_cms',
      JSON.stringify(DEFAULT_STOREFRONT_CMS),
      now,
    ]);
  }

  // 3. Seed Parties (Walk-in + sample B2B/Supplier)
  const existingParties = await db.queryAll<{ id: string }>('SELECT id FROM os_parties LIMIT 1');
  if (existingParties.length === 0) {
    await db.execute(
      `INSERT INTO os_parties (id, name, phone, email, gstin, type, billing_address, state_code, opening_balance, balance, credit_limit, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['party_walkin', 'Walk-in Retail Customer', '', '', '', 'customer', 'NIT-5 Flagship Counter', '06', 0, 0, 0, 'Default POS counter customer', now, now]
    );
    await db.execute(
      `INSERT INTO os_parties (id, name, phone, email, gstin, type, billing_address, state_code, opening_balance, balance, credit_limit, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['party_mill_01', 'Ludhiana Heavy Knit Mills', '+91 98150 11223', 'orders@ludhianaknits.in', '03AABCL8821K1Z2', 'supplier', 'Industrial Area A, Ludhiana, Punjab', '03', 0, 0, 500000, 'Primary 280-440 GSM fabric & blank supplier', now, now]
    );
  }

  // 4. Seed Products from data/catalog.json
  const existingProducts = await db.queryAll<{ id: string }>('SELECT id FROM os_products LIMIT 1');
  if (existingProducts.length === 0) {
    for (let i = 0; i < catalog.length; i++) {
      const item = catalog[i] as {
        id: string;
        name: string;
        category: string;
        price: number;
        mrp: number;
        color: string;
        world: string;
        stock: Record<string, number>;
      };
      const meta = HSN_BY_CAT[item.category] || HSN_BY_CAT.tees;
      const sku = `KM-${item.category.slice(0, 3).toUpperCase()}-${String(i + 101)}`;
      const barcode = `890${String(100000 + i)}`;
      const costPrice = Math.round(item.price * 0.48);

      await db.execute(
        `INSERT INTO os_products (
          id, sku, barcode, name, world, category, description,
          price, mrp, cost_price, hsn_code, gst_rate, color,
          gsm, fabric, fit, care, shipping,
          image_url, fit_image_url, gallery_json, stock_json,
          low_stock_threshold, status, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          sku,
          barcode,
          item.name,
          item.world || 'clothing',
          item.category,
          `${item.name} crafted in ${meta.gsm} ${meta.fabric}. Designed for the NIT-5 Faridabad flagship line.`,
          item.price,
          item.mrp,
          costPrice,
          meta.hsn,
          meta.gst,
          item.color || '#1c1c1c',
          meta.gsm,
          meta.fabric,
          meta.fit,
          'Cold machine wash inside out. Do not tumble dry. Dry flat in shade.',
          'Dispatched within 24–48 hrs from NIT-5 Faridabad.',
          `/media/study/${item.id}-front.webp`,
          `/media/study/${item.id}-fit.webp`,
          JSON.stringify([
            `/media/study/${item.id}-front.webp`,
            `/media/study/${item.id}-back.webp`,
            `/media/study/${item.id}-detail.webp`,
          ]),
          JSON.stringify(item.stock || {}),
          3,
          'published',
          i < 8 ? 1 : 0,
          now,
          now,
        ]
      );
    }
  }
}
