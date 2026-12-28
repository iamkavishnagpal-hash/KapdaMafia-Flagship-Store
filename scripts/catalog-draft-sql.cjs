/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS command-line scripts. */
// Generate a transaction for trusted DBA review. This script never connects to a database.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const categories = {
  clothing: new Set(['tees','hoodies','cargos','denim','jackets','shirts','overshirts','sweatshirts','trousers','shorts','caps','accessories']),
  shoes: new Set(['sneakers','high-tops','low-tops','lifestyle-shoes','sport-shoes','sneaker-shoes','formal-shoes','accessories'])
};
const fits = new Set(['OVERSIZED','BAGGY','RELAXED','REGULAR','BOXY','STANDARD FIT']);
const views = new Set(['hero','front','back','model','detail','texture']);
function requireValue(ok, field) { if (!ok) throw Error('Invalid ' + field); }
function string(value, field, max = 500) {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.length <= max && !value.includes('\0'), field);
  return value;
}
// Encode text as UTF-8 hex so input cannot alter SQL syntax.
function literal(value) { return "convert_from(decode('" + Buffer.from(value, 'utf8').toString('hex') + "','hex'),'UTF8')"; }
function textArray(value, field) {
  if (value === undefined) return 'array[]::text[]';
  requireValue(Array.isArray(value) && value.length <= 20, field);
  return 'array[' + value.map(item => literal(string(item, field, 500))).join(',') + ']::text[]';
}
function generate(input) {
  requireValue(Array.isArray(input) && input.length > 0 && input.length <= 100, 'products');
  const statements = ['begin;'];
  const slugs = new Set(), skus = new Set(), barcodes = new Set();
  for (const p of input) {
    requireValue(p && typeof p === 'object', 'product');
    const slug = string(p.slug, 'slug', 120);
    requireValue(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !slugs.has(slug), 'slug'); slugs.add(slug);
    requireValue(Object.hasOwn(categories, p.world) && categories[p.world].has(p.category) && fits.has(p.fit), 'category, world or fit');
    const title = string(p.title, 'title', 200), description = string(p.description, 'description', 10000);
    const id = randomUUID();
    requireValue(Array.isArray(p.variants) && p.variants.length > 0 && p.variants.length <= 500, 'variants');
    requireValue(Array.isArray(p.media) && p.media.length > 0 && p.media.length <= 100, 'media');
    const tagline = p.tagline === undefined ? "''" : literal(string(p.tagline, 'tagline', 300));
    requireValue(p.gsm === undefined || (Number.isSafeInteger(p.gsm) && p.gsm > 0 && p.gsm <= 5000), 'gsm');
    const gsm = p.gsm === undefined ? 'null' : String(p.gsm);
    const fabrics = textArray(p.fabricDetails, 'fabricDetails'), care = textArray(p.careInstructions, 'careInstructions');
    statements.push(`insert into commerce.products(id,slug,title,description,category,world,fit,tagline,gsm,fabric_details,care_instructions) values('${id}',${literal(slug)},${literal(title)},${literal(description)},${literal(p.category)},${literal(p.world)},${literal(p.fit)},${tagline},${gsm},${fabrics},${care});`);
    const combinations = new Set(), colors = new Set();
    for (const v of p.variants) {
      requireValue(v && typeof v === 'object', 'variant');
      const sku = string(v.sku, 'sku', 100), size = string(v.size, 'size', 40), color = string(v.color, 'color', 80);
      const combination = JSON.stringify([size,color]);
      requireValue(!skus.has(sku) && !combinations.has(combination) && /^#[0-9a-fA-F]{6}$/.test(v.colorHex) &&
        Number.isSafeInteger(v.pricePaise) && v.pricePaise >= 0 && v.pricePaise <= 2147483647, 'variant values');
      skus.add(sku); combinations.add(combination); colors.add(color);
      let barcode = 'null';
      if (v.barcode != null) {
        const b = string(v.barcode, 'barcode', 100);
        requireValue(!barcodes.has(b), 'duplicate barcode'); barcodes.add(b); barcode = literal(b);
      }
      statements.push(`insert into commerce.product_variants(product_id,sku,barcode,size,color,color_hex,price_paise) values('${id}',${literal(sku)},${barcode},${literal(size)},${literal(color)},${literal(v.colorHex)},${v.pricePaise});`);
    }
    for (const [position, m] of p.media.entries()) {
      requireValue(m && typeof m === 'object', 'media');
      const url = string(m.url, 'media URL', 2048), parsed = new URL(url);
      requireValue(parsed.protocol === 'https:' && !parsed.username && !parsed.password && views.has(m.view) &&
        ['OWNED','LICENSED'].includes(m.provenance) && (m.color == null || colors.has(m.color)), 'media values');
      const alt = string(m.alt, 'media alt', 500), color = m.color == null ? 'null' : literal(m.color);
      statements.push(`insert into commerce.product_media(product_id,url,alt,view,provenance,position,color_name) values('${id}',${literal(url)},${literal(alt)},${literal(m.view)},${literal(m.provenance)},${position},${color});`);
    }
  }
  return statements.concat('commit;').join('\n') + '\n';
}
if (require.main === module) {
  try {
    const file = process.argv[2];
    if (!file || process.argv.length !== 3) throw Error('Usage: node scripts/catalog-draft-sql.cjs <file.json|->');
    if (file !== '-' && fs.statSync(file).size > 5_000_000) throw Error('Input too large');
    const input = fs.readFileSync(file === '-' ? 0 : file, 'utf8');
    if (Buffer.byteLength(input) > 5_000_000) throw Error('Input too large');
    process.stdout.write(generate(JSON.parse(input)));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { generate };
