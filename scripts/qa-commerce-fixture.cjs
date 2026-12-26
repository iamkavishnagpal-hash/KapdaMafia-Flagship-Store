const { spawn, execFileSync } = require('node:child_process');
const http = require('node:http');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const fixture = [{
  id:'qa-product',slug:'qa-piece',name:'QA garment',description:'Isolated browser test fixture',tagline:'',
  category:'tees',fit:'OVERSIZED',storeWorld:'clothing',
  media:[{id:'qa-image',url:'https://example.com/qa-garment.svg',alt:'Test garment',view:'front',provenance:'OWNED'}],
  variants:[{id:'qa-variant',size:'M',color:'Black',colorHex:'#000000',pricePaise:150000,available:2}]
}];
const server = http.createServer((req,res) => {
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(req.url === '/rest/v1/rpc/commerce_catalog_v1' ? fixture : []));
});
const listen = () => new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const close = () => new Promise(resolve => server.close(resolve));
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function main() {
  let child, browser, log = '';
  await listen();
  const port = server.address().port, appPort = 3219, base = 'http://127.0.0.1:' + appPort;
  try {
    child = spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(appPort)],{
      env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:'+port,SUPABASE_SERVICE_ROLE_KEY:'local-test-only',
        COMMERCE_CHECKOUT_ENABLED:'false',ENABLE_LOCAL_DESIGN_PREVIEW:'false'},stdio:['ignore','pipe','pipe']
    });
    child.stdout.on('data',x=>log+=x);child.stderr.on('data',x=>log+=x);
    let ready = false;
    for(let i=0;i<90;i++){try{if((await fetch(base+'/collection',{signal:AbortSignal.timeout(30000)})).ok){ready=true;break;}}catch{} await sleep(1000);}
    if(!ready) throw Error('Local app did not start: '+log.slice(-1000));
    const executablePath=process.env.CHROME_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined);
    browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://example.com/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#333"/></svg>'}));
    await page.goto(base+'/collection?q=black+tees');
    await page.getByRole('link',{name:/QA garment/}).click();
    await page.getByRole('heading',{name:'QA garment'}).waitFor();
    await page.getByRole('button',{name:'M',exact:true}).click();
    await page.getByRole('button',{name:'Save to wishlist'}).click();
    await page.getByRole('button',{name:'Add to bag'}).click();
    await page.getByRole('link',{name:/View bag/}).click();
    await page.getByRole('heading',{name:'Your bag'}).waitFor();
    await page.getByRole('link',{name:'Continue to checkout'}).click();
    await page.getByText(/Checkout is currently unavailable/).waitFor();
    await page.goto(base+'/collection');
    await page.getByRole('heading',{name:'Recently viewed'}).waitFor();
    await page.getByRole('button',{name:'Clear history'}).click();
    assert.equal(await page.getByRole('heading',{name:'Recently viewed'}).count(),0);
    console.log('PASS isolated catalog → product → wishlist → bag → disabled checkout → recent history and clear');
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
