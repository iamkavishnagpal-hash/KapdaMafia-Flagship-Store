const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin='http://127.0.0.1:3198';
const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p','3198','-H','127.0.0.1'],{env:{...process.env,VERCEL_ENV:'preview'},stdio:'ignore'});
(async()=>{
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+'/?study=1')).ok)break;}catch{} await new Promise(r=>setTimeout(r,200));}
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined});
  const dir='artifacts/visual-qa/entrance-correction';fs.mkdirSync(dir,{recursive:true});
  for(const [width,height] of [[1440,900],[1920,1080],[768,1024],[390,844],[360,800]]){
   for(const world of ['clothing','shoes']){
    const ctx=await browser.newContext({viewport:{width,height}});
    const page=await ctx.newPage();
    await page.goto(origin+'/?study=1',{waitUntil:'domcontentloaded'});
    await page.screenshot({path:dir+'/closed-'+width+'-'+world+'.png'});
    await page.getByRole('link',{name:world==='clothing'?/Enter clothing/:/Enter footwear/}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(world==='clothing')await page.screenshot({path:dir+'/foyer-'+width+'.png'});
    await page.getByRole('link',{name:world==='clothing'?/Enter clothing/:/Enter footwear/}).click();
    await page.getByRole('dialog',{name:/Opening/}).waitFor();
    await page.screenshot({path:dir+'/doors-'+width+'-'+world+'.png',animations:'allow'});
    await page.waitForURL('**/store/'+world+'?study=1');
    await ctx.close();
   }
   console.log('PASS entrance',width,height);
  }
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
