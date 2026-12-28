const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generate } = require('../scripts/catalog-draft-sql.cjs');
const fixture = () => ({
  slug:'qa-only',title:"QA'); drop table products; --",description:'Test only',
  world:'clothing',category:'shirts',fit:'REGULAR',
  variants:[{sku:'QA-ONLY',size:'M',color:'Black',colorHex:'#000000',pricePaise:100}],
  media:[{url:'https://example.com/qa.jpg',alt:'QA only',view:'front',provenance:'OWNED',color:'Black'}]
});
test('draft SQL is transactional, escaped and never approves or adjusts stock', () => {
  const sql=generate([fixture()]);
  assert.ok(sql.startsWith('begin;') && sql.endsWith('commit;\n'));
  assert.ok(sql.includes('insert into commerce.product_variants'));
  assert.ok(sql.includes('insert into commerce.product_media'));
  assert.ok(!sql.includes('drop table') && !sql.includes('approved_by') && !sql.includes('inventory_'));
});
test('draft import rejects duplicate identifiers, wrong worlds and invalid media', () => {
  assert.throws(()=>generate([fixture(),fixture()]));
  for (const change of [p=>p.world='shoes',p=>p.variants.push({...p.variants[0]}),
    p=>p.media[0].url='http://example.com/a',p=>p.media[0].color='Red',
    p=>p.variants[0].pricePaise=-1,p=>p.media[0].provenance='GENERATED']) {
    const p=fixture();change(p);assert.throws(()=>generate([p]));
  }
});
