const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.KM_PREVIEW_URL || 'http://127.0.0.1:3434';
if (!['localhost','127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local testing only');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined) });
  try {
    for (const width of [320,390,768,1440,1920]) {
      const context = await browser.newContext({ viewport: { width, height: 850 } });
      await context.addInitScript(() => {
        if (sessionStorage.getItem('qa_seeded')) return;
        const common = { image:'/qa-journey-image.svg',size:'M',quantity:1,category:'tees',price:1000 };
        localStorage.setItem('km_cart_clothing',JSON.stringify([{...common,id:'qa-c',productId:'qa-c',variantId:'qa-vc',name:'QA garment',storeWorld:'clothing'}]));
        localStorage.setItem('km_cart_shoes',JSON.stringify([{...common,id:'qa-s',productId:'qa-s',variantId:'qa-vs',name:'QA footwear',storeWorld:'shoes',size:'9',price:2000}]));
        sessionStorage.setItem('qa_seeded','1');
      });
      await context.route('**/qa-journey-image.svg', r => r.fulfill({ contentType:'image/svg+xml',
        body:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160"><rect width="120" height="160" fill="#ddd"/><text x="15" y="80">QA ONLY</text></svg>' }));
      const page = await context.newPage();
      await page.goto(base+'/cart',{waitUntil:'domcontentloaded'});
      await page.getByRole('heading',{name:'QA garment'}).waitFor();
      assert.equal(await page.getByRole('heading',{name:'QA footwear'}).count(),1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      await page.getByRole('button',{name:'Increase quantity for QA garment'}).click();
      await page.getByRole('button',{name:'Decrease quantity for QA garment'}).click();
      await page.getByRole('article').filter({hasText:'QA footwear'}).getByRole('button',{name:'Remove'}).click();
      await page.getByRole('button',{name:'Cancel'}).click();
      assert.equal(await page.getByRole('heading',{name:'QA footwear'}).count(),1);
      if (width === 390 || width === 1440) await page.screenshot({path:'artifacts/visual-qa/bella-master/bag-fixture-'+width+'.jpg',quality:75});
      await context.close();
    }
    const context = await browser.newContext({ viewport:{width:390,height:850} });
    await context.addInitScript(() => {
      localStorage.setItem('km_cart_clothing',JSON.stringify([{id:'qa',productId:'qa',variantId:'qa-v',name:'QA garment',
        image:'/qa-journey-image.svg',size:'M',quantity:1,category:'tees',price:1000,storeWorld:'clothing'}]));
    });
    await context.route('**/api/commerce/checkout', async route => {
      if (route.request().method() === 'GET') return route.fulfill({json:{enabled:true,methods:['cod','razorpay-test'],shippingPaise:5000}});
      const body = route.request().postDataJSON(); submissions.push(body);
      return route.fulfill({status:submissions.length === 1 ? 503 : 409,json:{error:submissions.length === 1 ? 'UNAVAILABLE' : 'STOCK_UNAVAILABLE'}});
    });
    const submissions = [];
    await context.route('**/api/commerce/shipping-quote', r => r.fulfill({json:{shippingPaise:5000}}));
    await context.route('**/api/commerce/track', r => r.fulfill({json:{data:{orderId:'QA-ORDER',status:'processing',
      createdAt:'2026-01-01T00:00:00Z',total:105000,items:[{title:'QA garment',quantity:1}]}}}));
    const page = await context.newPage();
    await page.goto(base+'/checkout',{waitUntil:'domcontentloaded'});
    await page.getByLabel('Full name').fill('QA Tester');
    await page.getByLabel('Phone number').fill('9999999999');
    await page.getByLabel('Street address').fill('QA address');
    await page.getByLabel('City').fill('Test city');
    await page.getByLabel('State').fill('Test state');
    await page.getByLabel('PIN code').fill('110001');
    await page.getByText('Delivery available.').waitFor();
    await page.screenshot({path:'artifacts/visual-qa/bella-master/checkout-fixture-mobile.jpg',quality:75});
    await page.getByRole('button',{name:'Review order'}).click();
    await page.getByRole('heading',{name:'Review your order'}).waitFor();
    await page.screenshot({path:'artifacts/visual-qa/bella-master/order-review-mobile.jpg',quality:75,fullPage:true});
    await page.getByRole('button',{name:'Place order'}).click();
    await page.getByRole('button',{name:'Retry same order'}).click();
    await page.getByText('A piece is no longer available. Please update your bag.').waitFor();
    assert.equal(submissions.length,2); assert.deepEqual(submissions[0],submissions[1]);
    await page.goto(base+'/track-order',{waitUntil:'domcontentloaded'});
    await page.getByLabel('Order ID').fill('QA-ORDER');
    await page.getByLabel('Private tracking reference').fill('qa-reference');
    await page.getByRole('button',{name:'Find order'}).click();
    await page.getByRole('complementary',{name:'Order status'}).waitFor();
    await page.screenshot({path:'artifacts/visual-qa/bella-master/tracking-fixture-mobile.jpg',quality:75});
    await page.getByRole('button',{name:'Look up another order'}).click();
    assert.equal(await page.getByLabel('Private tracking reference').inputValue(),'');
    await context.close();
    console.log('PASS bag at 5 widths, checkout retry identity and private tracking reset');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
