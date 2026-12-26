const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.KM_PREVIEW_URL || 'http://127.0.0.1:3431';
if (!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw Error('Local testing only');
const dir = process.env.KM_QA_DIR || 'artifacts/visual-qa/bella-master';
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH ||
    (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined) });
  try {
    for (const width of (process.env.KM_QA_STORYBOARD_ONLY ? [] : [320,360,375,390,414,430,768,834,1280,1440,1920,2560])) {
      console.log('Checking viewport', width);
      const context = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 } });
      const page = await context.newPage();
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      const dialog = page.getByRole('dialog', { name: 'The Mafia Experience' });
      await dialog.waitFor();
      const box = await dialog.boundingBox();
      assert.equal(box.x, 0); assert.equal(box.y, 0);
      assert.equal(Math.round(box.width), width); assert.equal(Math.round(box.height), width < 600 ? 800 : 900);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if ([390,1440,2560].includes(width)) {
        await dialog.getByRole('link', { name: /Enter clothing/ }).waitFor();
      } else {
        const skip = dialog.getByRole('button', { name: /Skip intro/ });
        if (await skip.isVisible()) await skip.click();
      }
      await dialog.getByRole('link', { name: /Enter footwear/ }).waitFor();
      await page.screenshot({ path: path.join(dir, 'foyer-' + width + '.jpg'), quality: 76 });
      page.on('pageerror', error => console.error('PAGE ERROR', width, error.message));
      page.on('console', msg => { if (msg.type() === 'error') console.error('CONSOLE', width, msg.text()); });
      await dialog.getByRole('link', { name: /Enter footwear/ }).click();
      try { await page.waitForURL('**/store/shoes', { waitUntil: 'commit', timeout: 60000 }); }
      catch (error) {
        console.error('NAV FAILURE', width, page.url(), await page.evaluate(() => ({
          phase: document.querySelector('[data-phase]')?.getAttribute('data-phase'),
          reaction: !!document.querySelector('[data-pose]'), session: sessionStorage.getItem('km_gateway_completed'),
          active: document.activeElement?.outerHTML.slice(0,200)
        })));
        throw error;
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('km_preferred_store')), 'shoes');
      if ([390,1440].includes(width)) await page.screenshot({ path: path.join(dir, 'footwear-' + width + '.jpg'), quality: 76 });
      await context.close();
    }
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    // Extend only the initial hold and phase timer to capture actual CSS transitions.
    await context.addInitScript(() => {
      const timer = window.setTimeout.bind(window);
      window.setTimeout = (fn, delay, ...args) => timer(fn, delay === 180 ? 1800 : delay === 1650 ? 4000 : delay === 480 ? 1800 : delay, ...args);
    });
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const dialog = page.getByRole('dialog', { name: 'The Mafia Experience' });
    await dialog.locator('[data-phase=shutter]').waitFor();
    await page.screenshot({ path: path.join(dir, 'closed-shutter.jpg'), quality: 85 });
    await dialog.locator('[data-phase=doors]').waitFor();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(dir, 'shutter-rising.jpg'), quality: 85 });
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(dir, 'glass-opening.jpg'), quality: 85 });
    await dialog.getByRole('button', { name: /Skip intro/ }).click();
    await page.evaluate(() => new Promise((resolve, reject) => {
      const image = new Image(); image.onload = resolve; image.onerror = reject;
      image.src = '/assets/bella/character/concept-sitting.webp';
    }));
    await dialog.getByRole('link', { name: /Enter clothing/ }).click();
    await dialog.locator('[data-pose="clothing-reaction"]').waitFor();
    await page.screenshot({ path: path.join(dir, 'bella-clothing-reaction.jpg'), quality: 80 });
    await page.waitForURL('**/store/clothing', { waitUntil: 'commit', timeout: 60000 });
    await page.screenshot({ path: path.join(dir, 'clothing-home.jpg'), quality: 80 });
    await page.goto(base + '/gateway', { waitUntil: 'domcontentloaded' });
    const manual = page.getByRole('dialog', { name: 'The Mafia Experience' });
    await manual.getByRole('button', { name: /Skip intro/ }).click();
    await manual.getByRole('link', { name: /Enter footwear/ }).click();
    await manual.locator('[data-pose="footwear-reaction"]').waitFor();
    await page.screenshot({ path: path.join(dir, 'bella-footwear-reaction.jpg'), quality: 80 });
    await page.waitForURL('**/store/shoes', { waitUntil: 'commit', timeout: 60000 });
    await page.goto(base + '/collection?world=shoes', { waitUntil: 'domcontentloaded' });
    assert.equal(await page.getByRole('dialog', { name: 'The Mafia Experience' }).count(), 0);
    await page.goto(base + '/bella', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Start playing' }).click({ timeout: 60000 });
    await page.getByRole('button', { name: 'Catch the yarn' }).click({ timeout: 60000 });
    await page.getByRole('button', { name: 'Fill bowl' }).click();
    await page.screenshot({ path: path.join(dir, 'bella-world-games.jpg'), quality: 80 });
    await page.getByRole('main').getByRole('button', { name: 'Ask Bella' }).click();
    await page.getByRole('button', { name: 'Review my bag' }).click();
    await page.getByText('Your bag is empty.').waitFor();
    await page.screenshot({ path: path.join(dir, 'assistant.jpg'), quality: 80 });
    await page.getByRole('button', { name: 'Close Ask Bella' }).click();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(base + '/store/clothing', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Quick shopping navigation' }).waitFor();
    await page.screenshot({ path: path.join(dir, 'mobile-shopping-navigation.jpg'), quality: 80 });
    await context.close();
    const reduced = await browser.newContext({ reducedMotion: 'reduce' });
    await reduced.route('**/media/flagship-shutter.jpg', route => route.abort());
    const fallback = await reduced.newPage();
    await fallback.goto(base + '/gateway', { waitUntil: 'domcontentloaded' });
    await fallback.getByRole('link', { name: /Enter footwear/ }).waitFor();
    await reduced.close();
    console.log('PASS 12 viewport sizes, store navigation, direct links, Bella games and bag, reduced-motion fallback');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

