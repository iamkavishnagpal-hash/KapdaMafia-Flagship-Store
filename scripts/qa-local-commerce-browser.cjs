/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS command-line scripts. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function checkLocalBrowser(origin, output) {
  const chrome = process.env.CHROME_PATH || (process.platform === 'win32' &&
    fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  fs.mkdirSync(output, { recursive: true });
  try {
    for (const width of [360, 390, 768, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 844 },
        isMobile: width <= 390, hasTouch: width <= 390 });
      try {
        const page = await context.newPage();
        await page.goto(origin + '/?utm_source=instagram', { waitUntil: 'domcontentloaded' });
        await page.getByRole('heading', { name: 'The Mafia Experience', includeHidden: true }).waitFor();
        const skip = page.getByRole('button', { name: /Skip intro/ });
        if (await skip.isVisible()) await skip.click();
        await page.getByRole('link', { name: /Enter footwear/ }).click();
        await page.waitForURL('**/store/shoes');
        await page.getByRole('heading', { name: /Footwear collection/ }).waitFor();
        await page.goto(origin + '/store/clothing', { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: /Streetwear essentials/ }).waitFor();
        const size = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
        assert.ok(size.scroll <= size.width, 'Horizontal overflow at ' + width);
        if (width === 390) await page.screenshot({ path: path.join(output, 'clothing-mobile.png') });
      } finally { await context.close(); }
    }
    console.log('PASS database-backed browser navigation and responsive widths 360, 390, 768, 1440');
  } finally { await browser.close(); }
}
module.exports = { checkLocalBrowser };
