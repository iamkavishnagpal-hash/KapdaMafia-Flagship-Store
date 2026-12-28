const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
for(const width of [390,1440]){
const context=await browser.newContext({viewport:{width,height:844}});const page=await context.newPage();await page.goto(process.env.KM_AUDIT_ORIGIN+'/?_vercel_share='+process.env.KM_PREVIEW_SHARE);
for(const [slug,categories] of [['tops',['tees','hoodies','vests','jackets']],['bottoms',['pants','denim']],['shoes',['shoes']]]){
await page.goto(process.env.KM_AUDIT_ORIGIN+'/collections/'+slug);await page.locator('article').first().waitFor();
const names=await page.locator('article a[aria-label]').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label')));
const catalog=require('../data/catalog.json');assert.ok(names.length);assert.ok(catalog.filter(x=>names.includes(x.name)).every(x=>categories.includes(x.category))); }
await page.goto(process.env.KM_AUDIT_ORIGIN+'/products/bone-box-tee');await page.locator('#study-sizes').getByRole('button',{name:'M',exact:true}).click();await page.getByRole('button',{name:'ADD TO CART',exact:true}).first().click();await page.getByRole('button',{name:'Close',exact:true}).click();
await page.goto(process.env.KM_AUDIT_ORIGIN+'/products/concrete-chunky-low');await page.locator('#study-sizes').getByRole('button',{name:'8',exact:true}).click();await page.getByRole('button',{name:'ADD TO CART',exact:true}).first().click();await page.getByText('2 items in your bag',{exact:true}).waitFor();
const dir='artifacts/visual-qa/targeted-ux';fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:dir+'/shared-bag-'+width+'.png'});
console.log('PASS categories and shared clothing/footwear bag',width);await context.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
