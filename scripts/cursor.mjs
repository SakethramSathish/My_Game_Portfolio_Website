/*
 * Cursor + boot regression test.
 *
 * The bug this guards: the custom pointer is only allowed to replace the OS cursor
 * once it has PROVEN it can follow it. An earlier build hid the native cursor on any
 * fine-pointer device, so in an embedded frame that swallowed pointer events the
 * visitor was left with a fake cursor frozen in the top-left and no real one.
 * Run:  node scripts/cursor.mjs [base]
 */
import { chromium, devices } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const EXEC = '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome';
const flags = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const results = [];
const ok = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${JSON.stringify(detail)}` : ''}`);
};

const read = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.pxl-cursor');
    const r = el?.getBoundingClientRect();
    return {
      present: !!el,
      hasClass: document.documentElement.classList.contains('has-cursor'),
      armed: document.documentElement.dataset.cursorArmed ?? null,
      tracking: el?.dataset.cursorTracking ?? null,
      state: el?.dataset.cursorState ?? null,
      transform: el ? el.style.transform : null,
      opacity: el ? getComputedStyle(el).opacity : null,
      native: getComputedStyle(document.documentElement).cursor,
      rect: r ? { left: Math.round(r.left * 100) / 100, top: Math.round(r.top * 100) / 100 } : null,
    };
  });

const browser = await chromium.launch({ executablePath: EXEC, args: flags });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });

/* --- 1. the boot screen plays on a normal load -------------------------------- */
const bootOnLoad = await page.evaluate(() => document.body.classList.contains('is-booting'));
await page.keyboard.press('Space'); // a visitor who wants in is never gated
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 9000 });
const bootMs = await page.evaluate(() => window.__bootMs ?? null);
ok('boot plays on load + skips on key', bootOnLoad && bootMs !== null && bootMs < 900, { bootOnLoad, bootMsAfterSkip: bootMs });

await page.reload({ waitUntil: 'networkidle' });
const bootAgain = await page.evaluate(() => ({ booting: document.body.classList.contains('is-booting'), cls: document.body.className }));
ok('boot replays on every refresh (no sessionStorage latch)', bootAgain.booting, bootAgain);
await page.keyboard.press('Space');
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 9000 });

/* --- 2. unarmed state: the OS cursor must still be visible ------------------- */
await page.reload({ waitUntil: 'networkidle' });
await page.keyboard.press('Space');
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 9000 });
await page.waitForTimeout(150);
const idle = await read(page);
ok('no cursor:none before the pointer is proven', idle.hasClass === false && idle.native !== 'none', idle);
ok('fake cursor parked + invisible while unarmed', idle.present && idle.opacity === '0' && /-200px/.test(idle.transform ?? ''), { opacity: idle.opacity, transform: idle.transform });

/* --- 3. a stream of events at ONE coordinate must never arm ------------------
 * This is the shape of the original failure: an embedded pane that reports the same
 * coordinate forever. A single frozen sample is not proof the pointer is trackable. */
await page.evaluate(async () => {
  for (let i = 0; i < 25; i += 1) {
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 600, clientY: 300, pointerType: 'mouse', bubbles: true }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 600, clientY: 300, bubbles: true }));
    await new Promise((r) => setTimeout(r, 4));
  }
});
await page.waitForTimeout(120);
const stuck = await read(page);
ok('25 moves at identical coords never arm (the old bug)', stuck.hasClass === false && stuck.armed !== '1' && stuck.opacity === '0', stuck);

/* --- 4. two distinct coordinates arm, and it tracks exactly ------------------ */
await page.mouse.move(601, 301);
await page.waitForTimeout(120);
const armed = await read(page);
ok('arms after two distinct coordinates', armed.hasClass === true && armed.armed === '1' && armed.tracking === '1', armed);
ok('native cursor hidden only once armed', armed.native === 'none', { native: armed.native });

const sweep = [[900, 300], [340, 640], [1200, 820], [120, 120], [777, 456]];
const deltas = [];
for (const [x, y] of sweep) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(60);
  const s = await read(page);
  deltas.push({ want: [x, y], got: s.rect, dx: Math.abs(s.rect.left - x), dy: Math.abs(s.rect.top - y) });
}
const worst = Math.max(...deltas.map((d) => Math.max(d.dx, d.dy)));
ok('pointer position exact (worst drift <= 2px, no spring lag)', worst <= 2, { worstPx: worst, sample: deltas[1] });

/* --- 5. per-element states still work ---------------------------------------- */
await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(900);
const card = page.locator('#projects [data-cartridge]').first();
await card.hover();
await page.waitForTimeout(250);
const hovered = await read(page);
ok('hovering a project switches the pointer state', hovered.state === 'project', { state: hovered.state });
const link = page.locator('#projects a[href]').first();
if (await link.count()) {
  await link.hover();
  await page.waitForTimeout(200);
  ok('hovering a link switches to FOLLOW', (await read(page)).state === 'link', { state: (await read(page)).state });
}

/* --- 6. watchdog: if writes stop sticking, hand the pointer back to the OS ---- */
await page.addStyleTag({ content: '.pxl-cursor{transform:none !important}' });
for (let i = 0; i < 40; i += 1) await page.mouse.move(200 + i * 12, 200 + i * 9);
await page.waitForTimeout(150);
const rescued = await read(page);
ok('drift watchdog restores the native cursor when writes do not stick', rescued.hasClass === false && rescued.native !== 'none', { hasClass: rescued.hasClass, native: rescued.native, armed: rescued.armed });
for (let i = 0; i < 30; i += 1) await page.mouse.move(900 + i * 7, 300 + i * 5);
await page.waitForTimeout(150);
const stayed = await read(page);
ok('the given-up cursor is not re-armed by later movement (latched)', stayed.hasClass === false && stayed.native !== 'none', { hasClass: stayed.hasClass, native: stayed.native });
await page.evaluate(() => document.querySelector('.pxl-cursor')?.getBoundingClientRect());

/* --- 7. touch devices get no custom cursor at all ---------------------------- */
const tctx = await browser.newContext({ ...devices['iPhone 13'] });
const tpage = await tctx.newPage();
await tpage.goto(BASE, { waitUntil: 'networkidle' });
await tpage.keyboard.press('Space').catch(() => {});
await tpage.waitForTimeout(1800);
const touch = await tpage.evaluate(() => ({
  present: !!document.querySelector('.pxl-cursor'),
  hasClass: document.documentElement.classList.contains('has-cursor'),
  native: getComputedStyle(document.documentElement).cursor,
}));
await tpage.touchscreen.tap(200, 400);
await tpage.waitForTimeout(200);
const touchAfter = await tpage.evaluate(() => document.documentElement.classList.contains('has-cursor'));
ok('touch never arms the custom cursor', touch.present === false && touch.hasClass === false && !touchAfter && touch.native !== 'none', { ...touch, afterTap: touchAfter });

console.log('console errors:', errors.length ? errors.slice(0, 5) : 'none');
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} cursor checks passed`);
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
