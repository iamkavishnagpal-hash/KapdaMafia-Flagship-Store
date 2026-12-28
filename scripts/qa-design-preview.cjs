const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const base = new URL(process.env.KM_PREVIEW_URL || 'http://127.0.0.1:3427');
  if (!['localhost','127.0.0.1'].includes(base.hostname)) throw Error('Local preview only');
  const out = process.env.KM_PREVIEW_ARTIFACTS;
  if (out) fs.mkdirSync(out, { recursive:true });
  const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined), headless:true });
  try {
    for (const [label,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
      const page = await browser.newPage({ viewport:{width,height}, reducedMotion:'reduce' });
      const capture = async name => { if (out) await page.screenshot({path:path.join(out,label+'-'+name+'.jpg'),type:'jpeg',quality:85,fullPage:true}); };
      await page.goto(new URL('/design-preview',base).href);
      await page.getByRole('heading',{name:'Streetwear study'}).waitFor();
      await capture('clothing');
      await page.getByRole('button',{name:'Shoes Mafia'}).click();
      await page.getByRole('heading',{name:'Footwear study'}).waitFor();
      await capture('shoes');
      await page.getByRole('button',{name:'Collection',exact:true}).click();
      await page.getByRole('link',{name:/High-top study/}).click();
      await page.getByRole('heading',{name:'High-top study'}).waitFor();
      await page.getByRole('button',{name:'9',exact:true}).click();
      await page.getByRole('button',{name:/Footwear size guide/}).click();
      await page.getByRole('dialog',{name:'Footwear size guide'}).waitFor();
      await page.getByRole('button',{name:'Close ×'}).click();
      await capture('product');
      await page.getByRole('button',{name:'Add to bag'}).click();
      await page.getByRole('heading',{name:'Your bag'}).waitFor();
      await page.getByRole('button',{name:/Continue to checkout/}).click();
      await page.getByRole('heading',{name:'Checkout'}).waitFor();
      await capture('checkout');
      await page.getByRole('button',{name:/Preview order tracking/}).click();
      await page.getByRole('heading',{name:'Track your order'}).waitFor();
      await page.getByLabel('Preview status').selectOption('delivered');
      assert.equal(await page.getByText('Delivery has been recorded.').count(),1);
      await capture('tracking');
      await page.close();
    }
    console.log('PASS isolated design-study journey at desktop and mobile widths');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
