const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p','3211'],{stdio:'ignore'});
(async()=>{let browser;try{
for(let i=0;i<100;i++){try{if((await fetch('http://localhost:3211')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
for(const width of [390,1440]){
const context=await browser.newContext({viewport:{width,height:844}});
await context.addInitScript(()=>{localStorage.setItem('km-study-theme','clean');localStorage.setItem('km-interactive-study-v1',JSON.stringify({bag:[{id:'obsidian-oversized-tee',size:'M',quantity:1}],wish:[]}));});
const page=await context.newPage();
for(const path of ['/store/clothing','/store/shoes','/collections/new','/products/obsidian-oversized-tee']){
await page.goto('http://localhost:3211'+path);await page.getByRole('button',{name:'Bag',exact:true}).waitFor();await page.evaluate(()=>window.scrollTo(0,500));await page.waitForTimeout(200);
const head=await page.locator('header').first().evaluate(e=>({bg:getComputedStyle(e).backgroundColor,logo:e.querySelector('a')?.getAttribute('href')}));
assert.match(head.bg,/255, 255, 255/);
}
await page.goto('http://localhost:3211/store/clothing');
await page.getByRole('button',{name:'Bag',exact:true}).click();await page.getByText('1 item in your bag',{exact:true}).waitFor();await page.getByRole('button',{name:'Close',exact:true}).click();
await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByPlaceholder('Search products').fill('Obsidian');await page.waitForTimeout(220);const image=page.getByRole('dialog').locator('a img').first();await image.waitFor();assert.ok(await image.evaluate(e=>e.complete&&e.naturalWidth>0));
await page.getByRole('button',{name:'Close',exact:true}).click();
await page.getByRole('button',{name:'Wishlist',exact:true}).first().click();await page.getByRole('link',{name:'Explore Drops'}).waitFor();
console.log('PASS targeted UX',width);await context.close();
}
}finally{await browser?.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1});
