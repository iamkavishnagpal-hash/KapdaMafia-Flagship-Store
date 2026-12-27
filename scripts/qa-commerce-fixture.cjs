/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test harness. */
const { spawn, execFileSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const artifactDir = process.env.KM_QA_ARTIFACT_DIR || 'artifacts/journey-qa';
fs.mkdirSync(artifactDir, { recursive: true });
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const audit = process.env.KM_AXE_AUDIT === '1' ? require('./axe-journey.cjs').auditPage : null;
const auditResults=[];

const fixture = [{
  id:'00000000-0000-4000-8000-000000000101',slug:'qa-piece',name:'QA garment',description:'Isolated browser test fixture',tagline:'',
  category:'tees',fit:'OVERSIZED',storeWorld:'clothing',
  media:[{id:'qa-image',url:'https://example.com/qa-garment.svg',alt:'Test garment',view:'front',provenance:'OWNED'},
    {id:'qa-back',url:'https://example.com/qa-back.svg',alt:'Test back',view:'back',provenance:'OWNED'}],
  variants:[{id:'00000000-0000-4000-8000-000000000011',size:'M',color:'Black',colorHex:'#000000',pricePaise:150000,available:2}]
}, {
  id:'00000000-0000-4000-8000-000000000102',slug:'qa-shoes',name:'QA sneaker',description:'Isolated browser test fixture',tagline:'',
  category:'sneakers',fit:'REGULAR',storeWorld:'shoes',
  media:[{id:'qa-shoes-image',url:'https://example.com/qa-shoes.svg',alt:'Test sneaker',view:'front',provenance:'OWNED'}],
  variants:[{id:'00000000-0000-4000-8000-000000000012',size:'9',color:'Black',colorHex:'#000000',pricePaise:250000,available:2}]
}];
let campaignEnabled = false;
let budgetAllowed = true;
const server = http.createServer((req,res) => {
  res.setHeader('Content-Type','application/json');
  if (req.url === '/auth/v1/user') {
    const user = req.headers.authorization === 'Bearer qa-owner' ? '00000000-0000-4000-8000-000000000021' :
      req.headers.authorization === 'Bearer qa-other' ? '00000000-0000-4000-8000-000000000022' : null;
    if (!user) { res.statusCode=401; return res.end('{}'); }
    return res.end(JSON.stringify({id:user,email:'qa@example.com',email_confirmed_at:'2026-01-01T00:00:00Z'}));
  }
  if (req.url === '/rest/v1/rpc/commerce_customer_track_v1') {
    const allowed = body => body.p_user === '00000000-0000-4000-8000-000000000021' &&
      body.p_order === '00000000-0000-4000-8000-000000000031';
    let body=''; req.on('data',chunk=>{body+=chunk;});
    req.on('end',()=>res.end(JSON.stringify(allowed(JSON.parse(body)) ? {
      orderId:'00000000-0000-4000-8000-000000000031',status:'dispatched',createdAt:'2026-01-01T00:00:00Z',
      total:150000,items:[{title:'QA garment',quantity:1}],shipment:{reference:'QA-SHIP',deliveredAt:null}
    } : null)));
    return;
  }
  if (req.url === '/rest/v1/rpc/commerce_reviews_public_v1') {
    return res.end(JSON.stringify({ count:1, average:4, reviews:[{
      rating:4, body:'Isolated verified review fixture.', createdAt:'2026-01-01T00:00:00Z'
    }] }));
  }
  if (req.url === '/rest/v1/rpc/commerce_review_submit_v1') {
    let body=''; req.on('data',chunk=>{body+=chunk;});
    req.on('end',()=>{
      if (JSON.parse(body).p_user !== '00000000-0000-4000-8000-000000000021') {
        res.statusCode=400; return res.end(JSON.stringify({message:'REVIEW_NOT_ELIGIBLE'}));
      }
      res.statusCode=200; res.end(JSON.stringify({status:'pending'}));
    });
    return;
  }
  if (req.url === '/rest/v1/rpc/commerce_request_permit_v1') {
    let body=''; req.on('data',chunk=>body+=chunk);
    req.on('end',()=>{const input=JSON.parse(body); assert.match(input.p_subject,/^[a-f0-9]{64}$/); res.end(JSON.stringify(budgetAllowed));});
    return;
  }
  const campaign = campaignEnabled ? {headline:'QA editorial campaign',description:'Isolated campaign copy',
    imageUrl:'https://example.com/qa-garment.svg',imageAlt:'Test campaign image',productSlug:'qa-piece'} : null;
  const social = [{id:'qa-social',reelUrl:'https://www.instagram.com/reel/QA123/',
    caption:'QA social edit',imageUrl:'https://example.com/qa-garment.svg',imageAlt:'Test garment',productSlug:'qa-piece'}];
  if (req.url === '/rest/v1/rpc/commerce_storefront_home_v1') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const { p_world } = JSON.parse(body);
      res.end(JSON.stringify({ products:fixture.filter(p=>p.storeWorld===p_world),
        campaign:p_world==='clothing'?campaign:null, social:p_world==='clothing'?social:[] }));
    });
    return;
  }
  if (req.url === '/rest/v1/rpc/commerce_recent_v1') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const { p_ids } = JSON.parse(body);
      res.end(JSON.stringify(p_ids.flatMap(id => fixture.filter(product => product.id === id))));
    });
    return;
  }
  if (req.url === '/rest/v1/rpc/commerce_collection_v1') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const { p_query:q } = JSON.parse(body);
      const visible = fixture.filter(p => !q.world || p.storeWorld === q.world);
      const candidates = visible.filter(p => (!q.category || q.category === 'all' || p.category === q.category) &&
        (!q.q || q.q.toLowerCase().split(/\s+/).every(t => [p.name,p.category,p.fit,p.description,...p.variants.map(v=>v.color)].join(' ').toLowerCase().includes(t))));
      const filtered = candidates.filter(p => (!q.fit || p.fit === q.fit) && p.variants.some(v =>
        (!q.size || v.size === q.size) && (!q.color || v.color === q.color) && (!q.available || v.available > 0)));
      if (q.sort === 'price-low') filtered.sort((a,b)=>a.variants[0].pricePaise-b.variants[0].pricePaise);
      if (q.sort === 'price-high') filtered.sort((a,b)=>b.variants[0].pricePaise-a.variants[0].pricePaise);
      const unique = values => [...new Set(values)].sort();
      const start = (Number(q.page)-1)*24;
      res.end(JSON.stringify({products:filtered.slice(start,start+24),total:filtered.length,
        categories:unique(visible.map(p=>p.category)),sizes:unique(candidates.flatMap(p=>p.variants.map(v=>v.size))),
        colors:unique(candidates.flatMap(p=>p.variants.map(v=>v.color))),fits:unique(candidates.map(p=>p.fit))}));
    });
    return;
  }
  if (req.url === '/rest/v1/rpc/commerce_product_v1') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const { p_slug } = JSON.parse(body);
      res.end(JSON.stringify(fixture.filter(product => product.slug === p_slug)));
    });
    return;
  }
  res.end(JSON.stringify(req.url === '/rest/v1/rpc/commerce_catalog_v1' ? fixture :
    req.url === '/rest/v1/rpc/commerce_home_campaign_v1' ? campaign :
    req.url === '/rest/v1/rpc/commerce_social_features_v1' ? [{id:'qa-social',reelUrl:'https://www.instagram.com/reel/QA123/',
      caption:'QA social edit',imageUrl:'https://example.com/qa-garment.svg',imageAlt:'Test garment',productSlug:'qa-piece'}] : []));
});
const listen = () => new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const close = () => new Promise(resolve => server.close(resolve));
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function main() {
  let child, browser, log = '';
  await listen();
  const port = server.address().port, appPort = Number(process.env.KM_FIXTURE_PORT || 3219), base = 'http://127.0.0.1:' + appPort;
  try {
    child = spawn(process.execPath,[process.env.KM_NEXT_BIN || 'node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(appPort)],{
      env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:'+port,SUPABASE_SERVICE_ROLE_KEY:'local-test-only',
        COMMERCE_CHECKOUT_ENABLED:'false',ENABLE_LOCAL_DESIGN_PREVIEW:'false',COMMERCE_PUBLIC_ORIGIN:base,
        COMMERCE_ABUSE_GUARD_ENABLED:'true',COMMERCE_ABUSE_HMAC_SECRET:'isolated-fixture-secret-0123456789abcdef',
        ...(process.env.KM_QA_ACCOUNT_TRACKING === '1' || process.env.KM_QA_REVIEWS === '1' ? {
          COMMERCE_CUSTOMER_AUTH_ENABLED:'true',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture-anon'
        } : {}),
        COMMERCE_REVALIDATION_SECRET:'isolated-fixture-revalidation-secret-0123456789',
        COMMERCE_STORE_PROFILE_APPROVED:'true',COMMERCE_STORE_ADDRESS:'QA fixture address',
        COMMERCE_STORE_HOURS:'QA fixture hours',COMMERCE_STORE_MAP_URL:'https://www.google.com/maps/place/QA',
        COMMERCE_STORE_PICKUP_APPROVED:'true'},stdio:['ignore','pipe','pipe']
    });
    child.stdout.on('data',x=>log+=x);child.stderr.on('data',x=>log+=x);
    let ready = false;
    for(let i=0;i<90;i++){try{if((await fetch(base+'/collection',{signal:AbortSignal.timeout(30000)})).ok){ready=true;break;}}catch{} await sleep(1000);}
    if(!ready) throw Error('Local app did not start: '+log.slice(-1000));
    if (process.env.KM_QA_ACCOUNT_TRACKING === '1') {
      const orderId='00000000-0000-4000-8000-000000000031';
      const query=(cookie,origin=base,body={orderId})=>fetch(base+'/api/account/order',{
        method:'POST',headers:{origin,'content-type':'application/json',...(cookie?{cookie:'km_customer_access='+cookie}:{})},
        body:JSON.stringify(body)
      });
      assert.equal((await query(null)).status,401);
      assert.equal((await query('qa-owner','https://other.example')).status,403);
      assert.equal((await query('qa-other',base,{orderId,userId:'00000000-0000-4000-8000-000000000021'})).status,404);
      assert.equal((await query('qa-owner',base,{orderId:'bad'})).status,400);
      const response=await query('qa-owner');
      assert.equal(response.status,200);
      assert.equal((await response.json()).data.orderId,orderId);
      console.log('PASS account tracking API authentication, ownership and origin checks');
      return;
    }
    const executablePath=process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
    browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
    if (process.env.KM_QA_REVIEWS === '1') {
      const context=await browser.newContext({viewport:{width:390,height:844}});
      const reviewPage=await context.newPage();
      await reviewPage.goto(base+'/product/qa-piece');
      await reviewPage.getByText('Isolated verified review fixture.').waitFor();
      await reviewPage.getByRole('button',{name:'Write a review'}).click();
      await reviewPage.getByRole('radio',{name:'4'}).check();
      await reviewPage.getByRole('textbox',{name:'Review',exact:true}).fill('A useful review of this test garment.');
      await reviewPage.getByRole('button',{name:'Submit review'}).click();
      await reviewPage.getByRole('link',{name:/Sign in/}).waitFor();
      await context.addCookies([{name:'km_customer_access',value:'qa-other',url:base}]);
      await reviewPage.getByRole('button',{name:'Submit review'}).click();
      await reviewPage.getByText(/Only customers with a delivered/).waitFor();
      await context.addCookies([{name:'km_customer_access',value:'qa-owner',url:base}]);
      await reviewPage.getByRole('button',{name:'Submit review'}).click();
      await reviewPage.getByText('Review submitted for moderation.').waitFor();
      await context.close();
      console.log('PASS isolated verified review display, sign-in, eligibility and submission');
      return;
    }
    if (process.env.KM_QA_SECURITY_ONLY === '1') {
      const check = await browser.newPage({viewport:{width:390,height:844}});
      let release;
      const hydration = new Promise(resolve => { release = resolve; });
      await check.route(/\/_next\/static\/.*\.js(?:\?|$)/, async route => { await hydration; await route.continue(); });
      await check.goto(base+'/product/qa-piece',{waitUntil:'commit',timeout:90000});
      await check.getByRole('button',{name:'M',exact:true}).waitFor({state:'attached',timeout:60000});
      assert.equal(await check.getByRole('button',{name:'M',exact:true}).isDisabled(),true);
      release();
      await check.getByRole('button',{name:'M',exact:true}).click({timeout:60000});
      assert.equal(await check.getByRole('button',{name:'Buy now'}).isEnabled(),true);
      await check.unrouteAll({behavior:'wait'});
      for (const [url, name, size] of [['/product/qa-piece','QA garment','M'],['/product/qa-shoes?world=shoes','QA sneaker','9']]) {
        await check.goto(base+url,{waitUntil:'domcontentloaded',timeout:90000});
        await check.getByRole('heading',{name}).waitFor({timeout:60000});
        await check.getByRole('button',{name:size,exact:true}).click({timeout:60000});
        await check.getByRole('button',{name:'Buy now'}).waitFor({timeout:60000});
        assert.equal(await check.getByRole('button',{name:'Buy now'}).isEnabled(),true);
      }
      await check.close();
      console.log('PASS isolated catalog, delayed hydration and product selection');
      return;
    }
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultNavigationTimeout(120000);
    page.setDefaultTimeout(60000);
    await page.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#333"/></svg>'}));
    const gateway=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    gateway.setDefaultNavigationTimeout(120000);
    gateway.setDefaultTimeout(60000);
    await gateway.goto(base);
    if (process.env.KM_SHOWROOM_CONCEPT === 'false') {
      await gateway.getByText('Illustrated store directory').waitFor();
      assert.equal(await gateway.locator('[data-showroom-concept="false"]').count(),1);
      await gateway.setViewportSize({width:1440,height:900});
      await gateway.screenshot({path:path.join(artifactDir,'illustrated-directory-desktop.png')});
      await gateway.setViewportSize({width:390,height:844});
      await gateway.screenshot({path:path.join(artifactDir,'illustrated-directory-mobile.png')});
    }
    await gateway.getByRole('link',{name:/Enter footwear/}).click();
    await gateway.waitForURL('**/store/shoes');
    await gateway.getByRole('heading',{name:/Footwear collection/}).waitFor();
    await gateway.getByRole('button',{name:'Menu'}).click();
    await gateway.locator('summary').filter({hasText:'Stores'}).click();
    await gateway.getByRole('link',{name:/Flagship entrance/}).click();
    await gateway.getByRole('link',{name:/Enter clothing/}).click();
    await gateway.waitForURL('**/store/clothing');
    await gateway.goto(base);
    await gateway.getByRole('heading',{name:/The streetwear rack/i}).waitFor();
    assert.equal(await gateway.getByRole('dialog').count(),0);
    await gateway.getByRole('heading',{name:'Seen in motion'}).waitFor();
    assert.equal(await gateway.getByRole('link',{name:/Watch on Instagram: QA social edit/}).getAttribute('href'),'https://www.instagram.com/reel/QA123/');
    assert.equal(await gateway.getByRole('link',{name:/Shop the piece/}).getAttribute('href'),'/product/qa-piece');
    await gateway.goto(base+'/store/shoes');
    await gateway.getByRole('heading',{name:/Footwear collection/}).waitFor();
    assert.equal(await gateway.getByRole('heading',{name:'Seen in motion'}).count(),0);
    await gateway.goto(base+'/store');
    await gateway.getByRole('heading',{name:'Visit the flagship.'}).waitFor();
    await gateway.getByText('QA fixture address').waitFor();
    assert.equal(await gateway.getByRole('link',{name:/Get directions/}).getAttribute('href'),'https://www.google.com/maps/place/QA');
    await gateway.getByText('Ask about store pickup.').waitFor();
    await gateway.goto(base+'/product/qa-shoes');
    await gateway.waitForURL('**/product/qa-shoes?world=shoes');
    await gateway.getByRole('heading',{name:'QA sneaker'}).waitFor();
    const structured=JSON.parse(await gateway.locator('script[type="application/ld+json"]').textContent());
    assert.equal(structured.name,'QA sneaker');
    assert.ok(structured.url.endsWith('/product/qa-shoes?world=shoes'));
    assert.equal(structured.offers[0].availability,'https://schema.org/InStock');
    await gateway.getByRole('button',{name:'9',exact:true}).click();
    await gateway.getByRole('button',{name:'Add to bag'}).click();
    await gateway.getByRole('button',{name:'Menu'}).click();
    await gateway.locator('summary').filter({hasText:'Stores'}).click();
    await gateway.getByRole('link',{name:/Kapda Mafia Clothing/}).click();
    await gateway.waitForURL('**/store/clothing');
    assert.equal(await gateway.getByRole('dialog').count(),0);
    await gateway.getByRole('link',{name:'Bag (1)'}).waitFor();
    await gateway.close();
    const searchPage=await browser.newPage({viewport:{width:390,height:844}});
    await searchPage.goto(base+'/collection?world=clothing');
    const collectionTrail=searchPage.getByRole('navigation',{name:'Store breadcrumb'});
    assert.equal(await collectionTrail.getByText('Collection',{exact:true}).getAttribute('aria-current'),'page');
    assert.equal(await collectionTrail.getByRole('link',{name:'Kapda Mafia'}).getAttribute('href'),'/store/clothing');
    const search=searchPage.getByRole('combobox',{name:'Search collection'});
    await search.fill('QA garment');
    await searchPage.getByRole('option',{name:'QA garment'}).waitFor();
    if (audit) await audit(searchPage,'mobile search suggestions',auditResults);
    if (process.env.KM_QA_QUICK === '1') await searchPage.screenshot({path:path.join(artifactDir,'search-suggestions-mobile.png')});
    await search.press('ArrowDown');
    await searchPage.locator('[role=option][aria-selected=true]').waitFor();
    await search.press('Enter');
    await searchPage.waitForURL('**/product/qa-piece',{timeout:120000,waitUntil:'domcontentloaded'});
    await searchPage.close();
    const comparePage=await browser.newPage({viewport:{width:390,height:844}});
    await comparePage.goto(base+'/collection');
    await comparePage.getByRole('button',{name:'Compare QA garment'}).click();
    await comparePage.getByRole('button',{name:'Compare QA sneaker'}).click();
    await comparePage.getByRole('link',{name:/Compare pieces/}).click();
    await comparePage.getByRole('heading',{name:'Compare pieces'}).waitFor();
    await comparePage.getByRole('heading',{name:'QA garment'}).waitFor();
    await comparePage.getByRole('heading',{name:'QA sneaker'}).waitFor();
    if (audit) await audit(comparePage,'mobile populated comparison',auditResults);
    assert.equal(await comparePage.getByText('₹1,500',{exact:true}).count(),1);
    if (process.env.KM_QA_QUICK === '1') await comparePage.screenshot({path:path.join(artifactDir,'compare-mobile.png')});
    await comparePage.getByRole('button',{name:'Remove QA garment'}).click();
    await comparePage.getByRole('heading',{name:'QA garment'}).waitFor({state:'detached'});
    await comparePage.getByRole('button',{name:'Clear comparison'}).click();
    await comparePage.getByText(/No pieces selected/).waitFor();
    await comparePage.close();
    const bagPage=await browser.newPage({viewport:{width:390,height:844}});
    await bagPage.goto(base+'/product/qa-piece');
    await bagPage.getByRole('button',{name:'M',exact:true}).click();
    await bagPage.getByRole('button',{name:'Add to bag'}).click();
    let reviewedPrice=1600;
    await bagPage.route('**/api/commerce/catalog-items?*',async route=>{
      const response=await route.fetch();
      const body=await response.json();
      for (const product of body.products) for (const variant of product.variants)
        for (const size of variant.sizes) size.price=reviewedPrice;
      return route.fulfill({response,json:body});
    });
    await bagPage.goto(base+'/cart');
    await bagPage.getByText(/Prices have changed/).waitFor();
    if (audit) await audit(bagPage,'mobile bag price change',auditResults);
    assert.equal(await bagPage.getByRole('link',{name:/Continue to checkout/}).count(),0);
    await bagPage.getByRole('button',{name:'Accept current prices'}).click();
    await bagPage.getByRole('link',{name:/Continue to checkout/}).first().waitFor();
    await bagPage.getByRole('button',{name:'Increase quantity for QA garment'}).click();
    await bagPage.getByRole('button',{name:'Increase quantity for QA garment'}).click();
    await bagPage.getByText(/Some sizes are unavailable/).waitFor();
    assert.equal(await bagPage.getByRole('link',{name:/Continue to checkout/}).count(),0);
    await bagPage.getByRole('button',{name:'Decrease quantity for QA garment'}).click();
    await bagPage.getByRole('link',{name:/Continue to checkout/}).first().waitFor();
    reviewedPrice=1700;
    await bagPage.goto(base+'/bella');
    await bagPage.getByRole('main').getByRole('button',{name:'Ask Bella'}).click();
    await bagPage.getByRole('button',{name:'Review my bag'}).click();
    await bagPage.getByText('₹1,700 each',{exact:true}).waitFor();
    await bagPage.getByText('Some prices changed. Review your bag before checkout.').waitFor();
    await bagPage.getByRole('button',{name:'Close Ask Bella'}).click();
    await bagPage.goto(base+'/cart');
    await bagPage.getByText(/Prices have changed/).waitFor();
    await bagPage.close();
    const galleryPage=await browser.newPage({viewport:{width:1440,height:900}});
    await galleryPage.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#66584a"/></svg>'}));
    await galleryPage.goto(base+'/product/qa-piece');
    const productTrail=galleryPage.getByRole('navigation',{name:'Store breadcrumb'});
    assert.equal(await productTrail.getByRole('link',{name:'T-shirts'}).getAttribute('href'),'/collection?world=clothing&category=tees');
    assert.equal(await productTrail.getByText('QA garment',{exact:true}).getAttribute('aria-current'),'page');
    assert.equal(await galleryPage.getByRole('dialog',{name:'Enlarged product photograph',includeHidden:true}).locator('img').count(),0);
    const backTile=galleryPage.getByRole('button',{name:'Enlarge back photograph'});
    await backTile.waitFor();
    await backTile.click();
    const galleryDialog=galleryPage.getByRole('dialog',{name:'Enlarged product photograph'});
    await galleryDialog.waitFor();
    await galleryDialog.locator('img').waitFor();
    await galleryPage.keyboard.press('Escape');
    await galleryPage.getByRole('dialog',{name:'Enlarged product photograph',includeHidden:true}).locator('img').waitFor({state:'detached'});
    assert.equal(await galleryPage.getByRole('dialog',{name:'Enlarged product photograph',includeHidden:true}).locator('img').count(),0);
    assert.equal(await backTile.evaluate(el=>el===document.activeElement),true);
    await galleryPage.setViewportSize({width:390,height:844});
    await galleryPage.getByRole('button',{name:'Show front photograph'}).click();
    await galleryPage.getByRole('button',{name:'Enlarge',exact:false}).waitFor();
    await galleryPage.close();
    const brokenCard=await browser.newPage();
    await brokenCard.route('https://example.com/**',route=>route.abort());
    await brokenCard.goto(base+'/collection?world=clothing');
    await brokenCard.getByRole('link',{name:'QA garment'}).scrollIntoViewIfNeeded();
    try { await brokenCard.getByText('Image unavailable',{exact:true}).first().waitFor({timeout:8000}); }
    catch { throw Error('Card fallback missing: '+JSON.stringify(await brokenCard.locator('article img').evaluateAll(
      images=>images.map(i=>({src:i.getAttribute('src'),complete:i.complete,width:i.naturalWidth}))))); }
    await brokenCard.getByRole('link',{name:'QA garment'}).click();
    await brokenCard.getByRole('heading',{name:'QA garment'}).waitFor();
    await brokenCard.close();
    const prepaid=await browser.newPage();
    await prepaid.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"/>'}));
    await prepaid.route('https://checkout.razorpay.com/**',route=>route.fulfill({contentType:'application/javascript',body:
      "window.Razorpay=class {constructor(o){this.o=o} on(){} open(){this.o.handler({razorpay_payment_id:'pay_QA',razorpay_signature:'test-signature'})}};"}));
    await prepaid.route('**/api/commerce/shipping-quote',route=>route.fulfill({json:{shippingPaise:0}}));
    await prepaid.route('**/api/commerce/checkout',route=>route.fulfill({json:{enabled:true,shippingPaise:0,methods:['cod','razorpay-test']}}));
    let prepaidInput, callbackInput;
    await prepaid.route('**/api/commerce/prepaid',route=>{
      prepaidInput=route.request().postDataJSON();
      return route.fulfill({json:{data:{orderId:'00000000-0000-4000-8000-000000000001',providerOrderId:'order_QA',amount:150000,keyId:'rzp_test_QA'}}});
    });
    await prepaid.route('**/api/commerce/prepaid/callback',route=>{
      callbackInput=route.request().postDataJSON();
      return route.fulfill({json:{data:{state:'captured'}}});
    });
    await prepaid.goto(base+'/product/qa-piece');
    await prepaid.getByRole('button',{name:'M',exact:true}).click();
    await prepaid.getByRole('button',{name:'Add to bag'}).click();
    await prepaid.goto(base+'/checkout');
    await prepaid.getByRole('link',{name:/Back to bag/}).waitFor();
    assert.equal(await prepaid.getByRole('button',{name:/Ask Bella/}).count(),0);
    assert.equal(await prepaid.getByRole('navigation',{name:'Quick shopping navigation'}).count(),0);
    assert.equal(await prepaid.getByRole('button',{name:'Menu',exact:true}).count(),0);
    if (process.env.KM_QA_QUICK === '1') {
      if (process.env.KM_MOBILE_REVIEW === '1') {
        const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
        await mobile.route('https://example.com/**',route=>route.fulfill({path:path.resolve('public/media/product-tee.png'),contentType:'image/png'}));
        for (const [route,name] of [['/store/clothing','clothing'],['/store/shoes','shoes'],['/collection','collection'],
          ['/product/qa-piece','product'],['/cart','bag'],['/checkout','checkout'],['/track-order','tracking']]) {
          await mobile.goto(base+route);
          await mobile.waitForLoadState('networkidle');
          const dimensions=await mobile.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
          assert.ok(dimensions.scrollWidth<=dimensions.width, name+' horizontal overflow');
          await mobile.screenshot({path:path.join(artifactDir,'mobile-review-'+name+'.png')});
        }
        const headers=await mobile.goto(base+'/store/clothing');
        assert.equal(headers.headers()['x-content-type-options'],'nosniff');
        const denied=await mobile.request.post(base+'/api/commerce/track',{headers:{Origin:'https://untrusted.example'},data:{}});
        assert.equal(denied.status(),403);
        budgetAllowed=false;
        try {
          const limited=await mobile.request.post(base+'/api/commerce/track',{headers:{Origin:base},
            data:{orderId:'00000000-0000-4000-8000-000000000001',trackingToken:'a'.repeat(64)}});
          assert.equal(limited.status(),429);
          assert.equal(limited.headers()['retry-after'],'60');
        } finally { budgetAllowed=true; }
        const payload='{}', timestamp=String(Math.floor(Date.now()/1000));
        const signature=require('node:crypto').createHmac('sha256','isolated-fixture-revalidation-secret-0123456789')
          .update(timestamp+'.'+payload).digest('hex');
        const revalidate=base+'/api/commerce/catalog-revalidate';
        assert.equal((await mobile.request.post(revalidate,{data:payload})).status(),403);
        assert.equal((await mobile.request.post(revalidate,{headers:{'x-commerce-timestamp':timestamp,'x-commerce-signature':signature},data:payload})).status(),200);
        await mobile.close();
        console.log('PASS mobile journey viewport review');
      }
      if (process.env.KM_LOAD_BENCH === '1') {
        const urls=['/store/clothing','/collection?world=clothing','/product/qa-piece'];
        for(const url of urls) assert.equal((await fetch(base+url)).status,200);
        const timings=[], errors=[], started=Date.now();
        const journey=async()=>{
          for(const url of urls) {
            const t=performance.now();
            try {const response=await fetch(base+url); await response.arrayBuffer();
              if(!response.ok) errors.push(response.status);
            } catch { errors.push('network'); }
            timings.push(performance.now()-t);
          }
        };
        const batches=[];
        for(let second=0;second<10;second++) {
          batches.push(...Array.from({length:6},journey));
          await sleep(1000);
        }
        await Promise.all(batches);
        timings.sort((a,b)=>a-b);
        console.log('LOCAL_LOAD',JSON.stringify({journeys:60,requests:timings.length,elapsedMs:Date.now()-started,
          p95ms:Math.round(timings[Math.floor(timings.length*.95)]),errors:errors.length}));
        assert.equal(errors.length,0,'Local load errors');
      }
      if (process.env.KM_SCROLL_BENCH === '1') {
        for (const width of [390,1440]) {
          const scrollPage=await browser.newPage({viewport:{width,height:900}});
          await scrollPage.goto(base+'/store/clothing');
          await scrollPage.waitForLoadState('networkidle');
          assert.equal(await scrollPage.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
          await scrollPage.evaluate(()=>{
            window.scrollFrames=[];
            window.scrollSampling=true;
            let last=performance.now();
            const frame=now=>{ if(!window.scrollSampling)return; window.scrollFrames.push(now-last); last=now; requestAnimationFrame(frame); };
            requestAnimationFrame(frame);
          });
          await scrollPage.mouse.move(width/2,400);
          for(let i=0;i<12;i++){ await scrollPage.mouse.wheel(0,180); await sleep(50); }
          const sample=await scrollPage.evaluate(()=>{
            window.scrollSampling=false;
            const frames=window.scrollFrames.sort((a,b)=>a-b);
            return {scrollY:scrollY,frames:frames.length,p95ms:Math.round(frames[Math.floor(frames.length*.95)] || 0)};
          });
          assert.ok(sample.scrollY>0,'Native scrolling must move the viewport');
          console.log('SCROLL',width,JSON.stringify(sample));
          await scrollPage.close();
        }
      }
      if (audit) {
        await prepaid.getByLabel('Full name').waitFor();
        await audit(prepaid,'checkout form',auditResults);
      }
      if (audit) {
        const focusPage=await browser.newPage({viewport:{width:390,height:844}});
        for (const route of ['/store/clothing','/store/shoes','/collection','/product/qa-piece','/cart','/checkout','/track-order','/compare']) {
          await focusPage.goto(base+route);
          await focusPage.waitForLoadState('networkidle');
          await audit(focusPage,'mobile '+route,auditResults);
        }
        await focusPage.close();
        if (auditResults.length) throw Error('Axe violations: '+JSON.stringify(auditResults));
        console.log('PASS focused mobile axe checks');
      }
      await prepaid.setViewportSize({width:390,height:844});
      await prepaid.getByLabel('Full name').waitFor();
      await prepaid.screenshot({path:path.join(artifactDir,'checkout-shell-mobile.png'),fullPage:true});
      await prepaid.setViewportSize({width:1440,height:900});
      await prepaid.screenshot({path:path.join(artifactDir,'checkout-shell-desktop.png'),fullPage:true});
      await prepaid.route('https://example.com/**',route=>route.abort());
      await prepaid.reload();
      try { await prepaid.locator('[data-image-unavailable]:visible').first().waitFor({timeout:15000}); }
      catch (error) {
        console.error('Checkout media state',await prepaid.locator('body').innerText(),
          await prepaid.locator('img').evaluateAll(images=>images.map(i=>({src:i.getAttribute('src'),complete:i.complete,width:i.naturalWidth}))));
        throw error;
      }
      console.log('PASS checkout shell and failed product media');
      return;
    }
    await prepaid.getByLabel('Razorpay test payment').check();
    await prepaid.getByLabel('Full name').fill('QA Customer');
    await prepaid.getByLabel('Phone number').fill('9876543210');
    await prepaid.getByLabel('Street address').fill('Test address');
    await prepaid.getByLabel('City',{exact:true}).fill('Test city');
    await prepaid.getByLabel('State',{exact:true}).fill('Test state');
    await prepaid.getByLabel('PIN code').fill('110001');
    await prepaid.getByRole('button',{name:'Review order'}).click();
    await prepaid.getByRole('heading',{name:'Review your order'}).waitFor();
    await prepaid.getByRole('button',{name:'Continue to test payment'}).click();
    await prepaid.getByRole('heading',{name:'Order received'}).waitFor();
    assert.equal(prepaidInput.method,'razorpay-test');
    assert.equal(callbackInput.key,prepaidInput.key);
    await prepaid.close();
    const buy=await browser.newPage({viewport:{width:390,height:844}});
    buy.setDefaultNavigationTimeout(120000);
    await buy.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="750" viewBox="0 0 600 750"><rect width="600" height="750" fill="#d6d1c7"/><path d="M210 170 L145 192 70 286 148 343 192 285 192 560 408 560 408 285 452 343 530 286 455 192 390 170 Q300 225 210 170Z" fill="#303030" stroke="#191919" stroke-width="4"/><text x="300" y="670" text-anchor="middle" fill="#222" font-family="Arial" font-size="16">QA illustration · not a product photo</text></svg>'}));
    await buy.route('**/api/commerce/shipping-quote',route=>route.fulfill({json:{shippingPaise:0}}));
    const buyRequests=[];
    await buy.route('**/api/commerce/checkout',route=>{
      if(route.request().method()==='GET') return route.fulfill({json:{enabled:true,methods:['cod']}});
      buyRequests.push(route.request().postDataJSON());
      return buyRequests.length===1 ? route.abort('failed') :
        route.fulfill({status:201,json:{data:{orderId:'00000000-0000-4000-8000-000000000001'}}});
    });
    await buy.route('**/api/commerce/checkout/recover',route=>route.fulfill({json:{data:null}}));
    await buy.goto(base+'/product/qa-piece');
    await buy.getByRole('heading',{name:'QA garment'}).waitFor();
    await buy.locator('[aria-label="Product photographs"] img').first().evaluate(img=>img.decode());
    await buy.screenshot({path:path.join(artifactDir,'product-fixture-mobile.png'),fullPage:true});
    await buy.setViewportSize({width:1440,height:900});
    await buy.screenshot({path:path.join(artifactDir,'product-fixture-desktop.png'),fullPage:true});
    await buy.setViewportSize({width:390,height:844});
    if (process.env.KM_QA_CAPTURE_ONLY === '1') { await buy.close(); return; }
    await buy.getByRole('button',{name:'M',exact:true}).click();
    await buy.getByRole('button',{name:'Add to bag'}).click();
    await buy.goto(base+'/product/qa-shoes?world=shoes',{waitUntil:'domcontentloaded'});
    await buy.getByRole('heading',{name:'QA sneaker'}).waitFor({timeout:60000});
    await buy.getByRole('button',{name:'9',exact:true}).click({timeout:60000});
    await buy.getByRole('button',{name:'Buy now'}).click();
    await buy.waitForURL('**/checkout?buy=1');
    async function fillBuy() {
      await buy.getByLabel('Full name').fill('QA Customer');
      await buy.getByLabel('Phone number').fill('9876543210');
      await buy.getByLabel('Street address').fill('Test address');
      await buy.getByLabel('City',{exact:true}).fill('Test city');
      await buy.getByLabel('State',{exact:true}).fill('Test state');
      await buy.getByLabel('PIN code').fill('110001');
    }
    await fillBuy();
    await buy.getByRole('button',{name:'Review order'}).click();
    await buy.getByRole('button',{name:'Place order'}).click();
    await buy.getByRole('alert').getByText(/Connection interrupted/).waitFor();
    assert.equal(await buy.evaluate(()=>JSON.parse(sessionStorage.getItem('km_checkout_recovery')).mode),'buy');
    await buy.reload();
    await buy.getByText(/Resume the interrupted checkout/).waitFor();
    await fillBuy();
    await buy.getByRole('button',{name:'Review order'}).click();
    await buy.getByRole('button',{name:'Place order'}).click();
    await buy.getByRole('heading',{name:'Order received'}).waitFor();
    await buy.waitForFunction(()=>document.activeElement?.textContent==='Order received');
    assert.equal(await buy.getByText('View private reference',{exact:true}).isVisible(),true);
    assert.equal(await buy.getByText('View private reference',{exact:true}).evaluate(el=>el.parentElement.open),false);
    await buy.screenshot({path:path.join(artifactDir,'confirmation-fixture-mobile.png')});
    const referenceDownload = buy.waitForEvent('download');
    await buy.getByRole('button',{name:'Download order details'}).click();
    const file = await referenceDownload;
    const contents = fs.readFileSync(await file.path(),'utf8');
    assert.ok(contents.includes('Order ID:') && contents.includes(buyRequests[0].trackingToken));
    await buy.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
    await buy.getByRole('button',{name:'Copy order details'}).click();
    await buy.getByRole('status').filter({hasText:'Select and copy the order details below.'}).waitFor();
    assert.ok((await buy.getByRole('textbox',{name:'Order details'}).inputValue()).includes(buyRequests[0].trackingToken));

    assert.deepEqual(buyRequests[0],buyRequests[1]);
    assert.deepEqual(buyRequests[1].items,[{variantId:'00000000-0000-4000-8000-000000000012',quantity:1}]);
    await buy.goto(base+'/cart');
    await buy.getByRole('heading',{name:'QA garment'}).waitFor();
    await buy.close();
    const cards=await browser.newPage({viewport:{width:390,height:844}});
    cards.setDefaultNavigationTimeout(120000);
    await cards.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"/>'}));
    await cards.goto(base+'/collection?world=clothing');
    await cards.getByRole('button',{name:'Save QA garment to wishlist'}).click();
    await cards.getByRole('button',{name:'Remove QA garment from wishlist'}).waitFor();
    await cards.getByRole('button',{name:'Quick add QA garment, Black, size M'}).click();
    await cards.getByRole('link',{name:'View bag'}).click();
    await cards.getByRole('heading',{name:'QA garment'}).waitFor();
    await cards.getByRole('button',{name:'Save for later'}).click();
    await cards.getByRole('heading',{name:'Saved for later'}).waitFor();
    await cards.getByRole('heading',{name:'Nothing in your bag yet'}).waitFor();
    await cards.reload();
    await cards.route('**/api/commerce/catalog-items?ids=*',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
    await cards.getByRole('button',{name:'Move to bag'}).click();
    await cards.getByText(/Could not check current availability/).waitFor();
    await cards.getByRole('heading',{name:'Saved for later'}).waitFor();
    await cards.unroute('**/api/commerce/catalog-items?ids=*');
    await cards.getByRole('button',{name:'Move to bag'}).click();
    await cards.getByText('QA garment moved to your bag.').waitFor();
    await cards.getByRole('heading',{name:'QA garment'}).waitFor();
    assert.equal(await cards.getByRole('heading',{name:'Saved for later'}).count(),0);
    await cards.goto(base+'/product/qa-piece');
    await cards.getByRole('button',{name:'Saved to wishlist'}).waitFor();
    await cards.close();
    const account=await browser.newPage({viewport:{width:320,height:844}});
    const accountId='00000000-0000-4000-8000-000000000021';
    let signedIn=false;
    const accountData={name:'',size:'',wishlist:[],addresses:[],orders:[{id:'00000000-0000-4000-8000-000000000031',status:'dispatched',total:150000,items:[{title:'QA garment',quantity:1}]}]};
    await account.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"/>'}));
    await account.route('**/api/account/session',route=>{
      const body=route.request().postDataJSON();
      if(body.action==='login') signedIn=true;
      if(body.action==='logout') signedIn=false;
      return route.fulfill({json:signedIn?{signedIn:true,id:accountId,email:'qa@example.com',signup:false}:{signedIn:false,signup:false}});
    });
    await account.route('**/api/account/order',route=>{
      assert.deepEqual(route.request().postDataJSON(),{orderId:accountData.orders[0].id});
      return route.fulfill({json:{data:{orderId:accountData.orders[0].id,status:'dispatched',
        createdAt:'2026-01-01T00:00:00Z',total:150000,items:[{title:'QA garment',quantity:1}],
        shipment:{reference:'QA-SHIP',deliveredAt:null}}}});
    });
    await account.route('**/api/account',route=>{
      const body=route.request().postDataJSON();
      assert.equal(body.userId,accountId);
      if(body.action==='profile') Object.assign(accountData,body.data);
      if(body.action==='wishlist_set') {
        const {id,saved}=body.data;
        accountData.wishlist=saved?[...new Set([...accountData.wishlist,id])]:accountData.wishlist.filter(v=>v!==id);
      }
      return route.fulfill({json:{data:accountData}});
    });
    await account.goto(base+'/account',{waitUntil:'domcontentloaded',timeout:90000});
    await account.getByLabel('Email').fill('qa@example.com');
    await account.getByLabel('Password').fill('test-password-only');
    await account.getByRole('button',{name:'Sign in'}).click();
    await account.getByLabel('Display name').fill('QA customer');
    await account.getByLabel('Preferred size').fill('M');
    await account.getByRole('button',{name:'Save profile'}).click();
    await account.getByText('Account updated.').waitFor();
    await account.goto(base+'/product/qa-piece');
    const synced=account.waitForResponse(r=>r.url().endsWith('/api/account'));
    await account.getByRole('button',{name:'Save to wishlist'}).click();
    await synced;
    await account.goto(base+'/account',{waitUntil:'domcontentloaded',timeout:90000});
    await account.getByText('1 saved pieces').waitFor();
    await account.getByRole('button',{name:/View tracking for order/}).click();
    await account.getByText('Reference: QA-SHIP').waitFor();
    await account.getByRole('button',{name:/Hide tracking for order/}).click();
    assert.equal(await account.getByText('Reference: QA-SHIP').count(),0);
    const accountWidth=await account.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.ok(accountWidth[0]<=accountWidth[1]);
    await account.getByRole('button',{name:'Sign out'}).click();
    await account.getByRole('button',{name:'Sign in'}).waitFor();
    await account.close();


    await page.goto(base+'/collection');
    await page.evaluate(()=>{localStorage.setItem('km_preferred_store','clothing');sessionStorage.setItem('km_gateway_completed','true');});
    await page.goto(base+'/store/clothing');
    await page.getByRole('heading',{name:'Shop by category'}).waitFor();
    campaignEnabled=true;
    await page.goto(base+'/store/clothing');
    await page.getByRole('heading',{name:'QA editorial campaign'}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Explore the piece'}).getAttribute('href'),'/product/qa-piece');
    await page.getByRole('img',{name:'Test campaign image'}).waitFor();
    campaignEnabled=false;
    await page.goto(base+'/store/clothing');
    await page.getByRole('heading',{name:'Shop by category'}).waitFor();
    await page.getByRole('link',{name:'T-shirts'}).click();
    await page.waitForURL('**/collection?world=clothing&category=tees');
    await page.goto(base+'/collection?world=clothing&q=black+tees');
    await page.getByText('Refine products').click();
    const filtersDialog=page.getByRole('dialog',{name:'Filter collection'});
    await filtersDialog.waitFor();
    if(audit) await audit(page,'collection filter mobile',auditResults);
    await page.screenshot({path:path.join(artifactDir,'collection-refine-mobile.png')});
    await page.keyboard.press('Escape');
    await filtersDialog.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Refine products'));
    assert.equal(await filtersDialog.count(),0);
    assert.equal(await page.getByRole('button',{name:/Refine products/}).evaluate(el=>el===document.activeElement),true);
    await page.getByRole('button',{name:/Refine products/}).click();
    await page.getByLabel('Size',{exact:true}).selectOption('M');
    await page.getByLabel('Colour',{exact:true}).selectOption('Black');
    await page.getByLabel('In stock only').check();
    await page.getByRole('button',{name:'Apply filters'}).click();
    await page.waitForURL('**/collection?**available=1');
    assert.ok(page.url().includes('world=clothing'));
    const back=page.getByRole('button',{name:'Back view of QA garment'});
    await back.click();
    assert.equal(await back.getAttribute('aria-pressed'),'true');
    await back.click();
    await page.getByRole('link',{name:/QA garment/}).click();
    await page.getByRole('heading',{name:'QA garment'}).waitFor();
    await page.getByRole('button',{name:'M',exact:true}).click();
    await page.getByRole('button',{name:'Save to wishlist'}).click();
    await page.goto(base+'/wishlist');
    await page.getByRole('heading',{name:'QA garment'}).waitFor();
    await page.goto(base+'/support?topic=product&product=qa-piece');
    await page.getByText('I have a question about QA garment.').waitFor();
    await page.goto(base+'/product/qa-piece');
    await page.getByRole('button',{name:'M',exact:true}).click();
    await page.getByRole('button',{name:'Add to bag'}).click();
    await page.getByRole('link',{name:/View bag/}).click();
    await page.getByRole('heading',{name:'Your bag'}).waitFor();
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('heading',{name:'QA garment'}).waitFor();
    await page.getByRole('link',{name:'Continue to checkout'}).click();
    await page.getByText(/Checkout is currently unavailable/).waitFor();
    const summary=page.getByRole('complementary',{name:'Order summary'});
    await summary.locator('summary').click();
    const expandedSummary=summary.locator('details');
    await expandedSummary.getByText('QA garment',{exact:true}).waitFor();
    await expandedSummary.getByText('Size M · Qty 1').waitFor();
    await expandedSummary.getByRole('link',{name:'Edit bag'}).waitFor();
    await page.route('**/api/commerce/shipping-quote',route=>route.request().postDataJSON().pincode==='999999'
      ? route.fulfill({status:422,json:{error:'PIN_NOT_SERVICEABLE'}}) : route.fulfill({json:{shippingPaise:10000}}));
    const submitted=[];
    await page.route('**/api/commerce/checkout',async route=>{
      if(route.request().method()==='GET') return route.fulfill({json:{enabled:true,shippingPaise:10000,methods:['cod']}});
      submitted.push(route.request().postDataJSON());
      if(submitted.length===1) return route.fulfill({status:409,json:{error:'PRICE_CHANGED'}});
      if(submitted.length===2) return route.abort('failed');
      return route.fulfill({status:201,json:{data:{orderId:'00000000-0000-4000-8000-000000000001'}}});
    });
    await page.reload({waitUntil:'networkidle'});
    await page.getByLabel('Full name').fill('QA Customer');
    await page.getByLabel('Phone number').fill('9876543210');
    await page.getByLabel('Street address').fill('Test address');
    await page.getByLabel('City',{exact:true}).fill('Test city');
    await page.getByLabel('State',{exact:true}).fill('Test state');
    await page.getByLabel('PIN code').fill('110001');
    await page.getByLabel('PIN code').fill('999999');
    await page.getByText('Delivery is unavailable for this PIN code.').waitFor();
    assert.equal(await page.getByRole('button',{name:'Review order'}).isDisabled(),true);
    await page.getByLabel('PIN code').fill('110001');
    await page.getByText('Delivery available.').waitFor();
    if(audit) await audit(page,'checkout enabled mobile',auditResults);
    await page.screenshot({path:path.join(artifactDir,'checkout-fixture-mobile.png'),fullPage:true});
    await page.setViewportSize({width:1440,height:900});
    await page.screenshot({path:path.join(artifactDir,'checkout-fixture-desktop.png'),fullPage:true});
    await page.getByRole('button',{name:'Review order'}).click();
    await page.getByRole('heading',{name:'Review your order'}).waitFor();
    if(audit) await audit(page,'checkout review desktop',auditResults);
    await page.getByRole('button',{name:'Edit delivery or payment'}).click();
    assert.equal(await page.getByLabel('Full name').inputValue(),'QA Customer');
    await page.getByRole('button',{name:'Review order'}).click();
    await page.getByRole('button',{name:'Place order'}).click();
    await page.getByRole('alert').getByText(/Pricing changed/).waitFor();
    await page.getByRole('button',{name:'Place order'}).click();
    await page.getByRole('alert').getByText(/Connection interrupted/).waitFor();
    await page.waitForFunction(()=>!!sessionStorage.getItem('km_checkout_recovery'));
    await page.route('**/api/commerce/checkout/recover',route=>route.fulfill({json:{data:null}}));
    await page.reload({waitUntil:'networkidle'});
    await page.getByText(/Resume the interrupted checkout/).waitFor().catch(async error => {
      console.error('Recovery diagnostic', await page.locator('body').innerText(), await page.evaluate(()=>sessionStorage.getItem('km_checkout_recovery')));
      throw error;
    });
    await page.getByLabel('Full name').fill('QA Customer');
    await page.getByLabel('Phone number').fill('9876543210');
    await page.getByLabel('Street address').fill('Test address');
    await page.getByLabel('City',{exact:true}).fill('Test city');
    await page.getByLabel('State',{exact:true}).fill('Test state');
    await page.getByLabel('PIN code').fill('110001');
    await page.getByRole('button',{name:'Review order'}).click();
    await page.getByRole('button',{name:'Place order'}).click();
    await page.getByRole('heading',{name:'Order received'}).waitFor();
    assert.equal(submitted.length,3);
    assert.deepEqual(submitted[1],submitted[2]);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('km_checkout_recovery')),null);
    assert.equal(submitted[2].expectedPaise,160000);
    await page.evaluate(entry=>sessionStorage.setItem('km_checkout_recovery',JSON.stringify({
      key:entry.key,trackingToken:entry.trackingToken,items:entry.items,expectedPaise:entry.expectedPaise
    })),submitted[1]);
    await page.unroute('**/api/commerce/checkout/recover');
    await page.route('**/api/commerce/checkout/recover',route=>route.fulfill({json:{data:{
      orderId:'00000000-0000-4000-8000-000000000001',status:'pending'}}}));
    await page.goto(base+'/checkout');
    await page.getByText(/previous checkout was recovered/).waitFor();
    await page.getByRole('button',{name:'Keep current bag'}).click();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('km_checkout_recovery')),null);
    assert.equal(submitted.length,3);
    await page.goto(base+'/collection');
    await page.getByRole('heading',{name:'Recently viewed'}).waitFor();
    await page.getByRole('button',{name:'Clear history'}).click();
    assert.equal(await page.getByRole('heading',{name:'Recently viewed'}).count(),0);
    const orderId='00000000-0000-4000-8000-000000000001';
    await page.route('**/api/commerce/track',route=>route.fulfill({json:{data:{
      orderId,status:'processing',createdAt:'2026-12-26T00:00:00Z',total:150000,
      items:[{title:'QA garment',quantity:1}]
    }}}));
    await page.goto(base+'/track-order');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('Order ID').fill(orderId);
    await page.getByLabel('Private tracking reference').fill('a'.repeat(64));
    await page.getByRole('button',{name:'Find order'}).click();
    try { await page.getByRole('complementary',{name:'Order status'}).waitFor({timeout:10000}); }
    catch (error) { console.error('Tracking UI:',await page.locator('body').innerText()); throw error; }
    await page.getByRole('list',{name:'Order progress'}).getByText('Processing').waitFor();
    const requestBodies=[];
    await page.route('**/api/commerce/customer-request',async route=>{
      const body=route.request().postDataJSON();
      if(body.action==='options') return route.fulfill({json:{data:{kinds:['return','exchange'],
        items:[{id:'00000000-0000-4000-8000-000000000002',title:'QA garment',remaining:1}]}}});
      requestBodies.push(body);
      if(requestBodies.length===1) return route.abort('failed');
      return route.fulfill({status:201,json:{data:{requestId:'00000000-0000-4000-8000-000000000003',status:'requested'}}});
    });
    await page.getByRole('button',{name:'Check eligibility'}).click();
    await page.getByLabel('Request type',{exact:true}).selectOption('exchange');
    await page.getByLabel('Reason',{exact:true}).fill('Size exchange requested');
    await page.getByRole('button',{name:'Submit request'}).click();
    await page.getByText(/Submission could not be confirmed/).waitFor();
    assert.equal(await page.getByLabel('Reason',{exact:true}).isDisabled(),true);
    await page.getByRole('button',{name:'Retry same request'}).click();
    await page.getByText(/Request received/).waitFor();
    assert.equal(requestBodies.length,2);
    assert.deepEqual(requestBodies[0],requestBodies[1]);

    if(audit) await audit(page,'tracking result',auditResults);
    await page.evaluate(()=>sessionStorage.setItem('km_last_order','test'));
    await page.getByRole('button',{name:'Clear private reference'}).click();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('km_last_order')),null);
    const routes=[['/store/clothing','Streetwear'],['/collection','Shop the edit'],['/product/qa-piece','QA garment'],
      ['/cart','Your bag'],['/checkout','Checkout'],['/track-order','Track your order']];
    await page.setViewportSize({width:1440,height:900});
    await page.goto(base+'/store/clothing');
    assert.equal(await page.getByRole('button',{name:'Menu'}).isVisible(),false);
    for (const width of [320,375,390]) {
      await page.setViewportSize({width,height:844});
      const brand=await page.getByRole('link',{name:'Kapda Mafia home'}).boundingBox();
      const bag=await page.getByRole('link',{name:/Bag \(/}).boundingBox();
      assert.ok(brand && bag && Math.abs((brand.y+brand.height/2)-(bag.y+bag.height/2))<12,'Header wraps at '+width);
    }
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Menu'}).click();
    await page.locator('summary').filter({hasText:'Stores'}).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('summary').filter({hasText:'Stores'}).evaluate(el=>el.parentElement.open),false);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('button',{name:'Menu'}).getAttribute('aria-expanded'),'false');
    for(const width of [320,360,390,414,768,1024,1280,1440,1920]){
      await page.setViewportSize({width,height:900});
      for(const [url,title] of routes){
        await page.goto(base+url,{waitUntil:'domcontentloaded'});
        await page.getByRole('heading',{name:new RegExp(title,'i')}).first().waitFor();
        const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
        assert.ok(size.scroll<=size.width,JSON.stringify({url,...size}));
      }
    }
    if(audit) {
      for(const width of [390,1440]) {
        await page.setViewportSize({width,height:900});
        for(const theme of ['dark','light']) {
          await page.goto(base+'/store/clothing');
          await page.waitForLoadState('networkidle');
          if(width <= 600) await page.getByRole('button',{name:'Menu',exact:true}).click();
          const toggle=page.getByRole('button',{name:'Switch to light theme'});
          if(theme==='light' && await toggle.count()) await toggle.click();
          if(theme==='dark' && !await toggle.count()) await page.getByRole('button',{name:'Switch to dark theme'}).click();
          if(width <= 600) await page.getByRole('button',{name:'Close',exact:true}).click();
          for(const [url,title] of routes) {
            await page.goto(base+url,{waitUntil:'domcontentloaded'});
            await page.getByRole('heading',{name:new RegExp(title,'i')}).first().waitFor();
            await page.waitForLoadState('networkidle');
            await audit(page,theme+' '+width+' '+url,auditResults);
          }
        }
      }
      if(auditResults.length) throw Error('Axe violations: '+JSON.stringify(auditResults));
      console.log('PASS axe WCAG A/AA automated checks');
    }
    console.log('PASS isolated shopping journey, checkout retry, tracking response, privacy clearing and 48 actual-route viewport checks');
  } finally {
    if(browser) await Promise.race([browser.close(),sleep(3000)]);
    if(child) {
      if(process.platform==='win32'){try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:5000});}catch{}}
      else child.kill();
    }
    server.closeAllConnections();
    await Promise.race([close(),sleep(1000)]);
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>process.exit(process.exitCode || 0));

