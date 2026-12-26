import crypto from 'crypto';
import { ensureBellaSchema } from './db';
import { hashPassword } from './auth';

export const DEFAULT_ACCOUNTS: Array<{
  code: string;
  name: string;
  type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
  systemKey: string;
}> = [
  { code: '1000', name: 'Cash on Hand', type: 'ASSET', systemKey: 'CASH' },
  { code: '1010', name: 'Bank / UPI Clearing', type: 'ASSET', systemKey: 'UPI' },
  { code: '1020', name: 'Card Settlement Clearing', type: 'ASSET', systemKey: 'CARD' },
  { code: '1200', name: 'Inventory Asset', type: 'ASSET', systemKey: 'INVENTORY' },
  { code: '2100', name: 'Output CGST Payable', type: 'LIABILITY', systemKey: 'OUTPUT_CGST' },
  { code: '2110', name: 'Output SGST Payable', type: 'LIABILITY', systemKey: 'OUTPUT_SGST' },
  { code: '2120', name: 'Output IGST Payable', type: 'LIABILITY', systemKey: 'OUTPUT_IGST' },
  { code: '3000', name: 'Opening Balance Equity', type: 'EQUITY', systemKey: 'OPENING_EQUITY' },
  { code: '4000', name: 'Sales Revenue', type: 'REVENUE', systemKey: 'SALES_REVENUE' },
  { code: '5000', name: 'Cost of Goods Sold', type: 'EXPENSE', systemKey: 'COGS' },
  { code: '5100', name: 'Round-Off Expense / Gain', type: 'EXPENSE', systemKey: 'ROUND_OFF' },
];

export async function provisionBusinessAccounts(businessId: string, now: string): Promise<void> {
  const db = await ensureBellaSchema();
  for (const acct of DEFAULT_ACCOUNTS) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO accounts (id, business_id, code, name, account_type, system_key, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      args: [`acct_${businessId}_${acct.systemKey}`, businessId, acct.code, acct.name, acct.type, acct.systemKey, now],
    });
  }
}

export async function ensureDemoSeeded(): Promise<{ seeded: boolean; ownerEmail: string; demoPasswordHint: string }> {
  const db = await ensureBellaSchema();
  const countRes = await db.execute('SELECT COUNT(*) as c FROM users');
  if (Number(countRes.rows[0]?.c ?? 0) > 0) {
    return { seeded: false, ownerEmail: 'owner@kapdamafia.local', demoPasswordHint: 'Already initialized' };
  }

  const now = new Date().toISOString();
  const ownerId = 'usr_demo_owner';
  const cashierId = 'usr_demo_cashier';
  const bizKapdaId = 'biz_kapda_mafia';
  const bizCoffeeId = 'biz_roastlab_coffee';
  const locKapdaId = 'loc_km_nit5';
  const locCoffeeId = 'loc_rl_main';

  // Synthetic local demo password ONLY for isolated local preview workspaces.
  const demoPassword = process.env.BELLA_OS_DEMO_PASSWORD || 'BellaDemo#2026';
  const pwHash = hashPassword(demoPassword);

  await db.execute({
    sql: `INSERT INTO users (id, email, full_name, password_hash, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)`,
    args: [ownerId, 'owner@kapdamafia.local', 'Kavish Nagpal (Demo Owner)', pwHash, now],
  });
  await db.execute({
    sql: `INSERT INTO users (id, email, full_name, password_hash, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)`,
    args: [cashierId, 'cashier@kapdamafia.local', 'Counter Cashier (Demo)', pwHash, now],
  });

  // Business 1: Kapda Mafia & Shoes Mafia (Retail Apparel & Footwear)
  await db.execute({
    sql: `INSERT INTO businesses (id, slug, name, industry_pack, legal_name, gstin, state_code, currency, fiscal_year_start_month, is_demo, created_at)
          VALUES (?, ?, ?, 'retail', ?, ?, '06', 'INR', 4, 1, ?)`,
    args: [bizKapdaId, 'kapda-mafia', 'Kapda Mafia & Shoes Mafia', 'Kapda Mafia Retail (Synthetic Demo)', '06ABCDE1234F1Z5', now],
  });
  await db.execute({
    sql: `INSERT INTO locations (id, business_id, code, name, city, state_code, is_default, created_at)
          VALUES (?, ?, 'NIT5-01', 'NIT-5 Faridabad Flagship', 'Faridabad', '06', 1, ?)`,
    args: [locKapdaId, bizKapdaId, now],
  });

  // Business 2: RoastLab Coffee (Coffee Shop Validation Pack)
  await db.execute({
    sql: `INSERT INTO businesses (id, slug, name, industry_pack, legal_name, gstin, state_code, currency, fiscal_year_start_month, is_demo, created_at)
          VALUES (?, ?, ?, 'coffee_qsr', ?, ?, '06', 'INR', 4, 1, ?)`,
    args: [bizCoffeeId, 'roastlab-coffee', 'RoastLab Coffee Bar', 'RoastLab Hospitality (Synthetic Demo)', '06FGHIJ5678K1Z9', now],
  });
  await db.execute({
    sql: `INSERT INTO locations (id, business_id, code, name, city, state_code, is_default, created_at)
          VALUES (?, ?, 'RL-01', 'Sector 15 Roastery Counter', 'Faridabad', '06', 1, ?)`,
    args: [locCoffeeId, bizCoffeeId, now],
  });

  // Memberships: Owner accesses both businesses; Cashier only accesses Kapda Mafia
  await db.execute({
    sql: `INSERT INTO memberships (id, user_id, business_id, default_location_id, role, is_active, created_at)
          VALUES (?, ?, ?, ?, 'owner', 1, ?), (?, ?, ?, ?, 'owner', 1, ?), (?, ?, ?, ?, 'cashier', 1, ?)`,
    args: [
      'mem_owner_km', ownerId, bizKapdaId, locKapdaId, now,
      'mem_owner_rl', ownerId, bizCoffeeId, locCoffeeId, now,
      'mem_cashier_km', cashierId, bizKapdaId, locKapdaId, now,
    ],
  });

  await provisionBusinessAccounts(bizKapdaId, now);
  await provisionBusinessAccounts(bizCoffeeId, now);

  // Seed Kapda Mafia / Shoes Mafia catalog with mixed 5% & 12% GST rates
  // Includes the synthetic ₹2,999 item (12% exclusive = ₹3,358.88; or mixed test cases)
  const kmCatalog = [
    {
      itemId: 'itm_km_tee_280',
      brand: 'Kapda Mafia',
      category: 'Tees',
      name: '280 GSM Boxy Drop-Shoulder Tee',
      hsn: '6109',
      gstBps: 500, // 5% GST
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_km_tee_blk_m', sku: 'KM-TEE-280-BLK-M', barcode: '8901001000011', label: 'Obsidian Black / M', pricePaise: 144900, costPaise: 58000, qty: 24 },
        { id: 'var_km_tee_blk_l', sku: 'KM-TEE-280-BLK-L', barcode: '8901001000028', label: 'Obsidian Black / L', pricePaise: 144900, costPaise: 58000, qty: 18 },
      ],
    },
    {
      itemId: 'itm_km_hoodie_500',
      brand: 'Kapda Mafia',
      category: 'Hoodies',
      name: '500 GSM Loopback Atelier Hoodie',
      hsn: '6110',
      gstBps: 1200, // 12% GST (apparel above ₹1,000 threshold)
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_km_hd_coal_l', sku: 'KM-HD-500-COAL-L', barcode: '8901001000035', label: 'Washed Coal / L', pricePaise: 299900, costPaise: 118000, qty: 14 },
        { id: 'var_km_hd_ox_xl', sku: 'KM-HD-500-OX-XL', barcode: '8901001000042', label: 'Oxblood / XL', pricePaise: 299900, costPaise: 118000, qty: 6 },
      ],
    },
    {
      itemId: 'itm_km_denim_440',
      brand: 'Kapda Mafia',
      category: 'Denim',
      name: '440 GSM Barrel-Fit Selvedge Denim',
      hsn: '6203',
      gstBps: 1200,
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_km_dn_ind_32', sku: 'KM-DN-440-IND-32', barcode: '8901001000059', label: 'Raw Indigo / 32', pricePaise: 249900, costPaise: 96000, qty: 12 },
      ],
    },
    {
      itemId: 'itm_sm_sneaker_1239',
      brand: 'Shoes Mafia',
      category: 'Footwear',
      name: 'Model 1239 Chunky Street Sneaker',
      hsn: '6404',
      gstBps: 1200,
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_sm_1239_blk_9', sku: 'SM-1239-BLK-UK9', barcode: '8901001000066', label: 'Triple Black / UK 9', pricePaise: 189900, costPaise: 78000, qty: 10 },
        { id: 'var_sm_1239_wht_8', sku: 'SM-1239-WHT-UK8', barcode: '8901001000073', label: 'Chalk Sole / UK 8', pricePaise: 189900, costPaise: 78000, qty: 2 },
      ],
    },
  ];

  // Seed RoastLab Coffee (Business 2) to prove multi-business isolation & coffee pack
  const rlCatalog = [
    {
      itemId: 'itm_rl_fw',
      brand: 'RoastLab',
      category: 'Espresso Bar',
      name: 'Single Origin Flat White',
      hsn: '9963',
      gstBps: 500,
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_rl_fw_reg', sku: 'RL-FW-REG', barcode: '8902001000018', label: '240ml / Regular', pricePaise: 26000, costPaise: 7500, qty: 120 },
      ],
    },
    {
      itemId: 'itm_rl_beans',
      brand: 'RoastLab',
      category: 'Retail Beans',
      name: 'Chikmagalur Washed Roast (250g)',
      hsn: '0901',
      gstBps: 500,
      taxMode: 'EXCLUSIVE',
      variants: [
        { id: 'var_rl_bns_250', sku: 'RL-BNS-250G', barcode: '8902001000025', label: 'Whole Bean / 250g', pricePaise: 54000, costPaise: 24000, qty: 30 },
      ],
    },
  ];

  const seedCatalogForBiz = async (
    businessId: string,
    locationId: string,
    catalog: typeof kmCatalog
  ) => {
    let totalOpeningValue = 0;
    for (const item of catalog) {
      await db.execute({
        sql: `INSERT INTO items (id, business_id, brand_label, category, name, hsn_sac, unit, gst_rate_bps, tax_mode, is_active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 'PCS', ?, ?, 1, ?)`,
        args: [item.itemId, businessId, item.brand, item.category, item.name, item.hsn, item.gstBps, item.taxMode, now],
      });
      for (const v of item.variants) {
        await db.execute({
          sql: `INSERT INTO variants (id, business_id, item_id, sku, barcode, label, unit_price_paise, unit_cost_paise, reorder_point, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 4, 1, ?)`,
          args: [v.id, businessId, item.itemId, v.sku, v.barcode, v.label, v.pricePaise, v.costPaise, now],
        });
        await db.execute({
          sql: `INSERT INTO stock_balances (business_id, location_id, variant_id, on_hand_qty, reserved_qty, updated_at)
                VALUES (?, ?, ?, ?, 0, ?)`,
          args: [businessId, locationId, v.id, v.qty, now],
        });
        await db.execute({
          sql: `INSERT INTO stock_movements (id, business_id, location_id, variant_id, movement_type, qty_delta, unit_cost_paise, reference_type, reference_id, reason, actor_user_id, created_at)
                VALUES (?, ?, ?, ?, 'OPENING', ?, ?, 'OPENING_SEED', ?, 'Synthetic demo opening stock', ?, ?)`,
          args: [`mov_${crypto.randomUUID()}`, businessId, locationId, v.id, v.qty, v.costPaise, businessId, ownerId, now],
        });
        totalOpeningValue += v.qty * v.costPaise;
      }
    }

    if (totalOpeningValue > 0) {
      const jId = `jrn_open_${businessId}`;
      await db.execute({
        sql: `INSERT INTO journals (id, business_id, entry_date, reference_type, reference_id, narration, total_debit_paise, total_credit_paise, posted_by, created_at)
              VALUES (?, ?, ?, 'OPENING_STOCK', ?, 'Opening inventory valuation (synthetic demo)', ?, ?, ?, ?)`,
        args: [jId, businessId, now.slice(0, 10), businessId, totalOpeningValue, totalOpeningValue, ownerId, now],
      });
      await db.execute({
        sql: `INSERT INTO journal_lines (id, journal_id, business_id, account_id, debit_paise, credit_paise, memo)
              VALUES (?, ?, ?, ?, ?, 0, 'Opening stock asset'), (?, ?, ?, ?, 0, ?, 'Opening balance equity')`,
        args: [
          `jl_${crypto.randomUUID()}`, jId, businessId, `acct_${businessId}_INVENTORY`, totalOpeningValue,
          `jl_${crypto.randomUUID()}`, jId, businessId, `acct_${businessId}_OPENING_EQUITY`, totalOpeningValue,
        ],
      });
    }
  };

  await seedCatalogForBiz(bizKapdaId, locKapdaId, kmCatalog);
  await seedCatalogForBiz(bizCoffeeId, locCoffeeId, rlCatalog);

  return {
    seeded: true,
    ownerEmail: 'owner@kapdamafia.local',
    demoPasswordHint: 'Configured local demo password',
  };
}
