/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS command-line scripts. */
const { Client } = require('pg');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

if (process.env.KM_DISPOSABLE_PG !== '1') throw Error('Set KM_DISPOSABLE_PG=1 for a local disposable PostgreSQL instance.');
const port = Number(process.env.KM_TEST_PG_PORT || 5432);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid test port');
const name = 'km_test_' + randomUUID().replaceAll('-', '');
const config = { host: '127.0.0.1', port, user: process.env.KM_TEST_PG_USER || 'postgres', database: 'postgres' };
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

async function main() {
  const admin = new Client(config);
  let created = false;
  const clients = [];
  try {
    await admin.connect();
    await admin.query('CREATE DATABASE "' + name + '"');
    created = true;
    const connect = async () => {
      const client = new Client({ ...config, database: name });
      await client.connect(); clients.push(client); return client;
    };
    const db = await connect();
    const migrations = fs.readdirSync(path.join(root, 'supabase/migrations')).filter(f => /^20261226.*\.sql$/.test(f)).sort();
    if (migrations.length !== 27) throw Error('Review migration set before running');
    for (const file of migrations) {
      await db.query(read('supabase/migrations/' + file));
      console.log('PASS migration', file);
    }
    const { generate } = require('./catalog-draft-sql.cjs');
    await db.query(generate([{slug:'qa-draft-import',title:'QA fixture',description:'Test only',world:'clothing',
      category:'shirts',fit:'REGULAR',tagline:'QA only',gsm:220,fabricDetails:['QA fabric'],careInstructions:['QA care'],variants:[{sku:'QA-DRAFT-IMPORT',size:'M',color:'Black',colorHex:'#000000',pricePaise:100}],
      media:[{url:'https://example.com/qa.jpg',alt:'QA fixture',view:'front',provenance:'OWNED',color:'Black'}]}]));
    const draft = await db.query("SELECT publication_status,approved_by,gsm,fabric_details,care_instructions FROM commerce.products WHERE slug='qa-draft-import'");
    if (draft.rows[0]?.publication_status !== 'draft' || draft.rows[0]?.approved_by !== null)
      throw Error('Draft import must remain unapproved');
    if (draft.rows[0].gsm !== 220 || draft.rows[0].fabric_details[0] !== 'QA fabric' ||
      draft.rows[0].care_instructions[0] !== 'QA care') throw Error('Draft metadata mismatch');
    const catalog = await db.query('SELECT public.commerce_catalog_v1() AS catalog');
    if (catalog.rows[0].catalog.length) throw Error('Draft import leaked to public catalog');
    console.log('PASS draft import isolation');
    const test = read('supabase/tests/commerce_checkout.sql');
    const start = test.search(/^begin;\s*$/m);
    if (start < 0) throw Error('Missing SQL test transaction');
    await db.query(test.slice(start));
    console.log('PASS checkout SQL assertions');
    await db.query(read('supabase/tests/customer_requests.sql'));
    console.log('PASS customer request SQL assertions');
    await db.query(read('supabase/tests/prepaid_lifecycle.sql'));
    console.log('PASS prepaid lifecycle SQL assertions');
    await db.query(read('supabase/tests/payment_modes.sql'));
    console.log('PASS payment mode isolation SQL assertions');
    await db.query(read('supabase/tests/order_notices.sql'));
    console.log('PASS order notice SQL assertions');
    await db.query(read('supabase/tests/customer_accounts.sql'));
    console.log('PASS customer account SQL assertions');
    await db.query(read('supabase/tests/verified_reviews.sql'));
    console.log('PASS verified review authorization and moderation assertions');
    await db.query(read('supabase/tests/staff_fulfillment.sql'));
    console.log('PASS staff fulfillment SQL assertions');
    await db.query(read('supabase/tests/carrier_tracking.sql'));
    console.log('PASS carrier tracking SQL assertions');
    await db.query(read('supabase/tests/refund_intents.sql'));
    console.log('PASS refund intent SQL assertions');
    await db.query(read('supabase/tests/social_features.sql'));
    console.log('PASS social feature SQL assertions');
    await db.query(read('supabase/tests/color_media.sql'));
    await db.query(read('supabase/tests/catalog_categories.sql'));
    await db.query(read('supabase/tests/collection_pages.sql'));
    await db.query(read('supabase/tests/storefront_home.sql'));
    console.log('PASS colour media SQL assertions');
    await db.query(read('supabase/tests/request_budgets.sql'));
    console.log('PASS request budget SQL assertions');
    await db.query(read('supabase/tests/catalog_review.sql'));
    console.log('PASS catalog review authorization, stale snapshots and idempotent publication');

    const p = randomUUID(), v = randomUUID(), l = randomUUID(), actor = randomUUID();
    await db.query('INSERT INTO commerce.products(id,slug,title,description,category,world,fit) VALUES($1,$2,$3,$4,$5,$6,$7)', [p,'concurrency-test','Test fixture','Isolated test','tees','clothing','OVERSIZED']);
    await db.query('INSERT INTO commerce.product_variants(id,product_id,sku,size,color,color_hex,price_paise,price_approved_by,price_approved_at) VALUES($1,$2,$3,$4,$5,$6,10000,$7,now())',[v,p,'QA-CONCURRENT','M','Black','#000000',actor]);
    await db.query('INSERT INTO commerce.product_media(product_id,url,alt,view,provenance,approved_by,approved_at) VALUES($1,$2,$3,$4,$5,$6,now())',[p,'https://example.com/test.jpg','Test fixture','front','OWNED',actor]);
    await db.query('INSERT INTO commerce.locations(id,name) VALUES($1,$2)',[l,'QA location']);
    await db.query('INSERT INTO commerce.inventory_balances(variant_id,location_id,on_hand) VALUES($1,$2,1)',[v,l]);
    await db.query('SELECT commerce.publish_product($1,$2)',[p,actor]);
    const first = await connect(), second = await connect();
    const reserve = client => client.query('SELECT public.commerce_checkout_cod_v1($1,$2,$3,$4,$5,$6,0,10,10000)',[randomUUID(),'request','tracking-' + randomUUID(),l,JSON.stringify([{variantId:v,quantity:1}]),'{}']);
    const results = await Promise.allSettled([reserve(first), reserve(second)]);
    if (results.filter(r => r.status === 'fulfilled').length !== 1 ||
      results.filter(r => r.status === 'rejected' && r.reason.message.includes('STOCK_UNAVAILABLE')).length !== 1)
      throw Error('Unexpected concurrent results ' + JSON.stringify(results.map(r => r.status === 'rejected' ? r.reason.message : r.status)));
    const balance = await db.query('SELECT reserved FROM commerce.inventory_balances WHERE variant_id=$1 AND location_id=$2',[v,l]);
    if (Number(balance.rows[0].reserved) !== 1) throw Error('Reservation balance mismatch');
    console.log('PASS concurrent reservation: one success, one stock rejection');
    await db.query('UPDATE commerce.inventory_balances SET on_hand=2 WHERE variant_id=$1 AND location_id=$2',[v,l]);
    const key = randomUUID(), tracking = randomUUID();
    const repeat = client => client.query('SELECT public.commerce_checkout_cod_v1($1,$2,$3,$4,$5,$6,0,10,10000)',
      [key,'same-request',tracking,l,JSON.stringify([{variantId:v,quantity:1}]),'{}']);
    const [a,b] = await Promise.all([repeat(first),repeat(second)]);
    if (a.rows[0].commerce_checkout_cod_v1.orderId !== b.rows[0].commerce_checkout_cod_v1.orderId)
      throw Error('Concurrent idempotency created different orders');
    const final = await db.query('SELECT reserved FROM commerce.inventory_balances WHERE variant_id=$1 AND location_id=$2',[v,l]);
    if (Number(final.rows[0].reserved) !== 2) throw Error('Duplicate reservation');
    console.log('PASS concurrent idempotency: one order and one additional reservation');
    const permit = client => client.query("SELECT public.commerce_request_permit_v1('login', repeat('d',64)) AS allowed");
    const runPermits = async client => {
      const results = [];
      for (let i = 0; i < 10; i++) results.push(await permit(client));
      return results;
    };
    const attempts = (await Promise.all([runPermits(first), runPermits(second)])).flat();
    if (attempts.filter(r => r.rows[0].allowed).length !== 8)
      throw Error('Concurrent request budget exceeded or prematurely exhausted');
    console.log('PASS concurrent request budget: exactly eight permits');
  } finally {
    await Promise.allSettled(clients.map(c => c.end()));
    if (created) await admin.query('DROP DATABASE "' + name + '"');
    await admin.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
