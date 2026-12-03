import { chromium } from 'playwright-core';

const URL = 'http://127.0.0.1:4173/';
const OUT = '/home/user/shots/prod';
const r = { errors: [], warnings: [], reqFail: [] };

function attach(page, tag) {
  page.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(`[${tag}] ${m.text().slice(0, 240)}`);
    if (m.type() === 'warning') r.warnings.push(`[${tag}] ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => r.errors.push(`[${tag}] pageerror: ${String(e.message || e).slice(0, 240)}`));
  page.on('requestfailed', (x) => r.reqFail.push(`[${tag}] ${x.url().slice(0, 90)} ${x.failure()?.errorText}`));
}

const audit = () => {
  const de = document.documentElement;
  const bad = [];
  document.querySelectorAll('body *').forEach((el) => {
    const s = getComputedStyle(el);
    if (s.position === 'fixed') return;
    const box = el.getBoundingClientRect();
    if (box.width > 1 && box.right > window.innerWidth + 2) {
      // is it clipped by an ancestor with overflow hidden?
      let n = el.parentElement;
      let clipped = false;
      while (n) {
        const cs = getComputedStyle(n);
        if (cs.overflowX === 'hidden' || cs.overflow === 'hidden') {
          clipped = true;
          break;
        }
        n = n.parentElement;
      }
      if (!clipped) bad.push(`${el.tagName}.${String(el.className).split(' ')[0]} right=${Math.round(box.right)}`);
    }
  });
  return {
    scrollW: de.scrollWidth,
    clientW: de.clientWidth,
    pageH: de.scrollHeight,
    unclippedOverflowers: bad.slice(0, 6),
    imgs: document.querySelectorAll('img').length,
    fonts: document.fonts.check('10px "Press Start 2P"') && document.fonts.check('12px "JetBrains Mono"'),
    canvasCount: document.querySelectorAll('canvas').length,
    hasCursor: de.classList.contains('has-cursor'),
    sections: [...document.querySelectorAll('main section[id]')].map((s) => s.id),
    emptyOrPlaceholder: [...document.querySelectorAll('a[href]')]
      .map((a) => a.getAttribute('href'))
      .filter((h) => h === '' || h === '#' || h.includes('YOUR_') || h.includes('undefined')),
  };
};

// moves the real mouse onto an element after centring it (no force-hover)
async function hoverEl(page, locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(250);
  const b = await locator.boundingBox();
  await page.mouse.move(b.x + b.width / 2 - 1, b.y + b.height / 2 - 1, { steps: 3 });
  await page.waitForTimeout(120);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 });
  await page.waitForTimeout(320);
  return b;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  timeout: 60000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});

/* =============================== DESKTOP =============================== */
const block = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    r[name] = `BLOCK FAILED: ${String(e.message || e).slice(0, 260)}`;
  }
};
await block('desktop', async () => {
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
attach(page, 'desktop');
await page.addInitScript(() => (window.__t0 = performance.now()));
await page.goto(URL, { waitUntil: 'load' });
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
r.bootMs = await page.evaluate(() => Math.round(performance.now() - window.__t0));
await page
  .waitForFunction(
    () => document.querySelector('#hero-canvas canvas') || document.querySelector('#hero-canvas button'),
    null,
    { timeout: 15000 }
  )
  .catch(() => {});
const heroMode = () => page.evaluate(() => (document.querySelector('#hero-canvas canvas') ? 'canvas' : 'fallback'));
r.hero3dEarly = await heroMode();
// the app's GPU probe retries, so a first-frame fallback can legitimately turn
// into 3D a moment later — report the settled state, not the transient one
for (let i = 0; i < 30 && (await heroMode()) !== 'canvas'; i += 1) await page.waitForTimeout(250);
r.hero3d = await heroMode();
r.hero3dRecovered = r.hero3dEarly === 'fallback' && r.hero3d === 'canvas';
await page.waitForTimeout(900);
r.desktop = await page.evaluate(audit);
r.heroFit = await page.evaluate(() => {
  const hero = document.getElementById('boot-home');
  const b = hero.getBoundingClientRect();
  const term = document.querySelector('#pxl-term')?.getBoundingClientRect();
  return { heroH: Math.round(b.height), vh: innerHeight, terminalBottom: term ? Math.round(term.bottom) : null, termVisible: term ? term.bottom <= innerHeight : null };
});
r.lockedSlot = await page.evaluate(() => {
  const el = document.querySelector('[data-cartridge="locked"]');
  if (!el) return null;
  const b = el.getBoundingClientRect();
  const svg = el.querySelector('svg');
  return { h: Math.round(b.height), w: Math.round(b.width), hasArt: !!svg, rects: svg ? svg.querySelectorAll('rect').length : 0, text: el.innerText.replace(/\n+/g, ' | ').slice(0, 90) };
});
await page.screenshot({ path: `${OUT}/01-hero.png` });

// hero 3D present + terminal works
r.heroCanvas = await page.evaluate(() => {
  const c = document.querySelector('#hero-canvas canvas');
  if (!c) return null;
  const b = c.getBoundingClientRect();
  return { w: c.width, h: c.height, cssW: Math.round(b.width), cssH: Math.round(b.height) };
});
await page.fill('#pxl-term', 'ls projects');
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
r.terminal = await page.evaluate(() => {
  const out = document.querySelector('[aria-label="Terminal output"]');
  return { printed: (out?.innerText || '').includes('AGENTIC_SDLC'), text: (out?.innerText || '').slice(-90) };
});

// cursor: state over cartridge
const cart = page.locator('[data-cartridge]').first();
const cb = await hoverEl(page, cart);
r.cursorOverCart = await page.evaluate(() => document.querySelector('.pxl-cursor')?.innerText.trim() || null);
await page.screenshot({ path: `${OUT}/02-cursor-project.png`, clip: { x: Math.max(0, cb.x - 60), y: Math.max(0, cb.y - 20), width: 620, height: 460 } });

// modal open / escape / backdrop
await cart.click();
await page.waitForTimeout(700);
r.modalOpen = await page.evaluate(() => {
  const d = document.querySelector('[role="dialog"]');
  if (!d) return { present: false };
  const b = d.getBoundingClientRect();
  return {
    present: true,
    fits: b.top >= 0 && b.bottom <= innerHeight + 1,
    focusOn: document.activeElement?.getAttribute('aria-label'),
    locked: document.body.classList.contains('is-locked'),
    github: !!d.querySelector('a[href*="github"]'),
  };
});
await page.screenshot({ path: `${OUT}/03-modal.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
r.afterEsc = await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]'), locked: document.body.classList.contains('is-locked') }));
await cart.click();
await page.waitForTimeout(700);
await page.mouse.click(14, 450);
await page.waitForTimeout(600);
r.afterBackdrop = await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]') }));

// filter — click the chip, then wait for the grid to reach the expected size.
// A plain sleep used to sample mid-reveal and mis-report an unfiltered grid.
const clickChip = async (text, expect) => {
  const chip = page.locator('#projects button', { hasText: text }).first();
  await chip.click();
  const count = async () => page.locator('[data-cartridge]').count();
  let got = await count();
  let retried = false;
  if (expect !== null && got !== expect) {
    // the reveal may still have been shifting the chip under the cursor
    await page.waitForTimeout(400);
    await chip.click();
    retried = true;
    for (let i = 0; i < 20 && got !== expect; i += 1) {
      await page.waitForTimeout(120);
      got = await count();
    }
  } else {
    await page.waitForTimeout(250);
    got = await count();
  }
  const titles = (await page.locator('#projects li h3').allInnerTexts()).map((t) => t.trim());
  return { count: got, titles, retried };
};

r.filter = { all: await page.locator('[data-cartridge]').count() };
r.filter.vision = await clickChip('COMPUTER VISION', 2);
r.filter.backToAll = await clickChip('ALL', r.filter.all);
await page.evaluate(() => document.getElementById('projects').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/04-projects.png` });

// skills: hover a constellation node and confirm the inspector updates
await page.evaluate(() => document.getElementById('skills').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(700);
const node = page.locator('[data-skill-node]').nth(1);
await hoverEl(page, node);
r.skillsHover = await page.evaluate(() => document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 80));
await page.screenshot({ path: `${OUT}/05-skills.png` });
// click to pin, move away, still pinned
await node.click();
await page.mouse.move(100, 120);
await page.waitForTimeout(400);
r.skillsPinned = await page.evaluate(() => document.querySelector('[data-inspector]')?.innerText.trim().slice(0, 60));
// module switch
await page.locator('[role="tab"]').nth(5).click();
await page.waitForTimeout(500);
r.skillsModule = await page.evaluate(() => document.querySelector('[role="tabpanel"] h3')?.innerText);

// experience
await page.evaluate(() => document.getElementById('experience').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/06-experience.png` });
r.expToggle = await page.evaluate(() => {
  const b = document.querySelector('#experience button[aria-expanded]');
  const before = b.getAttribute('aria-expanded');
  b.click();
  return { before };
});
await page.waitForTimeout(600);
r.expToggle.after = await page.evaluate(() => document.querySelector('#experience button[aria-expanded]').getAttribute('aria-expanded'));

// about + contact shots
await page.evaluate(() => document.getElementById('about').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/07-about.png` });
await page.evaluate(() => document.getElementById('contact').scrollIntoView({ block: 'start' }));
await page.waitForTimeout(1100);
await page.screenshot({ path: `${OUT}/08-contact.png` });
r.contact = await page.evaluate(() => ({
  canvas: !!document.querySelector('#contact canvas'),
  links: [...document.querySelectorAll('#contact a[href]')].map((a) => a.getAttribute('href')).slice(0, 6),
}));
r.desktopFinal = await page.evaluate(audit);

// konami + print
for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
await page.waitForTimeout(500);
r.konami = await page.evaluate(() => document.documentElement.getAttribute('data-dev') === '');
await page.emulateMedia({ media: 'print' });
r.print = await page.evaluate(() => {
  const s = document.querySelector('.print-sheet');
  const hud = document.querySelector('header');
  return { visible: !!s && getComputedStyle(s).display !== 'none', hud: getComputedStyle(hud).display, h2: s.querySelectorAll('h2').length, li: s.querySelectorAll('li').length };
});
await page.emulateMedia({ media: 'screen' });
await ctx.close();
});

/* =============================== MOBILE / TABLET =============================== */
await block('touch', async () => {
for (const vp of [
  { name: 'mobile', width: 390, height: 844, dsf: 3 },
  { name: 'small', width: 320, height: 700, dsf: 2 },
  { name: 'tablet', width: 834, height: 1112, dsf: 2 },
]) {
  const c = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: vp.dsf });
  const p = await c.newPage();
  attach(p, vp.name);
  await p.goto(URL, { waitUntil: 'load' });
  await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  await p.waitForTimeout(1200);
  r[vp.name] = await p.evaluate(audit);
  await p.screenshot({ path: `${OUT}/${vp.name}-01-hero.png` });

  // menu → nav scroll. The toggle is addressed by its accessible name, not by
  // aria-controls (which the app deliberately omits while the drawer is closed,
  // so an idref never points at a non-existent element).
  const burger = p.locator('button[aria-label*="navigation menu" i]').first();
  {
    if (!(await burger.count())) throw new Error(`${vp.name}: mobile menu toggle not found — drawer check would be skipped`);
    await burger.tap();
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${OUT}/${vp.name}-02-menu.png` });
    await p.locator('#mobile-menu button').filter({ hasText: 'PROJECTS' }).first().tap();
    await p.waitForTimeout(1200);
    r[vp.name].menu = await p.evaluate(() => {
      const rect = document.getElementById('projects')?.getBoundingClientRect();
      return { menuGone: !document.getElementById('mobile-menu'), topOffset: rect ? Math.round(rect.top) : null, scrollY: Math.round(scrollY), locked: document.body.classList.contains('is-locked') };
    });
    if (!r[vp.name].menu) throw new Error(`${vp.name}: drawer check produced no result`);
  }

  // modal on touch
  const mc = p.locator('[data-cartridge]').first();
  await mc.scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${vp.name}-03-projects.png` });
  await mc.tap();
  await p.waitForTimeout(900);
  r[vp.name].modal = await p.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    if (!d) return { present: false };
    const b = d.getBoundingClientRect();
    const close = d.querySelector('button[aria-label="Close project window"]')?.getBoundingClientRect();
    const small = [...d.querySelectorAll('button,a')].filter((el) => {
      const x = el.getBoundingClientRect();
      return x.height > 0 && x.height < 32;
    }).map((el) => `${el.tagName}:${el.textContent.trim().slice(0, 14)}=${Math.round(el.getBoundingClientRect().height)}`);
    return { present: true, w: Math.round(b.width), h: Math.round(b.height), fitsH: b.height <= innerHeight + 1, fitsW: Math.round(b.width) <= innerWidth + 1, closeH: close ? Math.round(close.height) : null, tooSmallTargets: small.slice(0, 4) };
  });
  await p.screenshot({ path: `${OUT}/${vp.name}-04-modal.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);

  for (const id of ['about', 'skills', 'experience', 'contact']) {
    await p.evaluate((sel) => document.getElementById(sel).scrollIntoView({ block: 'start' }), id);
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/${vp.name}-0${5 + ['about', 'skills', 'experience', 'contact'].indexOf(id)}-${id}.png` });
  }
  r[vp.name].final = await p.evaluate(audit);
  await c.close();
}
});

/* =============================== REDUCED MOTION =============================== */
const rc = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const rp = await rc.newPage();
attach(rp, 'reduced');
await rp.addInitScript(() => (window.__t0 = performance.now()));
await rp.goto(URL, { waitUntil: 'load' });
await rp.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
r.reduced = await rp.evaluate(() => ({
  bootMs: Math.round(performance.now() - window.__t0),
  hero: !!document.querySelector('#boot-home h1'),
  canvas: document.querySelectorAll('canvas').length,
  scanlineOpacity: getComputedStyle(document.documentElement).getPropertyValue('--scan-op').trim(),
}));
await rp.screenshot({ path: `${OUT}/reduced.png` });
await rc.close();

await browser.close();
const required = ['errors','reqFail','heroFit','filter','modalOpen','afterEsc','desktop','mobile','small','tablet','reduced','konami','print','contact'];
r.missingChecks = required.filter((k) => r[k] === undefined);
if (['mobile','small','tablet'].some((v) => !r[v]?.menu)) r.missingChecks.push('drawer');
if (['mobile','small','tablet'].some((v) => !r[v]?.modal?.present)) r.missingChecks.push('touch-modal');
if (r.missingChecks.length) console.error('MISSING CHECKS:', r.missingChecks.join(', '));
console.log(JSON.stringify(r, null, 1));
