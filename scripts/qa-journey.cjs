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
  for(const [route,title] of [['/store/clothing','Streetwear'],['/collection','Shop the edit'],['/cart','Your bag'],['/checkout','Checkout'],['/track-order','Track your order']]){
   const r=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});
   if(!r || !r.ok())throw Error(route+' HTTP '+r?.status());
   await page.getByRole('heading',{name:new RegExp(title,'i')}).first().waitFor();
   if(route==='/checkout') await page.getByText(/Checkout is currently unavailable|Delivery details|Your bag is empty/).first().waitFor();
   if(['/cart','/checkout','/track-order'].includes(route)) {
    const current=page.getByRole('navigation',{name:'Shopping journey'}).locator('[aria-current=step]');
    if(await current.count()!==1) throw Error('Missing journey step: '+route);
   }
   await page.screenshot({path:path.join(dir,(route==='/'?'home':route.slice(1))+'.png'),fullPage:true});
   console.log('PASS',route);
  }
  await page.goto(base+'/collection');
  await page.getByRole('combobox',{name:'Search collection'}).fill('black tees');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await page.waitForURL('**/collection?q=black+tees');
  await page.getByRole('heading',{name:'No matching pieces'}).waitFor();
  await page.getByRole('link',{name:'Clear search and filters'}).click();
  console.log('PASS catalog search and clear');
  await page.goto(base+'/design-preview',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForLoadState('networkidle',{timeout:90000});
  await page.screenshot({path:path.join(dir,'walkthrough-home.png'),fullPage:true});
  await page.getByRole('link',{name:'Explore collection'}).click();
  await page.getByRole('heading',{name:'Shop the edit'}).waitFor();
  await page.screenshot({path:path.join(dir,'walkthrough-collection.png'),fullPage:true});
  await page.getByRole('button',{name:/Garment design study/}).click();
  await page.getByRole('heading',{name:'Garment design study'}).waitFor();
  await page.getByRole('button',{name:'Size guide'}).click();
  const guide=page.getByRole('dialog',{name:'Product size guide'});
  await guide.getByRole('spinbutton').fill('52');
  await guide.getByRole('button',{name:'Select size M'}).click();
  await guide.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Size guide'}).click();
  await guide.getByLabel('Measurement source').selectOption('body');
  await guide.getByLabel('Body chest circumference (cm)').fill('100');
  await guide.getByLabel('Desired ease (cm)').fill('4');
  await guide.getByText(/Suggested size: M/).waitFor();
  await guide.getByLabel('Fit preference').selectOption('closer');
  await guide.getByRole('button',{name:'Select size S'}).click();
  await guide.waitFor({state:'hidden'});
  const galleryOpener = await page.getByRole('button',{name:'Enlarge front photograph'}).count()
    ? page.getByRole('button',{name:'Enlarge front photograph'}) : page.getByRole('button',{name:'Enlarge ↗'});
  await galleryOpener.click();
  const dialog=page.getByRole('dialog',{name:'Enlarged product photograph'});
  await dialog.waitFor();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  if(!await galleryOpener.evaluate(el=>el===document.activeElement))throw Error('Gallery focus was not restored');
  const backTile=page.getByRole('button',{name:'Enlarge back photograph'});
  if(await backTile.count()) { await backTile.click(); await page.keyboard.press('Escape'); }
  await page.getByRole('button',{name:'M',exact:true}).click();
  await page.getByRole('button',{name:'Add to bag'}).waitFor();
  if(await page.getByRole('button',{name:'M',exact:true}).getAttribute('aria-pressed') !== 'true') throw Error('Size selection did not update');
  await page.screenshot({path:path.join(dir,'product-design-qa.png'),fullPage:true});
  await page.getByRole('button',{name:'Add to bag'}).click();
  await page.getByRole('heading',{name:'Your bag'}).waitFor();
  await page.screenshot({path:path.join(dir,'walkthrough-bag.png'),fullPage:true});
  await page.getByRole('button',{name:'Continue to checkout'}).click();
  await page.screenshot({path:path.join(dir,'walkthrough-checkout.png'),fullPage:true});
  await page.getByRole('button',{name:'Preview tracking'}).click();
  await page.getByRole('heading',{name:'Track your order'}).waitFor();
  await page.screenshot({path:path.join(dir,'walkthrough-tracking.png'),fullPage:true});
  console.log('PASS local product design interactions');
  await page.goto(base+'/store/clothing');await page.getByRole('button',{name:'Switch to light theme'}).click();
  await page.locator('[data-theme=light]').waitFor();await page.reload();await page.locator('[data-theme=light]').waitFor();
  console.log('PASS theme persistence');
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/store/clothing');
  await page.screenshot({path:path.join(dir,'home-mobile.png'),fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error('Mobile horizontal overflow');
  console.log('PASS mobile width; browser errors:',errors.length);
  const widths=[320,360,390,414,768,1024,1280,1440,1920];
  const overflows=[];
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await page.goto(base+'/design-preview',{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForLoadState('networkidle',{timeout:90000});
   for(const step of ['Home','Collection','Product','Bag','Checkout','Tracking']){
    await page.getByRole('navigation',{name:'Preview steps'}).getByRole('button',{name:step,exact:true}).click();
    if ((width===320 || width===768) && step==='Home') await page.screenshot({path:path.join(dir,'walkthrough-home-'+width+'.png'),fullPage:true});
    const dimensions=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth}));
    if(dimensions.scroll>dimensions.viewport)overflows.push({width,step,...dimensions});
   }
  }
  if(overflows.length)throw Error('Viewport overflow '+JSON.stringify(overflows));
  console.log('PASS 54 walkthrough viewport checks');
  if(errors.length)throw Error(errors.join('; '));
 }finally{if(browser)await Promise.race([browser.close(),new Promise(r=>setTimeout(r,3000))]);if(process.platform==='win32'){try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:5000});}catch{}}else child.kill();}
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>process.exit(process.exitCode || 0));

