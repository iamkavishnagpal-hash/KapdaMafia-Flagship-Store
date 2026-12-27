/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS browser QA. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  const port = 35000 + Math.floor(Math.random() * 20000);
  const origin = 'http://127.0.0.1:' + port;
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], { stdio: 'ignore', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
  let browser;
  try {
    let ready = false;
    for (let i = 0; i < 60; i++) {
      if (server.exitCode !== null) throw Error('Server exited');
      try { await fetch(origin, { signal: AbortSignal.timeout(1500) }); ready = true; break; } catch {}
      await sleep(500);
    }
    assert.ok(ready, 'Server did not start');
    const chrome = process.env.CHROME_PATH || (process.platform === 'win32' && fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
    browser = await chromium.launch({ executablePath: chrome, headless: true });
    for (const width of [320, 390, 768, 1440, 1920]) {
      const mobile = width < 500;
      const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        await page.goto(origin + '/store/clothing', { waitUntil: 'networkidle' });
        const rail = page.getByRole('img', { name: 'Concept showroom rail with hanging shirts and tees' });
        await rail.waitFor();
        assert.ok(await rail.evaluate(img => img.complete && img.naturalWidth > 0), 'Rail image failed');
        const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
        assert.ok(dimensions.scroll <= dimensions.width, 'Horizontal overflow at ' + width);
        const box = await rail.boundingBox();
        const copy = await page.getByRole('heading', { level: 1 }).boundingBox();
        assert.ok(box && copy);
        if (mobile) assert.ok(box.y < copy.y, 'Mobile artwork should precede copy');
        if (process.env.QA_OUTPUT) {
          fs.mkdirSync(process.env.QA_OUTPUT, { recursive: true });
          await page.screenshot({ path: path.join(process.env.QA_OUTPUT, 'rail-' + width + '.png') });
        }
        await page.getByRole('link', { name: /Explore collection/ }).click();
        await page.waitForURL('**/collection?world=clothing');
        console.log('PASS rail and collection navigation ' + width);
      } finally { await context.close(); }
    }
  } finally { await browser?.close(); if (server.exitCode === null) server.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
