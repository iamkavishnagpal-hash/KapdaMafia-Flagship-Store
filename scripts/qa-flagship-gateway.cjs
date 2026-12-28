const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const base = new URL(process.env.KM_PREVIEW_URL || 'http://127.0.0.1:3427');
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw Error('Local testing only');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    headless: true,
  });
  try {
    for (const width of [320, 390, 768, 1440, 1920]) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto(new URL('/', base).href, { waitUntil: 'domcontentloaded' });
      const dialog = page.getByRole('dialog', { name: 'The Mafia Experience' });
      await dialog.waitFor();
      await dialog.getByRole('link', { name: /Enter footwear/ }).waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.textContent?.includes('Enter clothing')), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await dialog.getByRole('link', { name: /Enter footwear/ }).click();
      await page.waitForURL('**/store/shoes');
      assert.equal(await page.evaluate(() => localStorage.getItem('km_preferred_store')), 'shoes');
      await page.goto(new URL('/', base).href, { waitUntil: 'domcontentloaded' });
      await page.waitForURL('**/store/shoes');
      await context.close();
    }
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(new URL('/gateway', base).href, { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', { name: /Enter clothing/ }).waitFor();
    await page.getByRole('button', { name: /Close gateway/ }).click();
    await page.waitForURL('**/store/clothing');
    await context.close();
    const fallback = await browser.newContext();
    await fallback.route('**/media/flagship-shutter.jpg', route => route.abort());
    const failed = await fallback.newPage();
    await failed.goto(new URL('/gateway', base).href, { waitUntil: 'domcontentloaded' });
    await failed.getByRole('link', { name: /Enter footwear/ }).waitFor();
    await fallback.close();
    console.log('PASS gateway navigation, preference, reduced motion and asset fallback at five widths');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
