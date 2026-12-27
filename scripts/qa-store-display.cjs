const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin='http://127.0.0.1:3200';
const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p','3200','-H','127.0.0.1'],{env:{...process.env,VERCEL_ENV:'preview'},stdio:'ignore'});
(async()=>{let browser;try{
 for(let i=0;i<100;i++){try{if((await fetch(origin+'/?study=1')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
 browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined});
 const dir='artifacts/visual-qa/store-display';fs.mkdirSync(dir,{recursive:true});
 for(const [width,height] of [[320,700],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]){
  for(const world of ['clothing','footwear']){
   const ctx=await browser.newContext({viewport:{width,height}});
   const page=await ctx.newPage();
   await page.goto(origin+'/?study=1',{waitUntil:'domcontentloaded'});
   const left=page.getByRole('link',{name:/Kapda Mafia/}),right=page.getByRole('link',{name:/Shoes Mafia/});
   await left.waitFor();await right.waitFor();
   await page.getByText('Select your store',{exact:true}).waitFor();
   assert.equal(await page.getByText(/Enter clothing|Enter footwear/i).count(),0);
   const a=await left.boundingBox(),b=await right.boundingBox();
   assert.ok(a&&b&&a.x>=0&&b.x+b.width<=width+1&&a.x+a.width<=b.x+1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(world==='clothing')await page.screenshot({path:dir+'/foyer-'+width+'.png'});
   await (world==='clothing'?left:right).click();
   await page.getByRole('dialog',{name:/Opening/}).waitFor();
   await page.screenshot({path:dir+'/doors-'+width+'-'+world+'.png',animations:'allow'});
   await page.waitForURL('**/store/'+(world==='clothing'?'clothing':'shoes')+'?study=1');
   await page.getByRole('heading',{name:world==='clothing'?'Streetwear edit.':'The on-foot edit.'}).waitFor();
   await ctx.close();
  }
  console.log('PASS display',width,height);
 }
 const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await ctx.newPage();await page.goto(origin+'/?study=1');
 await page.getByRole('link',{name:/Shoes Mafia/}).click();
 await page.waitForURL('**/store/shoes?study=1');await ctx.close();
 console.log('PASS reduced motion');
 }finally{if(browser)await browser.close();server.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
