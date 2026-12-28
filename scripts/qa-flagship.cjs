const { spawn, execFileSync } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const api = http.createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end('[]');});
const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 await new Promise(resolve=>api.listen(0,'127.0.0.1',resolve));
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port','3219'],{
  env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:'+api.address().port,SUPABASE_SERVICE_ROLE_KEY:'local-test-only',COMMERCE_CHECKOUT_ENABLED:'false'},stdio:['ignore','pipe','pipe']});
 let log="";child.stdout.on("data",x=>log+=x);child.stderr.on("data",x=>log+=x);
 let browser;
 try{
  const base='http://127.0.0.1:3219';
  let ready=false;
  for(let i=0;i<90;i++){try{if((await fetch(base+'/collection',{signal:AbortSignal.timeout(30000)})).ok){ready=true;break;}}catch{}await sleep(1000);}
  if(!ready)throw Error('Local preview did not start: '+log.slice(-1600));
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),headless:true,args:['--no-sandbox']});
  for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844],['tablet',768,1024]]){
   const page=await browser.newPage({viewport:{width,height}});
   const dir='artifacts/visual-qa/'+name;fs.mkdirSync(dir,{recursive:true});
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.getByRole('dialog').waitFor({timeout:30000});
   await page.locator('dialog img').evaluate(img=>img.decode());
   const freeze=await page.addStyleTag({content:"dialog [class*=shutter]{transform:translateY(0)!important;transition:none!important}"});
   await page.screenshot({path:dir+'/entrance.png'});
   await freeze.evaluate(el=>el.remove());
   await page.getByRole('button',{name:'Skip intro'}).click({timeout:1500}).catch(()=>{});
   await page.getByRole('link',{name:/Enter footwear/}).waitFor();
   await page.screenshot({path:dir+'/foyer.png'});
   const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(size[0]<=size[1]);
   await page.getByRole('link',{name:/Enter footwear/}).click();
   await page.waitForURL('**/store/shoes');
   await page.getByRole('heading',{name:/Footwear collection/}).waitFor();
   await page.screenshot({path:dir+'/shoes-home.png',fullPage:true});
   await page.close();
  }
  console.log('PASS flagship screenshots and responsive gateway');
 }finally{
  if(browser)await browser.close();
  if(process.platform==='win32'){try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});}catch{}}else child.kill();
  api.closeAllConnections();api.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>process.exit(process.exitCode||0));
