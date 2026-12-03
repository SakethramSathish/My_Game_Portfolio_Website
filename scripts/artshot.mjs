/* renders every project cover from the REAL built page, big, for eyeballing */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
mkdirSync('/home/user/shots/art', { recursive: true });
const browser = await chromium.launch({
  executablePath: '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });

// --- 1. does the boot replay on a plain load, and how long does it take?
const bootSeen = await page.evaluate(() => !!document.querySelector('[data-boot-screen]') || document.body.classList.contains('is-booting'));
await page.waitForTimeout(300);
const bootMid = await page.evaluate(() => ({
  booting: document.body.classList.contains('is-booting'),
  lines: document.querySelectorAll('[class*="boot"] li, [class*="boot-line"]').length,
}));

// skip like a visitor
await page.keyboard.press('Space');
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 9000 });
const afterSkip = await page.evaluate(() => ({
  booting: document.body.classList.contains('is-booting'),
  bootMs: window.__bootMs ?? null,
  hasCursorClass: document.documentElement.classList.contains('has-cursor'),
}));
console.log(JSON.stringify({ bootSeen, bootMid, afterSkip }));

await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await page.waitForTimeout(1600);

const cards = page.locator('#projects [data-cartridge]');
const n = await cards.count();
console.log('cards found:', n);
for (let i = 0; i < n; i += 1) {
  const c = cards.nth(i);
  const id = await c.getAttribute('data-cartridge');
  const art = c.locator('svg[role="img"]').first();
  // element screenshots, not clipped page ones: with nine cartridges most covers
  // sit below the fold and a clip there is "outside the resulting image".
  const box = (await art.count()) ? await art.boundingBox() : null;
  if (await art.count()) await art.screenshot({ path: `/home/user/shots/art/${i}-${id}.png` });
  const label = await art.getAttribute('aria-label').catch(() => null);
  console.log(`${i} ${id}: art=${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'MISSING'} label="${label}"`);
}
await page.locator('#projects ul').screenshot({ path: '/home/user/shots/art/grid.png' });

// --- 2. the cursor, measured the way a visitor experiences it
const before = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('has-cursor'), armed: document.documentElement.dataset.cursorArmed ?? null }));
await page.mouse.move(400, 400);
await page.waitForTimeout(60);
const mid = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('has-cursor'), armed: document.documentElement.dataset.cursorArmed ?? null, pos: (() => { const el = document.querySelector('[data-cursor-root],[class*="cursor"]'); return el ? getComputedStyle(el).transform : 'no node'; })() }));
await page.mouse.move(760, 520);
await page.waitForTimeout(120);
const after = await page.evaluate(() => {
  const el = document.querySelector('[class*="pixel-cursor"],[data-cursor-root]');
  return { cls: document.documentElement.classList.contains('has-cursor'), armed: document.documentElement.dataset.cursorArmed ?? null, tracked: document.documentElement.dataset.cursorTracking ?? null, transform: el ? el.style.transform : 'no node', nativeCursor: getComputedStyle(document.documentElement).cursor };
});
// click into a project to see the modal art too
await page.locator('#projects [data-cartridge]').first().click();
await page.waitForTimeout(900);
const modal = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { open: true, imgs: d.querySelectorAll('svg[role="img"]').length } : { open: false }; });
if (modal.open) await page.screenshot({ path: '/home/user/shots/art/modal.png' });
console.log(JSON.stringify({ cursorBeforeAnyMove: before, cursorAfterOneMove: mid, cursorAfterTwoMoves: after, modal }, null, 1));
console.log('errors:', errors.length ? errors.slice(0, 4) : 'none');
await browser.close();
