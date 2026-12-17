/**
 * scripts/volshot.mjs — visual review for the HUD volume fader. NOT a gate.
 *
 * Hovers the sound chip (and separately focuses it by keyboard) and crops the header, because a
 * disclosure that only exists on :hover is invisible to every other screenshot tool in this folder —
 * and the thing most likely to be wrong about it is placement: clipping under the header edge, or
 * horizontal overflow at 320px.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
mkdirSync('/home/user/shots/volume', { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
for (const [w, h, dsf] of [[1440, 900, 2], [390, 844, 3], [320, 700, 2]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
  await ctx.addInitScript(() => {
    localStorage.setItem('pxl:sound', 'on');
    localStorage.setItem('pxl:volume', '0.6');
  });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'load' });
  await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 });
  await p.waitForTimeout(400);
  const wrap = p.locator('[data-volume-wrap]').first();
  await p.screenshot({ path: `/home/user/shots/volume/rest-${w}.png`, clip: { x: 0, y: 0, width: w, height: 120 } });
  await wrap.hover();
  await p.waitForTimeout(260);
  await p.screenshot({ path: `/home/user/shots/volume/hover-${w}.png`, clip: { x: 0, y: 0, width: w, height: 190 } });
  const m = await p.evaluate(() => {
    const panel = document.querySelector('[data-volume-wrap] [data-volume-panel]');
    const r = panel.getBoundingClientRect();
    return {
      vis: getComputedStyle(panel).visibility,
      box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      overflowsRight: r.right > document.documentElement.clientWidth + 0.5,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      thumbIs26: document.querySelector('input[data-volume="range"]').getBoundingClientRect().height,
      readout: document.querySelector('[data-volume-readout]').textContent.trim(),
    };
  });
  console.log(`${w}px ${JSON.stringify(m)}`);
  // keyboard route: focus must open it without any pointer involvement
  await p.mouse.move(2, 400);
  await p.waitForTimeout(200);
  await p.locator('[data-sound-toggle]').first().focus();
  await p.waitForTimeout(240);
  await p.keyboard.press('Tab');
  await p.waitForTimeout(160);
  const k = await p.evaluate(() => ({
    focused: document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName,
    vis: getComputedStyle(document.querySelector('[data-volume-wrap] [data-volume-panel]')).visibility,
  }));
  console.log(`  keyboard ${JSON.stringify(k)}`);
  await p.screenshot({ path: `/home/user/shots/volume/focus-${w}.png`, clip: { x: 0, y: 0, width: w, height: 190 } });
  await ctx.close();
}
// The chip is mounted twice — the HUD and the footer — and a hover disclosure anchored `top-full`
// behaves differently at the bottom of the document. Check the second instance instead of assuming it.
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    localStorage.setItem('pxl:sound', 'on');
    localStorage.setItem('pxl:volume', '0.35');
  });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'load' });
  await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 });
  const wraps = p.locator('[data-volume-wrap]');
  const n = await wraps.count();
  const foot = wraps.nth(n - 1);
  await foot.scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await foot.hover();
  await p.waitForTimeout(260);
  const m = await p.evaluate(() => {
    const ws = [...document.querySelectorAll('[data-volume-wrap]')];
    const w = ws[ws.length - 1];
    const panel = w.querySelector('[data-volume-panel]');
    const r = panel.getBoundingClientRect();
    return {
      vis: getComputedStyle(panel).visibility,
      box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      pastViewportBottom: Math.round(r.bottom) > window.innerHeight,
      readout: panel.querySelector('[data-volume-readout]').textContent.trim(),
      stored: localStorage.getItem('pxl:volume'),
    };
  });
  console.log(`footer instance (${n} on the page) ${JSON.stringify(m)}`);
  await p.screenshot({
    path: '/home/user/shots/volume/footer-hover.png',
    clip: { x: 0, y: Math.max(0, m.box[1] - 100), width: 1440, height: 260 },
  });
  await ctx.close();
}
await b.close();
