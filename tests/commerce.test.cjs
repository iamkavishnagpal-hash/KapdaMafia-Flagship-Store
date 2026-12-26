const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
function load(file) {
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = new Module(file, module); mod.filename = file; mod.paths = module.paths; mod._compile(js,file); return mod.exports;
}
const { parsePublishedCatalog } = load('src/lib/commerce/published-catalog.ts');
const { hash, uuid, token, sameOrigin } = load('src/lib/commerce/checkout-server.ts');
const fixture = () => ({ id:'p',slug:'test-piece',name:'Test fixture',description:'Test',tagline:'',category:'tees',fit:'OVERSIZED',storeWorld:'clothing',
  media:[{id:'m',url:'https://example.com/image.jpg',alt:'Front',view:'front',provenance:'OWNED'}],
  variants:[{id:'v',size:'M',color:'Black',colorHex:'#000000',pricePaise:150000,available:2}] });
test('approved catalog projection maps paise and variant stock', () => {
  const [p] = parsePublishedCatalog([fixture()]);
  assert.equal(p.price,1500); assert.equal(p.variants[0].sizes[0].variantId,'v'); assert.equal(p.variants[0].sizes[0].stock,2);
});
test('rejects unapproved media and invalid pricing or stock', () => {
  for (const mutate of [p=>p.media[0].provenance='GENERATED',p=>p.media[0].url='http://example.com/a',p=>p.variants[0].pricePaise=-1,p=>p.variants[0].available=-1]) {
    const p=fixture();mutate(p);assert.throws(()=>parsePublishedCatalog([p]));
  }
});
test('tracking and idempotency identifiers are validated', () => {
  assert.equal(uuid('00000000-0000-4000-8000-000000000001'),true);
  assert.equal(uuid('guess'),false);assert.equal(token('ab'.repeat(32)),true);assert.equal(token('short'),false);
  assert.equal(hash('a').length,64);assert.notEqual(hash('a'),hash('b'));
});
test('cross-origin mutations are rejected', () => {
  const origin = process.env.COMMERCE_PUBLIC_ORIGIN; delete process.env.COMMERCE_PUBLIC_ORIGIN;
  try {
    assert.equal(sameOrigin(new Request('https://store.example/api',{headers:{origin:'https://store.example'}})),true);
    assert.equal(sameOrigin(new Request('https://store.example/api',{headers:{origin:'https://other.example'}})),false);
    assert.equal(sameOrigin(new Request('https://store.example/api')),false);
  } finally { if(origin === undefined) delete process.env.COMMERCE_PUBLIC_ORIGIN; else process.env.COMMERCE_PUBLIC_ORIGIN=origin; }
});

test('size suggestions use approved garment width without mutating the chart', () => {
  const { suggestSize } = load('src/lib/commerce/size-guide.ts');
  const chart=[{size:'M',chestWidthCm:54,lengthCm:71},{size:'S',chestWidthCm:50,lengthCm:68}];
  assert.equal(suggestSize(chart, 51).size,'M');
  assert.equal(suggestSize(chart, 50).size,'S');
  assert.equal(suggestSize(chart, 55),undefined);
  assert.equal(suggestSize(chart, NaN),undefined);
  assert.equal(chart[0].size,'M');
});

test('catalog search matches all terms across approved product fields', () => {
  const { normalizeCatalogQuery, matchesCatalogQuery } = load('src/lib/commerce/catalog-search.ts');
  const [product] = parsePublishedCatalog([fixture()]);
  assert.equal(normalizeCatalogQuery('  black   tees '), 'black tees');
  assert.equal(normalizeCatalogQuery('x'.repeat(200)).length, 100);
  assert.equal(matchesCatalogQuery(product, 'BLACK oversized tees'), true);
  assert.equal(matchesCatalogQuery(product, 'black denim'), false);
  assert.equal(matchesCatalogQuery(product, ''), true);
});

test('recent views are bounded, deduplicated and tolerate invalid storage', () => {
  const { parseRecent, addRecent } = load('src/lib/commerce/recent-items.ts');
  assert.deepEqual(parseRecent('{bad'), []);
  assert.deepEqual(parseRecent('["a",null,"a","b"]'), ['a','b']);
  assert.deepEqual(addRecent(['b','a'], 'a'), ['a','b']);
  assert.equal(parseRecent(JSON.stringify(Array.from({length: 20}, (_, i) => String(i)))).length, 8);
});
