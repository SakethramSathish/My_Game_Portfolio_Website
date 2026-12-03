import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
mkdirSync('/home/user/shots/avatar', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
try {
  for (const [w, dsf] of [[1440, 3], [390, 3]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: dsf });
    await ctx.addInitScript(() => localStorage.setItem('pxl:sound', 'off'));
    const p = await ctx.newPage();
    await p.goto(BASE, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 });
    await p.evaluate(() => document.getElementById('about')?.scrollIntoView({ block: 'start' }));
    await p.waitForTimeout(1600);
    const el = await p.$('#about img[alt*="pixel-art portrait"]');
    if (el) {
      const box = await el.boundingBox();
      await p.screenshot({ path: `/home/user/shots/avatar/avatar-${w}.png`, clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 26 } });
      console.log(`${w}px avatar box ${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.x)},${Math.round(box.y)}`);
    } else console.log(`${w}px: no avatar image found`);
    // The box alone cannot show whether the panel reads as a portrait or as a pasted-on square: judge it
    // against the IDENTITY column, and judge it in print media, where a dark panel and a light sheet meet.
    // elementHandle.screenshot() scrolls and then waits for the box to STOP moving — on a page that
    // animates forever it retries to death (60 attempts, then TimeoutError, and the browser leaked past
    // the exception). Clip the box ourselves with animations settled instead.
    // Two traps here. elementHandle.screenshot() waits for the box to stop MOVING, and this page animates
  // forever — that is the 60-retry timeout. And page.screenshot's `clip` is viewport-relative, so adding
  // scrollX/scrollY to a getBoundingClientRect() pushes the crop off the image and Playwright errors out.
  // So: let Playwright find the element but disable animations, and fall back to a viewport-relative clip.
  const shot = async (sel, path) => {
    const el = await p.$(sel);
    if (!el) return null;
    try {
      await el.screenshot({ path, animations: 'disabled', timeout: 25000 });
      return 'element';
    } catch (e) {
      const bx = await p.evaluate((q) => {
        const n = document.querySelector(q);
        const r = n.getBoundingClientRect();
        const vh = window.innerHeight;
        return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(r.width, innerWidth), height: Math.min(r.height, vh - Math.max(0, r.y)) };
      }, sel);
      if (!(bx.width > 0 && bx.height > 0)) return `skipped (box ${JSON.stringify(bx)})`;
      await p.screenshot({ path, animations: 'disabled', clip: bx });
      return `fallback ${JSON.stringify(bx)} after ${e.name}`;
    }
  };
  const sec = await p.$('#about');
    if (sec) {
      console.log(`${w}px panel via ${await shot('#about', `/home/user/shots/avatar/about-${w}.png`)}`);
      const stat = await p.evaluate(() => {
        const img = document.querySelector('#about img');
        const cs = getComputedStyle(img);
        return { opacity: cs.opacity, visibility: cs.visibility, display: cs.display, rendered: img.getBoundingClientRect().width > 0 };
      });
      console.log(`${w}px panel shot ${JSON.stringify(stat)}`);
      await p.emulateMedia({ media: 'print' });
      await p.waitForTimeout(250);
      console.log(`${w}px print via ${await shot('#about', `/home/user/shots/avatar/about-print-${w}.png`)}`);
      // Print media is not a variant of the screen page: src/index.css hides #root's children and shows only
      // .print-sheet, so measuring #about there would be measuring something deliberately display:none. The
      // question worth asking on paper is whether a dark bitmap leaks out — so assert that it does not.
      const pstat = await p.evaluate(() => {
        const about = document.getElementById('about');
        const sheet = document.querySelector('.print-sheet');
        return {
          aboutDisplay: about ? getComputedStyle(about).display : 'absent',
          sheetDisplay: sheet ? getComputedStyle(sheet).display : 'absent',
          sheetImgs: sheet ? sheet.querySelectorAll('img').length : -1,
          sheetH2: sheet ? sheet.querySelectorAll('h2').length : 0,
        };
      });
      console.log(`${w}px print media ${JSON.stringify(pstat)}`);
      if (pstat.sheetDisplay !== 'none' && pstat.sheetImgs === 0) {
        console.log(`  print sheet via ${await shot('.print-sheet', `/home/user/shots/avatar/print-${w}.png`)}`);
      } else {
        console.log(`  print: NO SHOT (sheetDisplay=${pstat.sheetDisplay}, imgs=${pstat.sheetImgs}) — a bitmap on paper would be the bug`);
      }
      await p.emulateMedia({ media: 'screen' });
    }
    await ctx.close();
  }
} finally {
await b.close();
}
