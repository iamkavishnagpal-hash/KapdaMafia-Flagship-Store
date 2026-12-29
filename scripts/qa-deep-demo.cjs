const {spawn}=require('node:child_process');const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
const base='http://127.0.0.1:3218';const out='artifacts/visual-qa/deep-storefront-audit/after';fs.mkdirSync(out,{recursive:true});
const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p','3218'],{stdio:'ignore',env:{...process.env,VERCEL_ENV:'preview'}});
(async()=>{let b;try{for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
for(const width of [390,1440])for(const world of ['clothing','shoes']){
const c=await b.newContext({viewport:{width,height:900}});const p=await c.newPage();let attempts=0;
await p.route('**/api/storefront/checkout',async r=>{attempts++;await r.fulfill({status:attempts===1?503:200,contentType:'application/json',body:JSON.stringify(attempts===1?{error:'QA demo failure — retry'}:{order:{id:'KM-DEMO-QA-'+world+'-'+width,invoice_no:'KM-DEMO-QA-'+world+'-'+width,grand_total:world==='shoes'?3290:1390,created_at:new Date().toISOString()}})});});
await p.route('**/api/storefront/track?**',r=>r.fulfill({status:404,contentType:'application/json',body:'{"error":"QA fixture"}'}));
await p.goto(base+'/store/'+world);await p.getByRole('button',{name:'Greet Bella'}).click();await p.getByText('You caught his attention.').waitFor();
await p.screenshot({path:out+'/bella-'+world+'-'+width+'.png'});await p.getByRole('button',{name:'Hide Bella'}).click();assert.equal(await p.getByRole('button',{name:'Greet Bella'}).count(),0);
await p.getByRole('button',{name:'Bag',exact:true}).click();await p.getByText('Your bag is empty.',{exact:true}).waitFor();await p.getByRole('button',{name:'Close',exact:true}).click();
await p.getByRole('button',{name:'Search',exact:true}).click();await p.getByPlaceholder('Search products').fill(world==='shoes'?'Concrete':'Bone');await p.waitForTimeout(200);await p.getByRole('dialog').locator('a').first().click();
await p.getByRole('button',{name:'Zoom product'}).click();await p.getByRole('dialog',{name:'zoom'}).waitFor();await p.getByRole('button',{name:'Close',exact:true}).click();
await p.getByRole('button',{name:'Size chart',exact:true}).click();await p.getByRole('dialog',{name:'chart'}).waitFor();await p.getByRole('button',{name:'Close',exact:true}).click();
await p.getByRole('button',{name:'Find my size',exact:true}).click();await p.getByRole('dialog',{name:'chart'}).waitFor();await p.getByRole('button',{name:'Close',exact:true}).click();
for(const text of ['Fit',world==='shoes'?'Materials':'Fabric','Care','Shipping']){await p.locator('summary').filter({hasText:text}).click();}
await p.getByRole('button',{name:'ADD TO CART',exact:true}).first().click();await p.getByText('Select a size first',{exact:true}).waitFor();
await p.locator('#study-sizes').getByRole('button',{name:world==='shoes'?'8':'M',exact:true}).click();
await p.getByRole('button',{name:'Increase quantity',exact:true}).click();await p.getByRole('button',{name:'Decrease quantity',exact:true}).click();
await p.getByRole('button',{name:'ADD TO CART',exact:true}).first().click();await p.getByText('1 item in your bag',{exact:true}).waitFor();
await p.getByRole('button',{name:'Checkout',exact:true}).click();await p.getByLabel('Full name',{exact:true}).fill('QA Demo');await p.getByLabel('Mobile number').fill('9999999999');await p.getByRole('button',{name:'Continue to address'}).click();
await p.getByLabel('Pincode').fill('400001');assert.equal(await p.getByLabel('City',{exact:true}).inputValue(),'Mumbai');await p.getByLabel('Pincode').fill('999999');assert.equal(await p.getByLabel('City',{exact:true}).inputValue(),'');await p.getByLabel('Pincode').fill('400001');
await p.getByLabel('Street address').fill('Isolated demo fixture');await p.getByRole('button',{name:'Continue to payment'}).click();await p.getByLabel('UPI / Pay on Confirmation').check();await p.getByRole('button',{name:'Review details'}).click();
await p.getByRole('button',{name:'Edit address'}).click();await p.getByRole('button',{name:'Continue to payment'}).click();await p.getByRole('button',{name:'Review details'}).click();
await p.getByRole('button',{name:'Place order',exact:true}).click();await p.getByText('QA demo failure — retry',{exact:true}).waitFor();assert.equal(attempts,1);
await p.getByRole('button',{name:'Place order',exact:true}).click();await p.getByRole('heading',{name:'Order confirmed',exact:true}).waitFor();assert.equal(attempts,2);
await p.screenshot({path:out+'/demo-confirmation-'+world+'-'+width+'.png'});await p.getByRole('link',{name:'Track order',exact:true}).last().click();await p.getByRole('heading',{name:'Status: CONFIRMED'}).waitFor();await p.getByText(/UNVERIFIED/).waitFor();
await p.screenshot({path:out+'/demo-tracking-'+world+'-'+width+'.png'});await p.getByLabel('Order / Invoice ID').fill('UNKNOWN-QA');await p.getByRole('button',{name:'Find order'}).click();await p.getByText(/No order found/).waitFor();
await p.goto(base+'/store/'+world);await p.getByRole('button',{name:'Bag',exact:true}).click();await p.getByText('Your bag is empty.',{exact:true}).waitFor();
console.log('PASS isolated demo confirmation, retry, tracking, CTA controls',world,width);await c.close();
}
}finally{await b?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1});


