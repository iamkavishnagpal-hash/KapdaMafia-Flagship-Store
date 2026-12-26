const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const port=3218, base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{stdio:['ignore','pipe','pipe'],env:{...process.env,ENABLE_LOCAL_DESIGN_PREVIEW:'true'}});
let log=''; child.stdout.on('data',x=>log+=x);child.stderr.on('data',x=>log+=x);
(async()=>{
 let browser;
 try{
  let ready=false;
  for(let i=0;i<90;i++){try{const r=await fetch(base,{signal:AbortSignal.timeout(30000)}); if(r.ok){ready=true;break;} else {console.error('Readiness HTTP',r.status,log.slice(-1200));break;}}catch{} await new Promise(r=>setTimeout(r,1000));}
  if(!ready)throw Error('Server did not respond: '+log.slice(-2500));
  const exe=process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
  browser=await chromium.launch({executablePath:exe,headless:true,args:['--no-sandbox']});
  const dir='artifacts/journey-qa';fs.mkdirSync(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [route,title] of [['/','The streetwear'],['/collection','Shop the edit'],['/cart','Your bag'],['/checkout','Checkout'],['/track-order','Track your order']]){
   const r=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});
   if(!r || !r.ok())throw Error(route+' HTTP '+r?.status());
   await page.getByRole('heading',{name:new RegExp(title,'i')}).first().waitFor();
   await page.screenshot({path:path.join(dir,(route==='/'?'home':route.slice(1))+'.png'),fullPage:true});
   console.log('PASS',route);
  }
  await page.goto(base+'/design-preview',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForLoadState('networkidle',{timeout:90000});
  await page.getByRole('heading',{name:'Garment design study'}).waitFor();
  await page.getByRole('button',{name:'Show back photograph'}).click();
  await page.getByRole('button',{name:'M',exact:true}).click();
  await page.getByRole('button',{name:'Add to bag'}).waitFor();
  if(await page.getByRole('button',{name:'M',exact:true}).getAttribute('aria-pressed') !== 'true') throw Error('Size selection did not update');
  await page.screenshot({path:path.join(dir,'product-design-qa.png'),fullPage:true});
  await page.getByRole('button',{name:'Add to bag'}).click();
  await page.getByRole('status').getByText('Design interaction verified.').waitFor();
  console.log('PASS local product design interactions');
  await page.goto(base);await page.getByRole('button',{name:'Switch to dark theme'}).click();
  await page.locator('[data-theme=dark]').waitFor();await page.reload();await page.locator('[data-theme=dark]').waitFor();
  console.log('PASS theme persistence');
  await page.setViewportSize({width:390,height:844});await page.goto(base);
  await page.screenshot({path:path.join(dir,'home-mobile.png'),fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error('Mobile horizontal overflow');
  console.log('PASS mobile width; browser errors:',errors.length);
  if(errors.length)throw Error(errors.join('; '));
 }finally{if(browser)await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))]);if(process.platform==='win32'){try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:5000});}catch{}}else child.kill();}
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>process.exit(process.exitCode || 0));
