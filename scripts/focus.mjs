import { chromium } from 'playwright-core';

const URL = 'http://127.0.0.1:4173/';
const OUT = '/home/user/shots/prod';
const out = { errors: [] };
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => out.errors.push('pageerror: ' + String(e.message).slice(0, 200)));
page.on('console', (m) => {
  if (m.type() === 'error') out.errors.push('console: ' + m.text().slice(0, 200));
});

await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
out.bootSelfReport = await page.evaluate(() => window.__bootMs ?? null);

/* ------------------------- modal lifecycle ------------------------- */
const cart = page.locator('[data-cartridge]').first();
await cart.scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
await cart.click();
await page.waitForTimeout(800);
out.opened = await page.evaluate(() => ({
  dialog: !!document.querySelector('[role="dialog"]'),
  overlayPe: getComputedStyle(document.querySelector('[role="dialog"]').parentElement).pointerEvents,
}));
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
out.afterEsc = await page.evaluate(() => ({
  dialog: !!document.querySelector('[role="dialog"]'),
  overlayPresent: !!document.querySelector('[role="dialog"]'),
  bodyLock: document.body.classList.contains('is-locked'),
}));
// clicks on the page right after closing must land
await page.locator('[data-cartridge]').nth(1).click();
await page.waitForTimeout(700);
out.reopenedSecond = await page.evaluate(() => ({
  dialog: !!document.querySelector('[role="dialog"]'),
  title: document.querySelector('[role="dialog"] h2')?.textContent?.slice(0, 40),
  bodyLock: document.body.classList.contains('is-locked'),
}));
// close via the X button
await page.locator('[role="dialog"] button[aria-label="Close project window"]').click();
await page.waitForTimeout(500);
out.afterX = await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]'), lock: document.body.classList.contains('is-locked') }));
// backdrop click
await cart.click();
await page.waitForTimeout(700);
await page.mouse.click(12, 450);
await page.waitForTimeout(500);
out.afterBackdrop = await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]') }));
// internal scrolling of a long window at a short viewport
await page.setViewportSize({ width: 1200, height: 620 });
await cart.click();
await page.waitForTimeout(700);
out.internalScroll = await page.evaluate(() => {
  const d = document.querySelector('[role="dialog"]');
  const scroller = [...d.querySelectorAll('*')].find((el) => el.scrollHeight > el.clientHeight + 20);
  if (!scroller) return { found: false };
  const before = scroller.scrollTop;
  scroller.scrollTop = 400;
  return { found: true, scrolled: scroller.scrollTop !== before, panelH: Math.round(d.getBoundingClientRect().height), vh: innerHeight };
});
await page.screenshot({ path: `${OUT}/03b-modal-short-viewport.png` });
await page.keyboard.press('Escape');
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(400);

/* ------------------------- skills inspector ------------------------- */
await page.evaluate(() => document.getElementById('skills').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(1000);
const node = page.locator('[data-skill-node]').nth(3);
const nb = await node.boundingBox();
out.nodeBox = nb && { x: Math.round(nb.x), y: Math.round(nb.y), w: Math.round(nb.width), h: Math.round(nb.height) };
out.atNodeCentre = await page.evaluate(
  ({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return el ? `${el.tagName}[${el.getAttribute('data-skill-node') || el.className?.toString().slice(0, 40)}]` : 'NONE';
  },
  { x: nb.x + nb.width / 2, y: nb.y + nb.height / 2 }
);
// 1) synthetic hover: verifies the component contract
out.synthetic = await node.evaluate((el) => {
  el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
  return new Promise((res) => setTimeout(() => res(document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 70)), 150));
});
// 2) real mouse hover onto the element
await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2, { steps: 4 });
await page.waitForTimeout(300);
out.realHover = await page.evaluate(() => document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 70));
await page.screenshot({ path: `${OUT}/05b-skills-hover.png` });
// 3) click pins it, then moving away keeps it
await page.mouse.click(nb.x + nb.width / 2, nb.y + nb.height / 2);
await page.waitForTimeout(300);
await page.mouse.move(60, 200, { steps: 3 });
await page.waitForTimeout(400);
out.pinnedAfterLeave = await page.evaluate(() => document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 70));
// 4) keyboard focus reveals it too
await page.locator('[data-skill-node]').first().focus();
await page.waitForTimeout(300);
out.focusReveal = await page.evaluate(() => document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 70));

/* ------------------------- hover states on nav / links ------------------------- */
const navBtn = page.locator('header nav button').nth(2);
await navBtn.hover();
await page.waitForTimeout(250);
out.cursorOverNav = await page.evaluate(() => document.querySelector('.pxl-cursor')?.innerText.trim() || '(arrow, no label)');
const aboutLink = page.locator('#about a, #about button').first();
await aboutLink.hover();
await page.waitForTimeout(250);
out.cursorOverAbout = await page.evaluate(() => document.querySelector('.pxl-cursor')?.innerText.trim() || '(arrow, no label)');

/* ------------------------- sound toggle persistence ------------------------- */
await page.locator('header button[aria-label^="Interface sound"]').first().click();
await page.waitForTimeout(200);
out.sound = await page.evaluate(() => ({
  pressed: document.querySelector('header button[aria-label^="Interface sound"]')?.getAttribute('aria-pressed'),
  stored: localStorage.getItem('pxl:sound'),
}));
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1500);
out.soundPersist = await page.evaluate(() =>
  document.querySelector('header button[aria-label^="Interface sound"]')?.getAttribute('aria-pressed')
);

/* ------------------------- hero cartridge click (3D raycast) ------------------------- */
await page.evaluate(() => document.getElementById('boot-home').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(1200);
/*
 * The hero self-heals to a canvas on a later GPU attempt, which can land after this
 * block starts. Wait for it so `heroMode` describes what was actually measured — a
 * "canvas: false" line next to a successful sweep used to read like a contradiction.
 */
await page
  .waitForFunction(() => !!document.querySelector('#hero-canvas canvas'), null, { timeout: 25000, polling: 250 })
  .catch(() => {});
const heroMode = await page.evaluate(() => ({
  canvas: !!document.querySelector('#hero-canvas canvas'),
  canvases: document.querySelectorAll('#hero-canvas canvas').length,
  drawingBuffer: (() => {
    const c = document.querySelector('#hero-canvas canvas');
    const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
    return gl ? [gl.drawingBufferWidth, gl.drawingBufferHeight] : null;
  })(),
}));
out.heroModeBefore3DSweep = heroMode;
const cv = await page.locator('#hero-canvas canvas').first().boundingBox();
if (!cv) out.notMeasured = ['hero 3D hover (no canvas mounted in this run)'];
// The suite used Tab/Escape earlier, which switches the app into keyboard-nav
// (custom cursor hidden, native caret restored). A real pointer press clears it.
await page.mouse.move(24, 24);
await page.mouse.down();
await page.mouse.up();
await page.waitForTimeout(300);
out.keyboardNavBeforeSweep = await page.evaluate(() => document.documentElement.classList.contains('keyboard-nav'));
// sweep the pointer over the right side where the cartridge floats
let hit = null;
const labels = [];
// Click across the canvas and look for the outcome the user cares about (a
// window opening). Label-guessing on a coarse grid was too flimsy: the hit
// area sits between sample points. scripts/raycast.mjs stays the fine probe.
outer: for (let gx = 0; gx <= 14; gx += 1) {
  for (let gy = 0; gy <= 16; gy += 1) {
    const fx = +(0.95 - gx * 0.045).toFixed(3);
    const fy = +(0.06 + gy * 0.046).toFixed(3);
    const x = cv.x + cv.width * fx;
    const y = cv.y + cv.height * fy;
    await page.mouse.move(x, y, { steps: 1 });
    await page.waitForTimeout(35);
    const label = await page.evaluate(() => document.querySelector('.pxl-cursor')?.innerText.trim() || '');
    if (label && !labels.includes(label)) labels.push(label);
    if (!label.includes('INSPECT')) continue;
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(600);
    const state = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      return { dialog: !!d, title: d?.querySelector('h2')?.innerText.trim().slice(0, 42) ?? null };
    });
    if (state.dialog) {
      hit = { fx, fy };
      out.cartridgeModal = state;
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      break outer;
    }
  }
}
out.cartridgeHit = hit;
// this sweep is a coarse grid; scripts/raycast.mjs is the definitive 3D probe
out.cartridgeLabelsSeen = labels.slice(0, 6);
// an empty sweep is not a pass and not a bug report: say so explicitly
if (!hit && cv) out.notMeasured = [...(out.notMeasured ?? []), 'hero 3D hover (canvas present, coarse grid missed the hitbox — see scripts/raycast.mjs)'];
out.notMeasured = out.notMeasured ?? [];
if (hit) {
  await page.screenshot({ path: `${OUT}/01b-hero-cartridge-hover.png` });
  /*
   * Re-click the same mesh to prove the path is repeatable, but re-read the canvas
   * rect first: closing a modal drops the scroll lock and re-layouts the page, so the
   * coordinates captured before it can land a few pixels off the hitbox. That stale
   * read used to overwrite the sweep's own (valid) result and look like a regression.
   */
  const cv2 = (await page.locator('#hero-canvas canvas').first().boundingBox()) ?? cv;
  /*
   * One click is not enough to be a trustworthy claim: the raycast runs on the render
   * loop, and on a software renderer the first attempt can land in a frame where the
   * scene has not caught up after the modal closed (this check went red once and green
   * on an identical re-run). Retry a couple of cells around the swept point, and report
   * how many tries it took — a hit on attempt 3 is still a hit, a null after all of
   * them is the real signal.
   */
  let tries = 0;
  for (const [ox, oy] of [[0, 0], [0.015, 0], [-0.015, 0.02], [0.02, -0.02]]) {
    tries += 1;
    const fx = Math.min(0.98, Math.max(0.02, hit.fx + ox));
    const fy = Math.min(0.98, Math.max(0.02, hit.fy + oy));
    await page.mouse.click(cv2.x + cv2.width * fx, cv2.y + cv2.height * fy);
    await page.waitForTimeout(900);
    if (await page.locator('[role="dialog"]').count()) break;
  }
  out.cartridgeReClickTries = tries;
  out.cartridgeReClick = await page.evaluate(() => ({
    dialog: !!document.querySelector('[role="dialog"]'),
    title: document.querySelector('[role="dialog"] h2')?.textContent?.slice(0, 40),
  }));
  await page.keyboard.press('Escape');
}

/* ---- verdict: what has to be true for this file to count as a pass ---- */
const verdict = {
  'keyboard focus reveals content': !!out.focusReveal && out.focusReveal !== 'EMPTY',
  'cursor label over nav': out.cursorOverNav === 'FOLLOW',
  'sound toggle press + store': out.sound?.pressed === 'true' && out.sound?.stored === 'on',
  'sound survives reload': out.soundPersist === 'true',
  'hero canvas mounted for the sweep': out.heroModeBefore3DSweep?.canvas === true,
  'cartridge hover + click opens a window': !!out.cartridgeHit && out.cartridgeModal?.dialog === true,
  '3D sweep measured at all': (out.notMeasured ?? []).length === 0,
};
console.log(JSON.stringify(out, null, 1));
console.log(JSON.stringify(verdict, null, 1));
const bad = Object.entries(verdict).filter(([, ok]) => !ok).map(([k]) => k);
if (out.cartridgeReClick && out.cartridgeReClick.dialog !== true) {
  bad.push('repeat click after re-layout did not open a window (out.cartridgeReClick)');
}
console.log(bad.length ? `FAIL:\n - ${bad.join('\n - ')}` : 'PASS — focus, cursor labels, sound opt-in and the hero hitbox all behave');
await browser.close();
