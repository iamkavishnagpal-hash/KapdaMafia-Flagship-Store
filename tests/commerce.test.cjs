const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
function load(file) {
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = new Module(file, module); mod.filename = file; mod.paths = module.paths;
  const originalRequire = mod.require.bind(mod);
  mod.require = id => {
    if (id.startsWith('.')) {
      const path = require('node:path');
      const target = path.resolve(path.dirname(file), id + '.ts');
      if (fs.existsSync(target)) return load(target);
    }
    return originalRequire(id);
  };
  mod._compile(js,file); return mod.exports;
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

test('fit guidance uses explicit ease and product chart boundaries', () => {
  const { suggestFit, targetGarmentWidth, suggestFootwear } = load('src/lib/commerce/size-guide.ts');
  const chart=[{size:'S',chestWidthCm:50,lengthCm:68},{size:'M',chestWidthCm:54,lengthCm:71}];
  assert.equal(targetGarmentWidth(100,4),52);
  assert.equal(targetGarmentWidth(100,-1),undefined);
  assert.equal(suggestFit(chart,52,'match').size,'M');
  assert.equal(suggestFit(chart,50,'roomier').size,'M');
  assert.equal(suggestFit(chart,52,'closer').size,'S');
  assert.equal(suggestFit(chart,54,'roomier'),undefined);
  const shoes=[{size:'9',footLengthCm:26.5},{size:'10',footLengthCm:27.5}];
  assert.equal(suggestFootwear(shoes,26.6).size,'10');
  assert.equal(suggestFootwear(shoes,28),undefined);
  assert.equal(suggestFootwear(shoes,NaN),undefined);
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

test('Razorpay signatures bind stored order and raw webhook bytes', () => {
  const { verifyRazorpayCheckout, verifyRazorpayWebhook } = load('src/lib/commerce/razorpay-test.ts');
  const { createHmac } = require('node:crypto');
  const sign = body => createHmac('sha256','test-secret').update(body).digest('hex');
  const signature = sign('order_ABC|pay_XYZ');
  assert.equal(verifyRazorpayCheckout('order_ABC','pay_XYZ',signature,'test-secret'),true);
  assert.equal(verifyRazorpayCheckout('order_OTHER','pay_XYZ',signature,'test-secret'),false);
  const body = Buffer.from('{"event":"payment.captured"}');
  assert.equal(verifyRazorpayWebhook(body,sign(body),'test-secret'),true);
  assert.equal(verifyRazorpayWebhook(Buffer.from(body.toString()+' '),sign(body),'test-secret'),false);
  assert.equal(verifyRazorpayWebhook(body,'bad','test-secret'),false);
});

test('Razorpay test order validates credentials, amount and provider response', async () => {
  const { createRazorpayTestOrder } = load('src/lib/commerce/razorpay-test.ts');
  const credentials={keyId:'rzp_test_ABC',secret:'test-secret'};
  let sent;
  const request=async (url, options) => { sent={url,options}; return Response.json({id:'order_ABC',amount:15000,currency:'INR'}); };
  assert.equal((await createRazorpayTestOrder({amountPaise:15000,receipt:'qa-1'},credentials,request)).id,'order_ABC');
  assert.equal(JSON.parse(sent.options.body).amount,15000);
  await assert.rejects(createRazorpayTestOrder({amountPaise:15000,receipt:'qa-1'},{...credentials,keyId:'rzp_live_ABC'},request));
  await assert.rejects(createRazorpayTestOrder({amountPaise:100,receipt:'qa-1'},credentials,request));
});

test('tracking responses require valid totals, dates and line quantities', () => {
  const { isTracking } = load('src/lib/commerce/tracking-result.ts');
  const valid = { orderId:'test', status:'pending', createdAt:'2026-12-26T00:00:00Z', total:100, items:[{title:'Fixture',quantity:1}] };
  assert.equal(isTracking(valid),true);
  assert.equal(isTracking({...valid,total:-1}),false);
  assert.equal(isTracking({...valid,createdAt:'invalid'}),false);
  assert.equal(isTracking({...valid,items:[{title:'Fixture',quantity:0}]}),false);
});

test('request bodies are bounded by bytes even without a content length', async () => {
  const { readBody } = load('src/lib/commerce/checkout-server.ts');
  assert.deepEqual(await readBody(new Request('https://store.example',{method:'POST',body:'{"ok":true}'})),{ok:true});
  await assert.rejects(readBody(new Request('https://store.example',{method:'POST',body:JSON.stringify('₹'.repeat(6000))})));
  await assert.rejects(readBody(new Request('https://store.example',{method:'POST',body:'{}',headers:{'content-length':'16001'}})));
});

test('stored cart rejects malformed and excessive quantities', () => {
  const { parseStoredCart, MAX_CART_QUANTITY } = load('src/lib/commerce/cart-storage.ts');
  const item={id:'a',productId:'p',variantId:'v',name:'Fixture',price:100,image:'/fixture.jpg',size:'M',quantity:1,category:'tees',storeWorld:'clothing'};
  assert.deepEqual(parseStoredCart(JSON.stringify([item,item,{...item,id:'b',quantity:MAX_CART_QUANTITY+1}]),'clothing'),[item]);
  assert.deepEqual(parseStoredCart(JSON.stringify([item]),'shoes'),[]);
  assert.deepEqual(parseStoredCart('{}','clothing'),[]);
  assert.deepEqual(parseStoredCart('{bad','clothing'),[]);
});


test('home campaigns require safe approved media and a local product slug', () => {
  const { parseHomeCampaign } = load('src/lib/commerce/home-campaign.ts');
  const campaign={headline:'Test headline',description:'Test copy',imageUrl:'https://example.com/hero.jpg',imageAlt:'Test image',productSlug:'test-piece'};
  assert.deepEqual(parseHomeCampaign(campaign),campaign);
  assert.equal(parseHomeCampaign({...campaign,imageUrl:'http://example.com/hero.jpg'}),null);
  assert.equal(parseHomeCampaign({...campaign,productSlug:'//other.example'}),null);
  assert.equal(parseHomeCampaign({...campaign,headline:'x'.repeat(61)}),null);
});

test('expiry worker is opt-in, bounded and validates responses', async () => {
  const { runExpiryWorker } = require('../scripts/expire-reservations.cjs');
  assert.deepEqual(await runExpiryWorker({},()=>{throw Error('unexpected');}),{enabled:false,expired:0});
  const env={COMMERCE_EXPIRY_WORKER_ENABLED:'true',NEXT_PUBLIC_SUPABASE_URL:'https://example.com',
    SUPABASE_SERVICE_ROLE_KEY:'test-only',COMMERCE_EXPIRY_BATCH:'2',COMMERCE_EXPIRY_MAX_BATCHES:'2'};
  let calls=0;
  const result=await runExpiryWorker(env,async(url, options)=>{
    calls++; assert.equal(url,'https://example.com/rest/v1/rpc/commerce_expire_pending_v1');
    assert.equal(options.redirect,'error'); return Response.json(2);
  });
  assert.deepEqual(result,{enabled:true,expired:4}); assert.equal(calls,2);
  await assert.rejects(runExpiryWorker({...env,NEXT_PUBLIC_SUPABASE_URL:'https://example.com/path'}));
  await assert.rejects(runExpiryWorker({...env,COMMERCE_EXPIRY_BATCH:'1001'}));
  await assert.rejects(runExpiryWorker(env,async()=>Response.json(-1)));
});


test('catalog refinements match one colour and size combination with available stock', () => {
  const { catalogFilterValues, catalogFilterOptions, matchesCatalogFilters } = load('src/lib/commerce/catalog-filters.ts');
  const [product] = parsePublishedCatalog([fixture()]);
  product.variants.push({ id:'red', colorName:'Red', colorHex:'#ff0000', images:[], sizes:[{size:'L',stock:0}] });
  assert.deepEqual(catalogFilterValues({size:' M ',available:'yes'}), {size:'M',color:'',fit:'',available:''});
  assert.deepEqual(catalogFilterOptions([product]).sizes, ['L','M']);
  assert.equal(matchesCatalogFilters(product,{color:'Black',size:'M',available:'1'}),true);
  assert.equal(matchesCatalogFilters(product,{color:'Black',size:'L'}),false);
  assert.equal(matchesCatalogFilters(product,{color:'Red',size:'L',available:'1'}),false);
  assert.equal(matchesCatalogFilters(product,{fit:'BAGGY'}),false);
});


test('captured payment lookup verifies provider association and rejects live keys', async () => {
  const { fetchRazorpayTestPayment } = load('src/lib/commerce/razorpay-test.ts');
  const creds={keyId:'rzp_test_QA',secret:'test-only'};
  const payment={id:'pay_QA',order_id:'order_QA',amount:10000,currency:'INR',status:'captured',captured:true};
  const request=async url=>{assert.equal(url,'https://api.razorpay.com/v1/payments/pay_QA');return Response.json(payment);};
  assert.deepEqual(await fetchRazorpayTestPayment('pay_QA',creds,request),{id:'pay_QA',orderId:'order_QA',amount:10000,currency:'INR'});
  await assert.rejects(fetchRazorpayTestPayment('pay_QA',{...creds,keyId:'rzp_live_QA'},request),/TEST_PAYMENT_REQUIRED/);
  for (const change of [{captured:false},{status:'authorized'},{currency:'USD'},{order_id:null},{amount:0}]) {
    await assert.rejects(fetchRazorpayTestPayment('pay_QA',creds,async()=>Response.json({...payment,...change})),/PAYMENT_NOT_CAPTURED/);
  }
});


test('checkout remains disabled without approved published legal policies', () => {
  const { checkoutConfig } = load('src/lib/commerce/checkout-server.ts');
  const keys=['COMMERCE_CHECKOUT_ENABLED','COMMERCE_TAX_INCLUSIVE_APPROVED','COMMERCE_LEGAL_POLICIES_APPROVED',
    'COMMERCE_PRIVACY_POLICY','COMMERCE_TERMS_OF_SALE','COMMERCE_WEBSITE_LOCATION_ID','COMMERCE_SHIPPING_PAISE',
    'COMMERCE_RESERVATION_MINUTES','COMMERCE_SHIPPING_APPROVED','COMMERCE_SERVICEABLE_PINCODES','NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'];
  const before=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try {
    Object.assign(process.env,{COMMERCE_CHECKOUT_ENABLED:'true',COMMERCE_TAX_INCLUSIVE_APPROVED:'true',
      COMMERCE_LEGAL_POLICIES_APPROVED:'false',COMMERCE_PRIVACY_POLICY:'approved fixture',COMMERCE_TERMS_OF_SALE:'approved fixture',
      COMMERCE_WEBSITE_LOCATION_ID:'00000000-0000-4000-8000-000000000001',COMMERCE_SHIPPING_PAISE:'0',
      COMMERCE_RESERVATION_MINUTES:'10',COMMERCE_SHIPPING_APPROVED:'true',COMMERCE_SERVICEABLE_PINCODES:'110001',NEXT_PUBLIC_SUPABASE_URL:'https://example.com',SUPABASE_SERVICE_ROLE_KEY:'test-only'});
    assert.equal(checkoutConfig(),null);
    process.env.COMMERCE_LEGAL_POLICIES_APPROVED='true';
    assert.ok(checkoutConfig());
    process.env.COMMERCE_SHIPPING_PAISE='';
    assert.equal(checkoutConfig(),null);
    process.env.COMMERCE_SHIPPING_PAISE='0';
    process.env.COMMERCE_TERMS_OF_SALE='';
    assert.equal(checkoutConfig(),null);
  } finally { for(const k of keys) if(before[k]===undefined) delete process.env[k]; else process.env[k]=before[k]; }
});
test('test refund adapter binds idempotency, receipt and provider amount', async () => {
  const { submitRazorpayTestRefund, fetchRazorpayTestRefund } = load('src/lib/commerce/razorpay-refunds.ts');
  const claim = { refundId:'00000000-0000-4000-8000-000000000001', paymentId:'pay_QA', amount:10000, currency:'INR' };
  const credentials = { keyId:'rzp_test_QA', secret:'test-secret' };
  const provider = { id:'rfnd_QA', payment_id:'pay_QA', amount:10000, currency:'INR', receipt:claim.refundId, status:'pending' };
  const request = async (url, options) => {
    assert.match(url, /payments\/pay_QA\/refund$/);
    assert.equal(options.headers['X-Refund-Idempotency'], claim.refundId);
    assert.deepEqual(JSON.parse(options.body), { amount:10000, speed:'normal', receipt:claim.refundId });
    return Response.json(provider);
  };
  assert.equal((await submitRazorpayTestRefund(claim,credentials,request)).status,'processing');
  await assert.rejects(submitRazorpayTestRefund(claim,{...credentials,keyId:'rzp_live_QA'},request));
  await assert.rejects(fetchRazorpayTestRefund('rfnd_QA',claim,credentials,async () => Response.json({...provider,amount:1})));
  assert.equal((await fetchRazorpayTestRefund('rfnd_QA',claim,credentials,async () => Response.json({...provider,status:'processed'}))).status,'processed');
});
test('social features accept only approved projection shapes and Instagram reel links', () => {
  const { parseSocialFeatures } = load('src/lib/commerce/social-projection.ts');
  const feature = { id:'qa', reelUrl:'https://www.instagram.com/reel/Ab_12/', caption:'QA edit',
    imageUrl:'https://example.com/qa.jpg', imageAlt:'QA image', productSlug:'qa-piece' };
  assert.equal(parseSocialFeatures([feature]).length,1);
  for (const patch of [{reelUrl:'https://instagram.com.evil.test/reel/a'}, {imageUrl:'http://example.com/a'},
    {productSlug:'../private'}, {caption:''}]) assert.equal(parseSocialFeatures([{...feature,...patch}]).length,0);
  assert.deepEqual(parseSocialFeatures(null),[]);
});
test('store profile requires owner approval and validates public links', () => {
  const { parseStoreProfile } = load('src/lib/commerce/store-profile.ts');
  const env = { COMMERCE_STORE_PROFILE_APPROVED:'true', COMMERCE_STORE_ADDRESS:'QA address',
    COMMERCE_STORE_MAP_URL:'https://www.google.com/maps/place/QA', COMMERCE_STORE_IMAGE_URL:'https://example.com/store.jpg',
    COMMERCE_STORE_IMAGE_ALT:'Store entrance', COMMERCE_STORE_PICKUP_APPROVED:'true' };
  assert.equal(parseStoreProfile({...env,COMMERCE_STORE_PROFILE_APPROVED:'false'}),null);
  assert.equal(parseStoreProfile(env).pickup,true);
  const unsafe=parseStoreProfile({...env,COMMERCE_STORE_MAP_URL:'https://google.com.evil.test/maps',
    COMMERCE_STORE_IMAGE_URL:'http://example.com/store.jpg'});
  assert.equal(unsafe.mapUrl,'');assert.equal(unsafe.imageUrl,'');
});
test('OS preview boundary permits local development only', () => {
  const { allowLocalOsPreview } = load('src/lib/commerce/os-route-boundary.ts');
  assert.equal(allowLocalOsPreview('development','localhost'),true);
  assert.equal(allowLocalOsPreview('development','127.0.0.1'),true);
  assert.equal(allowLocalOsPreview('development','example.com'),false);
  assert.equal(allowLocalOsPreview('production','localhost'),false);
  assert.equal(allowLocalOsPreview('production','kapdamafia.vercel.app'),false);
});
test('product SEO uses canonical URLs, real variant availability and safe JSON-LD', () => {
  const { siteOrigin, productCanonical, productStructuredData, safeJsonLd } = load('src/lib/commerce/seo.ts');
  assert.equal(siteOrigin('http://evil.test'),'https://kapdamafia.vercel.app');
  assert.equal(siteOrigin('https://shop.example'),'https://shop.example');
  assert.equal(siteOrigin('https://user@shop.example'),'https://kapdamafia.vercel.app');
  const product = {slug:'qa-shoes',storeWorld:'shoes',name:'QA shoe',description:'</script><script>alert(1)</script>',
    price:100,variants:[{colorName:'Black',images:[{url:'https://example.com/qa.jpg'}],
      sizes:[{size:'9',stock:0,price:100},{size:'10',stock:2,price:120}]}]};
  const data=productStructuredData(product,'https://shop.example');
  assert.equal(productCanonical(product,'https://shop.example'),'https://shop.example/product/qa-shoes?world=shoes');
  assert.equal(data.offers[0].availability,'https://schema.org/OutOfStock');
  assert.equal(data.offers[1].price,120);
  const encoded=safeJsonLd(data);
  assert.equal(encoded.includes('<'),false);
  assert.deepEqual(JSON.parse(encoded),data);
});
test('shipping coverage requires approval and rejects unsupported or malformed PIN codes', () => {
  const { approvedServiceablePins, shippingForPin } = load('src/lib/commerce/shipping-coverage.ts');
  assert.equal(approvedServiceablePins('110001','false'),null);
  assert.equal(approvedServiceablePins('110001,abc','true'),null);
  const pins=approvedServiceablePins('110001, 121001','true');
  assert.equal(shippingForPin(pins,0,'110001'),0);
  assert.equal(shippingForPin(pins,9900,'121001'),9900);
  assert.equal(shippingForPin(pins,9900,'999999'),null);
  assert.equal(shippingForPin(pins,9900,'11000'),null);
});
test('catalog galleries never show another colour front or back', () => {
  const row=fixture();
  row.variants.push({...row.variants[0],id:'blue',color:'Blue',colorHex:'#0000ff'});
  row.media=[{...row.media[0],colorName:'Black'},
    {...row.media[0],id:'blue-front',url:'https://example.com/blue.jpg',colorName:'Blue'},
    {...row.media[0],id:'generic-back',view:'back'}];
  const [product]=parsePublishedCatalog([row]);
  assert.deepEqual(product.variants[0].images.map(i=>i.id),['m']);
  assert.deepEqual(product.variants[1].images.map(i=>i.id),['blue-front']);
  row.media.pop();row.media.pop();
  assert.throws(()=>parsePublishedCatalog([row]));
});

test('approved apparel and footwear categories map to the public catalog', () => {
  for (const category of ['shirts','overshirts','sweatshirts','trousers','shorts','high-tops','low-tops','lifestyle-shoes']) {
    const row=fixture(); row.category=category;
    if (['high-tops','low-tops','lifestyle-shoes'].includes(category)) row.storeWorld='shoes';
    assert.equal(parsePublishedCatalog([row])[0].category,category);
  }
});
