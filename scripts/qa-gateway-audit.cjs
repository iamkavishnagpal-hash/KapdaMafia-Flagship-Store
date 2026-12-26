const { spawn, execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const capture = async (page, name) => sharp(await page.screenshot()).webp({quality:82}).toFile(path.join(dir,name + '.webp'));
const port = Number(process.env.KM_GATEWAY_PORT || 3451), base = 'http://127.0.0.1:' + port;
const dir = 'artifacts/visual-qa/post-deployment-audit/after';
fs.mkdirSync(dir, { recursive: true });
const child = spawn(process.execPath, [process.env.KM_NEXT_BIN || 'node_modules/next/dist/bin/next',
  'dev', '--webpack', '--hostname', '127.0.0.1', '--port', String(port)], {
  env: { ...process.env, KM_NEXT_DIST_DIR: '.next-gateway-audit-' + process.pid,
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'local-audit-only',
    COMMERCE_CHECKOUT_ENABLED: 'false', ENABLE_LOCAL_DESIGN_PREVIEW: 'false' },
  stdio: ['ignore', 'pipe', 'pipe']
});
let log = ''; child.stdout.on('data', x => log += x); child.stderr.on('data', x => log += x);
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let browser;
  try {
    let ready = false;
    for (let i=0; i<90; i++) {
      try { if ((await fetch(base, {signal:AbortSignal.timeout(30000)})).ok) { ready=true; break; } } catch {}
      await sleep(1000);
    }
    assert.ok(ready, log.slice(-2000));
    browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH ||
      (process.platform==='win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), args:['--no-sandbox']});
    for (const [width,height] of [[1440,900],[1920,1080],[390,844],[360,800],[768,900]]) {
      const context = await browser.newContext({viewport:{width,height}});
      const page = await context.newPage();
      await page.goto(base+'/?utm_source=instagram', {waitUntil:'domcontentloaded', referer:'https://www.instagram.com/'});
      await page.locator('[data-phase]').waitFor();
      assert.equal(await page.locator('[data-phase]').getAttribute('data-phase'),'shutter');
      await capture(page,'gateway-closed-'+width);
      await page.locator('[data-phase="doors"]').waitFor();
      await page.waitForTimeout(1150);
      await capture(page,'gateway-doors-'+width);
      await page.getByRole('link',{name:/Enter clothing/}).waitFor();
      await capture(page,'gateway-foyer-'+width);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
      await context.close();
    }
    const context = await browser.newContext({reducedMotion:'reduce'});
    const page = await context.newPage();
    await page.goto(base+'/?utm_source=instagram', {referer:'https://www.instagram.com/'});
    await page.getByRole('link',{name:/Enter footwear/}).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(new URL(page.url()).pathname,'/');
    await page.getByRole('link',{name:/Enter footwear/}).click();
    await page.waitForURL('**/store/shoes');
    await page.goto(base+'/?utm_source=email');
    await page.waitForURL('**/store/shoes');
    await page.goto(base+'/gateway');
    await page.getByRole('link',{name:/Enter clothing/}).click();
    await page.waitForURL('**/store/clothing');
    await page.goBack();
    await page.getByRole('link',{name:/Enter footwear/}).waitFor();
    await page.goForward();
    await page.waitForURL('**/store/clothing');
    await context.close();
    const skip = await browser.newPage();
    await skip.goto(base+'/?any=value');
    await skip.getByRole('button',{name:/Skip intro/}).click();
    await skip.getByRole('link',{name:/Enter clothing/}).waitFor();
    assert.equal(new URL(skip.url()).pathname,'/');
    await skip.close();
    const broken = await browser.newPage();
    await broken.route('**/media/flagship-shutter.jpg', r=>r.abort());
    await broken.goto(base);
    await broken.getByRole('link',{name:/Enter footwear/}).waitFor();
    await broken.close();
    const nojs = await browser.newPage({javaScriptEnabled:false});
    await nojs.goto(base);
    await nojs.getByRole('link',{name:/Enter clothing/}).click();
    await nojs.waitForURL('**/store/clothing');
    await nojs.close();
    const direct = await browser.newPage();
    await direct.goto(base+'/product/not-a-product');
    assert.equal(await direct.locator('[data-phase]').count(),0);
    await direct.close();
    console.log('PASS gateway viewport, query/referrer, reduced motion, preference, history, skip, asset failure, no-JS and direct-link checks');
  } finally {
    if (browser) await browser.close();
    if (process.platform==='win32') { try { execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'}); } catch {} }
    else child.kill();
  }
})().catch(e=>{ console.error(e,log.slice(-1500)); process.exitCode=1; });
