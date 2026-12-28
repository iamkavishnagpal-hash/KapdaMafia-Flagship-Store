/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS browser QA. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  const chrome = process.env.CHROME_PATH || (process.platform === 'win32' &&
    fs.existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ?
    'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const port = 35000 + Math.floor(Math.random()*20000);
  const origin = process.env.QA_ORIGIN || 'http://127.0.0.1:' + port;
  const server = process.env.QA_ORIGIN ? null : spawn(process.execPath,
    ['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],
    { env: { ...process.env, KM_NEXT_DIST_DIR: process.env.KM_NEXT_DIST_DIR || '.next',
      NEXT_TELEMETRY_DISABLED:'1' }, stdio:'ignore' });
  let browser;
  try {
    if (server) {
      let ready = false;
      for (let i=0;i<60;i++) {
        if (server.exitCode !== null) throw Error('Production server exited: ' + server.exitCode);
        try { await fetch(origin, {signal:AbortSignal.timeout(1500)}); ready=true; break; } catch {}
        await sleep(500);
      }
      if (!ready) throw Error('Production server did not start');
    }
    if (server) {
      const image = await fetch(origin + '/_next/image?url=%2Fmedia%2Fflagship-shutter.jpg&w=640&q=75');
      assert.ok(image.ok && image.headers.get('content-type')?.startsWith('image/'), 'Image optimizer failed');
    }
    browser = await chromium.launch({ executablePath: chrome, headless: true });
    await run(browser, origin);
  } finally {
    await browser?.close();
    if (server?.pid && server.exitCode === null) {
      server.kill();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

async function run(browser, origin) {
  const out = process.env.QA_OUTPUT;
  for (const width of [360, 390, 768]) {
      const context = await browser.newContext({ viewport: { width, height: 844 },
        isMobile: width < 500, hasTouch: width < 500, deviceScaleFactor: 1 });
      try {
        const page = await context.newPage();
        await page.goto(origin + '/store/clothing', { waitUntil: 'networkidle' });
        const cdp = await context.newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await cdp.send('Performance.enable');
        const before = await cdp.send('Performance.getMetrics');
        await page.evaluate(() => {
          window.__scrollQA = { frames: [], tasks: [] };
          const qa = window.__scrollQA;
          const observer = new PerformanceObserver(list => {
            for (const entry of list.getEntries()) qa.tasks.push(entry.duration);
          });
          observer.observe({ type: 'longtask', buffered: false });
          let last;
          function frame(t) {
            if (last !== undefined) qa.frames.push(t - last);
            last = t;
            qa.raf = requestAnimationFrame(frame);
          }
          qa.raf = requestAnimationFrame(frame);
          qa.observer = observer;
        });
        const start = await page.evaluate(() => scrollY);
        for (let i = 0; i < 3; i++) {
          if (width < 500) {
            const x = Math.floor(width / 2);
            await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x,y:680}]});
            for (let y=660; y>=200; y-=20) {
              await cdp.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{x,y}]});
              await sleep(16);
            }
            await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
          } else {
            await page.mouse.move(width/2,650);
            await page.mouse.wheel(0,550);
          }
          await sleep(250);
        }
        const result = await page.evaluate(() => {
          const qa = window.__scrollQA;
          cancelAnimationFrame(qa.raf); qa.observer.disconnect();
          const frames = qa.frames.sort((a,b) => a-b);
          return { y: scrollY, height: document.documentElement.scrollHeight, width: innerWidth,
            scrollWidth: document.documentElement.scrollWidth, frames: frames.length,
            p95: Math.round(frames[Math.floor(frames.length*.95)] || 0),
            longFrames: frames.filter(x => x > 50).length, longTasks: qa.tasks.length,
            maxTask: Math.round(Math.max(0,...qa.tasks)) };
        });
        const after = await cdp.send('Performance.getMetrics');
        const metrics = data => Object.fromEntries(data.metrics.map(m => [m.name,m.value]));
        const a = metrics(before), b = metrics(after);
        console.log(JSON.stringify({ width, ...result, layoutMs: Math.round(1000*(b.LayoutDuration-a.LayoutDuration)),
          styleMs: Math.round(1000*(b.RecalcStyleDuration-a.RecalcStyleDuration)) }));
        assert.ok(result.scrollWidth <= result.width, 'Horizontal overflow');
        if (result.height > 844) assert.ok(result.y > start, 'Scroll did not advance');
        if (out) { fs.mkdirSync(out,{recursive:true}); await page.screenshot({path:path.join(out,'scroll-'+width+'.png')}); }
      } finally { await context.close(); }
  }
}
