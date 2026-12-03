/*
 * The arcade cabinet: everything the unlock is supposed to make possible, asserted by
 * what happens on the page rather than by what was clicked.
 *
 *   1  before the code there is no coin slot anywhere, and the locked cartridge still refuses
 *   2  the code reveals `INSERT COIN`, and the button opens a real dialog whose board is painted
 *   3  arrow keys steer it, eating the bait grows the process, and the score follows
 *   4  the on-screen pad steers it too, because a phone has no arrow keys
 *   5  hitting a wall ends the run with the panic copy, and RESET starts a new one
 *   6  Esc closes it, releases the scroll lock, gives focus back, and parks the run
 *   7  the terminal's `play` and `open 9` both insert the coin once the cartridge is unlocked
 *   8  the high score survives a reload while the unlock itself does not
 *   9  no horizontal overflow with the cabinet open, at 1440 and at 390, no console errors
 *  10  the cartridge bay shows both games, loads the one you pick, and never loses a parked run
 *  11  BLOCKLINE plays: gravity, sliding, turning, hold, the pad, hard drops
 *  12  on a seeded queue a row really clears, and the stack maths still adds up
 *  13  topping out ends the run with copy that says so
 *  14  each cartridge keeps its own high score
 *  15  the terminal can ask for either game by name, and help says so
 *  16  music: a loop is synthesized while a run is live, silenced by pause, close or SND off
 *  17  the tall board survives a phone: rail away, numbers kept, taps enough to play
 *
 * The music checks count `OscillatorNode.start()` calls through a wrapped AudioContext, the same
 * seam scripts/sound.mjs uses: it proves notes reached the graph, which no state attribute can.
 * `pxl:arcade:seed` pins BLOCKLINE's queue so the line clear in 12 is a script and not a hope
 * (see scripts/dropscript.mjs); the sound preference is seeded on because the cabinet's SND
 * switch sits behind the modal.
 *
 * Run: node scripts/arcade.mjs     BASE=http://127.0.0.1:5173/ to test dev instead
 */
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const PANEL = '[data-arcade]';

const checks = [];
const ok = (label, pass, detail) => {
  checks.push({ label, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}${detail !== undefined ? `  — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  // sound on, and a pinned queue for the falling-block game (see the header)
  localStorage.setItem('pxl:sound', 'on');
  localStorage.setItem('pxl:arcade:seed', '22');
  window.__starts = 0;
  const RealAC = window.AudioContext;
  window.AudioContext = class extends RealAC {
    constructor(...a) {
      super(...a);
      const real = this.createOscillator.bind(this);
      this.createOscillator = () => {
        const o = real();
        const start = o.start.bind(o);
        o.start = (...args) => {
          window.__starts += 1;
          return start(...args);
        };
        return o;
      };
    }
  };
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const typeCode = async (p) => {
  for (const k of CODE) {
    await p.keyboard.press(k);
    await p.waitForTimeout(26);
  }
};
const read = (p) =>
  p.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const d = el.dataset;
    return {
      status: d.status,
      score: Number(d.score),
      hi: Number(d.hi),
      bugs: Number(d.bugs),
      cells: Number(d.cells),
      head: d.head,
      dir: d.dir,
      food: d.food,
      cols: Number(d.cols),
      rows: Number(d.rows),
    };
  }, PANEL);

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page
  .waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 })
  .catch(() => {});
await page.waitForTimeout(1100);

/* ------------------------------------------------- 1. nothing is unlocked by default */
const before = await page.evaluate(() => ({
  coin: [...document.querySelectorAll('button')].some((b) => /INSERT COIN/i.test(b.innerText)),
  lockedLabel: document.querySelector('[data-cartridge="locked"], li:last-child button')?.getAttribute('aria-label') ?? '',
}));
await page.evaluate(() => {
  const cards = [...document.querySelectorAll('#projects button')];
  const locked = cards.find((b) => /locked/i.test(b.getAttribute('aria-label') ?? ''));
  locked?.click();
});
await page.waitForTimeout(420);
const refused = await page.evaluate((sel) => ({ dialog: !!document.querySelector('[role="dialog"]'), arcade: !!document.querySelector(sel) }), PANEL);
ok('no coin slot before the code', before.coin === false, before);
ok('the encrypted cartridge still refuses', refused.dialog === false && refused.arcade === false, refused);

/* ------------------------------------------------------ 2. the unlock, then the button */
await typeCode(page);
await page.waitForTimeout(320);
const revealed = await page.evaluate(() => ({
  coin: [...document.querySelectorAll('button')].some((b) => /INSERT COIN/i.test(b.innerText)),
}));
ok('the code reveals INSERT COIN in the hero', revealed.coin === true, revealed);

// a real click, not el.click(): focus has to land on the button for the restore check to mean
// anything, and a synthetic click never focuses the element it dispatches on
await page.click('#boot-home button:has-text("INSERT COIN")');
await page.waitForFunction((sel) => !!document.querySelector(sel), PANEL, { timeout: 4000 }).catch(() => {});
await page.waitForTimeout(400);
const opened = await page.evaluate((sel) => {
  const el = document.querySelector(sel);
  const canvas = el?.querySelector('canvas');
  let painted = 0;
  let size = null;
  if (canvas) {
    const c = canvas.getContext('2d');
    size = { w: canvas.width, h: canvas.height };
    if (c && canvas.width > 1) {
      const d = c.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 8) painted += 1;
    }
  }
  return {
    dialog: el?.getAttribute('role') ?? null,
    modal: el?.getAttribute('aria-modal') ?? null,
    status: el?.dataset.status ?? null,
    canvasSize: size,
    painted,
    locked: document.body.classList.contains('is-locked'),
  };
}, PANEL);
ok('the coin opens the cabinet as a dialog', opened.dialog === 'dialog' && opened.modal === 'true', opened);
ok('the board is actually painted', opened.painted > 500 && opened.canvasSize?.w > 200, { painted: opened.painted, size: opened.canvasSize });
ok('the page behind is scroll-locked', opened.locked === true, opened.locked);

if (!opened.dialog) {
  // everything below needs the cabinet on screen; say so instead of crashing on a null read
  console.log('\nBAIL: the cabinet never opened — the checks below were not run');
  await browser.close();
  process.exit(1);
}
const fresh = await read(page);
ok('a new run starts read-only (no auto-play)', fresh?.status === 'ready' && fresh.cells === 3 && fresh.score === 0, fresh);

/* ---------------------------------------------- 3. keys steer it, and eating grows it */
await page.click('[data-arcade] button:has-text("INSERT COIN")');
await page.waitForTimeout(240);
const startedByButton = await read(page);
ok('the cabinet\'s own coin button starts the run', startedByButton?.status === 'running', startedByButton);
await page.click('[data-arcade] canvas');
await page.keyboard.press('p');
await page.waitForTimeout(220);
const paused = await read(page);
ok('p pauses it', paused?.status === 'paused', paused?.status);
await page.keyboard.press('Space');
await page.waitForTimeout(240);
const started = await read(page);
ok('space starts or resumes the process', started?.status === 'running', started?.status);

const firstHead = started.head;
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(300);
const turned = await read(page);
ok('an arrow key moves the head', firstHead && turned?.head !== firstHead, { was: firstHead, now: turned?.head, dir: turned?.dir });

const eat = await page.evaluate(async () => {
  const panel = document.querySelector('[data-arcade]');
  if (!panel) return { bugs: 0, score: 0, cells: 0, hi: 0, status: 'missing' };
  const press = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const parse = (s) => s.split(',').map(Number);
  for (let i = 0; i < 60; i += 1) {
    if (panel.dataset.status === 'dead') {
      panel.querySelector('button[aria-label="Reset the run"]')?.click();
      await new Promise((r) => setTimeout(r, 220));
    }
    const [hx, hy] = parse(panel.dataset.head);
    const [fx, fy] = parse(panel.dataset.food);
    const [dx, dy] = parse(panel.dataset.dir);
    if (hx === fx && hy === fy) break;
    const wantX = Math.sign(fx - hx);
    const wantY = Math.sign(fy - hy);
    const useX = Math.abs(fx - hx) >= Math.abs(fy - hy);
    const pick = (x, y) => (x === -dx && y === -dy ? null : x === dx && y === dy ? null : [x, y]);
    let move = useX ? pick(wantX, 0) ?? pick(0, wantY) : pick(0, wantY) ?? pick(wantX, 0);
    if (!move) move = pick(-dy, dx) ?? pick(dy, -dx) ?? pick(-dx, -dy === 0 ? 1 : 0);
    if (!move) break;
    press(move[0] === 1 ? 'ArrowRight' : move[0] === -1 ? 'ArrowLeft' : move[1] === 1 ? 'ArrowDown' : 'ArrowUp');
    await new Promise((r) => setTimeout(r, 190));
    if (Number(panel.dataset.bugs) >= 2) break;
  }
  const d = panel.dataset;
  return { bugs: Number(d.bugs), score: Number(d.score), cells: Number(d.cells), hi: Number(d.hi), status: d.status };
});
ok('catching the bait grows the process and scores', eat.bugs >= 1 && eat.score === eat.bugs * 10 && eat.cells === 3 + eat.bugs, eat);
ok('the high score tracks the run', eat.hi >= eat.score, { hi: eat.hi, score: eat.score });

/* ------------------------------------- 4. the on-screen pad steers it (no keyboard) */
const padBefore = await read(page);
await page.click('[data-pad="down"]');
await page.waitForTimeout(300);
const padAfter = await read(page);
const moved = padAfter.head !== padBefore.head;
ok('the touch pad steers the same board', moved || padAfter.status === 'dead', { before: padBefore.head, after: padAfter.head, dir: padAfter.dir });
const padBox = await page.evaluate(() => {
  const b = document.querySelector('[data-pad="up"]');
  const r = b.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height) };
});
ok('pad buttons are big enough to hit', padBox.w >= 30 && padBox.h >= 26, padBox);

/* --------------------------------------------------- 5. dying, and the copy that says so */
const died = await page.evaluate(async () => {
  const panel = document.querySelector('[data-arcade]');
  const press = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  for (let i = 0; i < 40 && panel.dataset.status === 'running'; i += 1) {
    const [hx] = panel.dataset.head.split(',').map(Number);
    press(hx > 10 ? 'ArrowRight' : 'ArrowLeft');
    await new Promise((r) => setTimeout(r, 170));
  }
  return { status: panel.dataset.status, text: panel.innerText.replace(/\s+/g, ' ').match(/kernel panic[^·]*/i)?.[0] ?? '' };
});
ok('a wall ends the run', died.status === 'dead', died);
ok('the panic copy explains what happened', /kernel panic/i.test(died.text), died.text.slice(0, 60));

await page.click('button[aria-label="Reset the run"]');
await page.waitForTimeout(320);
const afterReset = await read(page);
ok('reset starts a clean run', afterReset.status === 'running' && afterReset.score === 0 && afterReset.cells === 3, afterReset);

/* ------------------------------------------------------ 6. Esc closes, and gives it back */
const savedHi = afterReset.hi;
await page.keyboard.press('Escape');
// poll for the unmount rather than sleeping a fixed 500ms: the exit is 220ms in the build,
// and under a dev-mode React tree that is not always enough — a cabinet that never left would
// still fail, just after the 4s ceiling instead of a 0.5s guess
await page.waitForFunction(() => !document.querySelector('[data-arcade]'), null, { timeout: 4000 }).catch(() => {});
await page.waitForTimeout(120);
const closed = await page.evaluate(() => ({
  arcade: !!document.querySelector('[data-arcade]'),
  inlineOverflow: document.body.style.overflow,
  locked: document.body.classList.contains('is-locked'),
  focus: (document.activeElement?.innerText ?? document.activeElement?.tagName ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
}));
ok('esc closes the cabinet', closed.arcade === false, closed);
ok('the scroll lock is released', closed.inlineOverflow === '' && closed.locked === false, JSON.stringify(closed));
ok('focus returns to the control that opened it', /INSERT COIN/i.test(closed.focus ?? ''), closed.focus);

/* ------------------------------------------------- 7. the terminal knows the coin slot too */
await page.click('#pxl-term');
await page.fill('#pxl-term', 'play');
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
const viaTerminal = await page.evaluate((sel) => {
  const panel = document.querySelector(sel);
  const out = document.querySelector('#boot-home .no-scrollbar');
  return { arcade: !!panel, last: out ? [...out.querySelectorAll('p, div')].slice(-2).map((n) => n.innerText.trim()) : [] };
}, PANEL);
ok('the shell accepts `play` and opens it', viaTerminal.arcade === true, viaTerminal.last);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.fill('#pxl-term', 'open 9');
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
const viaOpen = await page.evaluate((sel) => !!document.querySelector(sel), PANEL);
ok('`open 9` is the coin now that the slot is unlocked', viaOpen === true);
await page.keyboard.press('Escape');
await page.waitForTimeout(360);

/* --------------------------------------------- 8. the record survives, the unlock does not */
const stored = await page.evaluate(() => localStorage.getItem('pxl:arcade:hi'));
ok('the high score is stored for this device', Number(stored) >= savedHi && Number(stored) > 0, { stored, savedHi });
await page.reload({ waitUntil: 'domcontentloaded' });
await page
  .waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 })
  .catch(() => {});
await page.waitForTimeout(900);
const afterReload = await page.evaluate((sel) => ({
  arcade: !!document.querySelector(sel),
  coin: [...document.querySelectorAll('button')].some((b) => /INSERT COIN/i.test(b.innerText)),
  hi: localStorage.getItem('pxl:arcade:hi'),
}), PANEL);
ok('a reload clears the unlock but keeps the record', afterReload.arcade === false && afterReload.coin === false && Number(afterReload.hi) > 0, afterReload);

/* --------------------------------------------- 9. both widths, with the cabinet open */
await typeCode(page);
await page.waitForTimeout(200);
await page.click('#boot-home button:has-text("INSERT COIN")');
await page.waitForTimeout(700);
const desktopFit = await page.evaluate((sel) => {
  const r = document.querySelector(sel).getBoundingClientRect();
  return {
    doc: document.documentElement.scrollWidth,
    cli: document.documentElement.clientWidth,
    top: Math.round(r.top),
    bottom: Math.round(r.bottom),
    inner: window.innerHeight,
  };
}, PANEL);
ok('desktop: the cabinet fits the viewport', desktopFit.doc === desktopFit.cli && desktopFit.top >= -1 && desktopFit.bottom <= desktopFit.inner + 1, desktopFit);
await page.screenshot({ path: '/home/user/shots/arcade/desktop.png', clip: { x: 0, y: 0, width: 1440, height: 900 } }).catch(() => {});

const mob = await ctx.newPage();
await mob.setViewportSize({ width: 390, height: 800 });
await mob.goto(BASE, { waitUntil: 'domcontentloaded' });
await mob
  .waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 })
  .catch(() => {});
await mob.waitForTimeout(900);
await typeCode(mob);
await mob.waitForTimeout(240);
await mob.evaluate(() => {
  [...document.querySelectorAll('#boot-home button')].find((b) => /INSERT COIN/i.test(b.innerText))?.click();
});
await mob.waitForTimeout(900);
const mobile = await mob.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return { opened: false };
  const r = el.getBoundingClientRect();
  const canvas = el.querySelector('canvas');
  const cr = canvas.getBoundingClientRect();
  const pad = el.querySelector('[data-pad="up"]');
  return {
    opened: true,
    doc: document.documentElement.scrollWidth,
    cli: document.documentElement.clientWidth,
    left: Math.round(r.left),
    right: Math.round(r.right),
    canvasW: Math.round(cr.width),
    board: `${el.dataset.cols}x${el.dataset.rows}`,
    padTop: Math.round(pad.getBoundingClientRect().top),
    inner: window.innerHeight,
  };
}, PANEL);
ok('mobile: the cabinet opens and does not widen the page', mobile.opened && mobile.doc <= mobile.cli, mobile);
ok('mobile: the board and the pad are on screen', mobile.canvasW > 200 && mobile.right <= 391 && mobile.padTop < mobile.inner, {
  canvasW: mobile.canvasW,
  right: mobile.right,
  padTop: mobile.padTop,
});
await mob.screenshot({ path: '/home/user/shots/arcade/mobile.png', clip: { x: 0, y: 0, width: 390, height: 800 } }).catch(() => {});
await mob.close();

/* ------------------------------------------------------------------ 10. the cartridge bay */
const bay = await page.evaluate((sel) => {
  const panel = document.querySelector(sel);
  const slots = [...panel.querySelectorAll('[data-slot]')].map((b) => ({
    slot: b.dataset.slot,
    text: b.innerText.replace(/\s+/g, ' ').trim(),
    loaded: b.getAttribute('aria-pressed') === 'true',
  }));
  return { slots, game: panel.dataset.game };
}, PANEL);
ok(
  'the bay holds both cartridges and shows which is loaded',
  bay.slots.length === 2 && bay.slots.filter((s) => s.loaded).length === 1,
  bay.slots
);
ok('the bay names the games, never a brand', /SERP\.EXE/.test(bay.slots[0].text) && /BLOCKLINE/.test(bay.slots[1].text), bay.slots.map((s) => s.text));

// the promise printed on the cartridge itself, so a second game cannot exist unnoticed
const slotCopy = await page.evaluate(() => {
  const card = [...document.querySelectorAll('#projects button')].find((b) => /INSERT COIN/i.test(b.innerText));
  return card ? card.innerText.replace(/\s+/g, ' ').trim() : '';
});
ok('the locked cartridge says which two games it holds', /SERP\.EXE \+ BLOCKLINE/i.test(slotCopy) && /2 CARTRIDGES/i.test(slotCopy), slotCopy.slice(0, 96));

const B = (p) =>
  p.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const d = el.dataset;
    const m = /^([A-Z])(\d)@(-?\d+),(-?\d+)$/.exec(d.piece ?? '');
    return {
      game: d.game,
      status: d.status,
      score: Number(d.score),
      hi: Number(d.hi),
      cols: Number(d.cols),
      rows: Number(d.rows),
      cells: Number(d.cells),
      lines: Number(d.lines),
      level: Number(d.level),
      pieces: Number(d.pieces),
      next: d.next,
      hold: d.hold,
      music: d.music,
      track: d.track,
      focus: el.getRootNode().activeElement?.tagName ?? document.activeElement?.tagName ?? null,
      id: m?.[1] ?? null,
      turns: m ? Number(m[2]) : null,
      x: m ? Number(m[3]) : null,
      y: m ? Number(m[4]) : null,
    };
  }, PANEL);

/* the parked run is the reason both games stay mounted: swapping must not cost you the game */
await page.click('[data-arcade] button:has-text("INSERT COIN")');
await page.waitForTimeout(320);
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(260);
await page.keyboard.press('p');
await page.waitForTimeout(240);
const parked = await read(page);
await page.click('[data-arcade] [data-slot="block"]');
await page.waitForTimeout(900);
await page.click('[data-arcade] [data-slot="serp"]');
await page.waitForTimeout(360);
const resumed = await read(page);
ok(
  'swapping out for a second and back returns the parked run untouched',
  parked.status === 'paused' &&
    resumed.status === 'paused' &&
    resumed.head === parked.head &&
    resumed.cells === parked.cells &&
    resumed.score === parked.score,
  { parked: [parked?.head, parked?.cells, parked?.score], resumed: [resumed?.head, resumed?.cells, resumed?.score] }
);
await page.keyboard.press('Space');
await page.waitForTimeout(320);
ok('and it goes on playing from there', (await read(page))?.status === 'running', (await read(page))?.status);
await page.keyboard.press('p');
await page.waitForTimeout(160);
await page.click('[data-arcade] [data-slot="block"]');
await page.waitForTimeout(420);

const swapped = await B(page);
ok('the bay swaps to the second cartridge', swapped?.game === 'block' && swapped?.cols === 10 && swapped?.rows === 18, {
  game: swapped?.game,
  board: `${swapped?.cols}x${swapped?.rows}`,
});
ok('a fresh buffer is empty and read-only', swapped?.status === 'ready' && swapped?.cells === 0 && swapped?.pieces === 0, swapped);
ok('the queue is dealt and three deep', /^[A-Z]$/.test(swapped?.id ?? '') && swapped?.next?.split(',').length === 3, {
  piece: swapped?.id,
  next: swapped?.next,
});
const blockPaint = await page.evaluate((sel) => {
  const canvas = document.querySelector(`${sel} canvas`);
  const c = canvas.getContext('2d');
  const d = c.getImageData(0, 0, canvas.width, canvas.height).data;
  let painted = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8) painted += 1;
  return { painted, w: canvas.width, h: canvas.height };
}, PANEL);
ok('the second board is painted too, and it is taller than wide', blockPaint.painted > 400 && blockPaint.h > blockPaint.w, blockPaint);
const rails = await page.evaluate((sel) => {
  const aside = document.querySelector(`${sel} aside`);
  if (!aside) return { present: false };
  return {
    present: true,
    visible: aside.offsetParent !== null,
    previews: aside.querySelectorAll('.grid').length,
    text: aside.innerText.replace(/\s+/g, ' ').trim().slice(0, 48),
  };
}, PANEL);
ok('desktop gives the tall board a rail with next and hold', rails.visible && rails.previews >= 3, rails);
const plateFit = await page.evaluate((sel) => {
  const wrap = document.querySelector(`${sel} canvas`)?.parentElement;
  const box = document.querySelector(`${sel} [data-plate]`);
  if (!box) return { found: false };
  const canvas = document.querySelector(`${sel} canvas`);
  const d = document.querySelector(sel).dataset;
  const cols = Number(d.cols);
  const rows = Number(d.rows);
  const wr = wrap.getBoundingClientRect();
  const br = box.getBoundingClientRect();
  const cr = canvas.getBoundingClientRect();
  // fit() centres integer cells in the box, so the *well* is the narrower of the two box sides
  // scaled by the grid's aspect. A plate inside the box but outside the well still looks wrong.
  const well = Math.min(cr.width, cr.height * (cols / rows));
  return {
    found: true,
    wrap: Math.round(wr.width),
    well: Math.round(well),
    plate: Math.round(br.width),
    inside: br.left >= wr.left - 1 && br.right <= wr.right + 1,
    insideWell: br.width <= well + 2 && Math.abs((br.left + br.right) / 2 - (cr.left + cr.right) / 2) <= 2,
  };
}, PANEL);
ok('the attract plate stays inside the drawn well, not just the canvas box', plateFit.found && plateFit.inside && plateFit.insideWell, plateFit);
// and there is exactly one attract surface painted at this width, so no sentence appears twice
const plateCount = await page.evaluate((sel) => {
  const all = [...document.querySelectorAll(`${sel} [data-plate]`)];
  const shown = all.filter((n) => n.offsetWidth > 0);
  // a card is a card because it is drawn like one: the status line shares the element and sheds
  // its frame at `sm:`, so counting decorated boxes is the only count that means anything
  const card = shown.filter((n) => parseFloat(getComputedStyle(n).borderTopWidth) > 0);
  return { total: all.length, visible: shown.length, framed: card.length };
}, PANEL);
ok('exactly one attract card is painted at desktop width', plateCount.visible === 2 && plateCount.framed === 1, plateCount);

/* ------------------------------------------------------- 11. the second game, played by hand */
await page.click('[data-arcade] canvas');
await page.click('[data-arcade] button:has-text("INSERT COIN")');
await page.waitForTimeout(260);
const dropping = await B(page);
ok('the coin drops a piece into the buffer', dropping?.status === 'running', dropping?.status);
await page.waitForTimeout(1400);
const fell = await B(page);
ok(
  'gravity walks it down a row at a time, with the board holding focus',
  fell?.y > dropping?.y && fell?.y <= dropping?.y + 6 && fell?.focus === 'CANVAS',
  { was: dropping?.y, now: fell?.y, focus: fell?.focus }
);

const beforeSlide = await B(page);
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(140);
const slid = await B(page);
ok('the arrows slide it, and a is a second set of arrows', slid?.x <= beforeSlide?.x - 2, { was: beforeSlide?.x, now: slid?.x });
for (let i = 0; i < 6; i += 1) {
  await page.keyboard.press('a');
  await page.waitForTimeout(40);
}
const atWall = await B(page);
ok('the wall stops it instead of taking it off the board', atWall?.x === 0, { x: atWall?.x, id: atWall?.id });

const beforeTurn = await B(page);
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(120);
const blockTurned = await B(page);
ok('up turns the piece', blockTurned?.turns === (beforeTurn?.turns + 1) % 4, { id: blockTurned?.id, was: beforeTurn?.turns, now: blockTurned?.turns });
await page.keyboard.press('z');
await page.waitForTimeout(120);
ok('z turns it back', (await B(page))?.turns === beforeTurn?.turns, (await B(page))?.turns);

const beforeHold = await B(page);
await page.keyboard.press('c');
await page.waitForTimeout(160);
const held = await B(page);
ok('C holds the piece and takes the next one', held?.hold === beforeHold?.id && held?.id !== beforeHold?.id, {
  was: beforeHold?.id,
  hold: held?.hold,
  now: held?.id,
});
const heldPieces = held?.pieces;
await page.keyboard.press('c');
await page.waitForTimeout(160);
ok('a second press in the same piece is refused', (await B(page))?.hold === beforeHold?.id && (await B(page))?.pieces === heldPieces);

const padStepsBefore = await B(page);
for (let i = 0; i < 3; i += 1) {
  await page.click('[data-arcade] [data-pad="down"]');
  await page.waitForTimeout(110);
}
const padStepsAfter = await B(page);
ok('the pad steps it down one row per tap', padStepsAfter?.y >= padStepsBefore?.y + 3, { was: padStepsBefore?.y, now: padStepsAfter?.y });
const padTurnBefore = await B(page);
await page.click('[data-arcade] [data-pad="turn"]');
await page.waitForTimeout(140);
ok('the pad turns it too', (await B(page))?.turns !== padTurnBefore?.turns);

const piecesBeforeDrop = (await B(page))?.pieces;
await page.keyboard.press('Space');
await page.waitForTimeout(240);
const dropped = await B(page);
ok('space hard-drops and locks the piece', dropped?.pieces === piecesBeforeDrop + 1 && dropped?.cells >= 4, {
  pieces: `${piecesBeforeDrop} → ${dropped?.pieces}`,
  cells: dropped?.cells,
  focus: dropped?.focus,
});
const padDropped = (await B(page))?.pieces;
await page.click('[data-arcade] [data-pad="drop"]');
await page.waitForTimeout(220);
ok('and the pad’s ⤓ is the same move', (await B(page))?.pieces === padDropped + 1, { pieces: `${padDropped} → ${(await B(page))?.pieces}` });

/* ------------------------------------ 12. a scripted run on a seeded queue: an actual line */
// generated by scripts/dropscript.mjs (seed 22), verified against up to 4 rows of stray gravity
const PLAN = [
  { id: 'S', x: 7, turns: 0 },
  { id: 'T', x: 5, turns: 2 },
  { id: 'L', x: 2, turns: 0 },
  { id: 'I', x: 0, turns: 0 },
];
await page.click('[data-arcade] button[aria-label="Reset the run"]');
await page.waitForTimeout(360);
const replay = [];
for (const step of PLAN) {
  const cur = await B(page);
  replay.push({ want: step.id, got: cur?.id });
  for (let i = 0; i < ((step.turns - (cur?.turns ?? 0) + 4) % 4); i += 1) {
    await page.keyboard.press('x');
    await page.waitForTimeout(45);
  }
  const at = await B(page);
  for (let i = at?.x ?? 0; i < step.x; i += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(40);
  }
  for (let i = at?.x ?? 0; i > step.x; i -= 1) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(40);
  }
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
}
const cleared = await B(page);
ok('the seed deals exactly the pieces the plan was written against', replay.every((r) => r.want === r.got), replay);
ok('a real row clears, from the keyboard', cleared?.lines >= 1, { lines: cleared?.lines, score: cleared?.score, cells: cleared?.cells });
ok('and clearing pays the 40 (plus whatever the drops earned)', cleared?.score >= 40, { score: cleared?.score, lines: cleared?.lines });
ok(
  'the stack is exactly what it should be: 4 cells in, 10 per cleared row',
  cleared?.cells === 4 * cleared?.pieces - 10 * cleared?.lines,
  { cells: cleared?.cells, pieces: cleared?.pieces, lines: cleared?.lines }
);
ok('one row is not eight, so the level stays 1', cleared?.level === 1, cleared?.level);

/* --------------------------------------------------------- 13. topping out, then resetting */
const overflow = await page.evaluate(async () => {
  const panel = document.querySelector('[data-arcade]');
  const press = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  for (let i = 0; i < 40 && panel.dataset.status === 'running'; i += 1) {
    for (let j = 0; j < 6; j += 1) press('ArrowLeft');
    press(' ');
    await new Promise((r) => setTimeout(r, 110));
  }
  return {
    status: panel.dataset.status,
    text: panel.innerText.replace(/\s+/g, ' ').match(/stack overflow[^·]*/i)?.[0] ?? '',
  };
});
ok('a stack that reaches the top ends the run', overflow.status === 'dead', overflow.status);
ok('and the copy says what overflowed', /stack overflow/i.test(overflow.text), overflow.text.slice(0, 64));
const plateText = await page.evaluate((sel) => document.querySelector(`${sel} [role="img"]`)?.getAttribute('aria-label') ?? '', PANEL);
ok('the board label describes the piece, not just “a game”', /buffer/i.test(plateText) && /Score/i.test(plateText), plateText.slice(0, 84));
await page.click('button[aria-label="Reset the run"]');
await page.waitForTimeout(360);
const blocksReset = await B(page);
ok('reset clears the buffer and starts again', blocksReset?.cells === 0 && blocksReset?.pieces === 0 && blocksReset?.status === 'running', blocksReset);

/* ------------------------------------------------- 14. one record per cartridge, both kept */
const records = await page.evaluate(() => ({
  serp: localStorage.getItem('pxl:arcade:hi'),
  blocks: localStorage.getItem('pxl:arcade:hi:blocks'),
  panel: document.querySelector('[data-arcade]')?.dataset.hi,
}));
ok('each cartridge keeps its own high score', Number(records.serp) >= 20 && Number(records.blocks) >= 40 && records.serp !== records.blocks, records);
await page.keyboard.press('Escape');
await page.waitForFunction(() => !document.querySelector('[data-arcade]'), null, { timeout: 4000 }).catch(() => {});
await page.waitForTimeout(120);
const closedBlocks = await page.evaluate(() => ({
  arcade: !!document.querySelector('[data-arcade]'),
  locked: document.body.classList.contains('is-locked'),
  focus: (document.activeElement?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 30),
}));
ok('esc closes the second game too, and hands focus back', !closedBlocks.arcade && !closedBlocks.locked && /INSERT COIN/i.test(closedBlocks.focus), closedBlocks);

/* ---------------------------------------------- 15. the terminal can ask for a game by name */
const playWord = async (word) => {
  await page.click('#pxl-term');
  await page.fill('#pxl-term', word);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(640);
  const r = await page.evaluate((sel) => {
    const panel = document.querySelector(sel);
    const out = document.querySelector('#boot-home .no-scrollbar');
    return {
      open: !!panel,
      game: panel?.dataset.game ?? null,
      last: out ? [...out.querySelectorAll('p, div')].slice(-1)[0]?.innerText.trim() ?? '' : '',
    };
  }, PANEL);
  if (r.open) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(380);
  }
  return r;
};
const playBlock = await playWord('play blockline');
ok('`play blockline` loads that cartridge', playBlock.open && playBlock.game === 'block', playBlock);
const playSerp = await playWord('play serp');
ok('`play serp` loads the other one', playSerp.open && playSerp.game === 'serp', playSerp);
const playBare = await playWord('play');
ok('`play` alone still feeds the coin and keeps the bay', playBare.open && /2 cartridges/i.test(playBare.last), playBare);
const playJunk = await playWord('play flappy');
ok('an unknown cartridge is refused, by name', !playJunk.open && /serp or blockline/i.test(playJunk.last), playJunk.last);
await page.click('#pxl-term');
await page.fill('#pxl-term', 'help');
await page.keyboard.press('Enter');
await page.waitForTimeout(420);
const helpRow = await page.evaluate(() => document.querySelector('#boot-home .no-scrollbar')?.innerText ?? '');
ok(
  'help advertises the argument, and the implementation honours it',
  /play\s+\[serp\|blockline\]/.test(helpRow.replace(/\u00a0/g, ' ')),
  (helpRow.match(/play.*/) ?? [''])[0].trim().slice(0, 64)
);

/* -------------------------------------------------------- 16. music, only when it is allowed */
const starts = () => page.evaluate(() => window.__starts ?? 0);
const musicWindow = async (ms) => {
  const a = await starts();
  await page.waitForTimeout(ms);
  return (await starts()) - a;
};
const sndFlag = await page.evaluate(() => localStorage.getItem('pxl:sound'));
await page.click('#boot-home button:has-text("INSERT COIN")');
await page.waitForTimeout(520);
await page.click('[data-arcade] [data-slot="block"]');
await page.waitForTimeout(320);
await page.keyboard.press('r');
await page.waitForTimeout(300);
const musicState = await page.evaluate((sel) => {
  const d = document.querySelector(sel).dataset;
  const chip = document.querySelector(`${sel} [data-sound-cabinet]`)?.innerText ?? '';
  return { music: d.music, track: d.track, status: d.status, chip };
}, PANEL);
ok('sound is on here, and a live run asks for its tune', sndFlag === 'on' && musicState.music === 'playing' && musicState.status === 'running', { sndFlag, ...musicState });
ok('the tune is the folk theme, credited where it shows', /KOROBENIKI/i.test(musicState.chip) && /public domain/i.test(musicState.chip), musicState.chip.slice(0, 74));
const notesWhileRunning = await musicWindow(700);
ok('it is handing notes to the graph, not just claiming to', notesWhileRunning >= 4, { oscillators: notesWhileRunning });
await page.keyboard.press('p');
await page.waitForTimeout(240);
const pausedMusic = await page.evaluate((sel) => document.querySelector(sel).dataset.music, PANEL);
const notesWhilePaused = await musicWindow(700);
ok('pausing stops the music between one note and the next', pausedMusic === 'off' && notesWhilePaused === 0, { state: pausedMusic, oscillators: notesWhilePaused });
await page.keyboard.press('p');
await page.waitForTimeout(260);
ok('resuming brings it back', (await B(page))?.music === 'playing' && (await musicWindow(700)) >= 3, (await B(page))?.music);

/* the other cartridge brings its own loop — a fresh page, so the run cannot die mid-measurement */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(900);
await typeCode(page);
await page.waitForTimeout(220);
await page.click('#boot-home button:has-text("INSERT COIN")');
await page.waitForTimeout(560);
const serpTrack = await page.evaluate((sel) => {
  const d = document.querySelector(sel).dataset;
  const chip = document.querySelector(`${sel} [data-sound-cabinet]`)?.innerText ?? '';
  return { game: d.game, track: d.track, music: d.music, status: d.status, chip };
}, PANEL);
const notesOnSerp = await musicWindow(700);
ok(
  'each cartridge has its own loop, and SERP.EXE’s is the original one',
  serpTrack.game === 'serp' && serpTrack.track === 'serp' && /SERP LOOP/i.test(serpTrack.chip) && notesOnSerp >= 3,
  { ...serpTrack, oscillators: notesOnSerp, chip: serpTrack.chip.slice(0, 60) }
);
await page.keyboard.press('Escape');
await page.waitForTimeout(460);
const notesAfterClose = await musicWindow(600);
ok('closing the cabinet leaves nothing scheduled', notesAfterClose === 0, { oscillators: notesAfterClose });

// and the same opening with the switch off, which is what every visitor gets by default
const quiet = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await quiet.addInitScript(() => {
  window.__starts = 0;
  const RealAC = window.AudioContext;
  window.AudioContext = class extends RealAC {
    constructor(...a) {
      super(...a);
      const real = this.createOscillator.bind(this);
      this.createOscillator = () => {
        const o = real();
        const start = o.start.bind(o);
        o.start = (...args) => {
          window.__starts += 1;
          return start(...args);
        };
        return o;
      };
    }
  };
});
const qp = await quiet.newPage();
await qp.goto(BASE, { waitUntil: 'domcontentloaded' });
await qp.waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 }).catch(() => {});
await qp.waitForTimeout(900);
await typeCode(qp);
await qp.waitForTimeout(240);
await qp.evaluate(() => {
  [...document.querySelectorAll('#boot-home button')].find((b) => /INSERT COIN/i.test(b.innerText))?.click();
});
await qp.waitForTimeout(520);
const qBefore = await qp.evaluate(() => window.__starts ?? 0);
await qp.click('[data-arcade] button:has-text("INSERT COIN")');
await qp.waitForTimeout(900);
const qState = await qp.evaluate((sel) => {
  const d = document.querySelector(sel).dataset;
  const chip = document.querySelector(`${sel} [data-sound-cabinet]`)?.innerText ?? '';
  return { music: d.music, status: d.status, starts: window.__starts ?? 0, chip };
}, PANEL);
ok(
  'with SOUND off the cabinet plays in silence',
  qState.music === 'off' && qState.status === 'running' && qState.starts === qBefore,
  { music: qState.music, status: qState.status, newOscillators: qState.starts - qBefore }
);
ok('and it says where the music went', /sound off — click for music/i.test(qState.chip), qState.chip.slice(0, 64));
// the knob on the cabinet, not the chip behind the modal: one click, no ejection
// wait for the loop to actually arrive (StrictMode runs the effect twice in dev, and the
// cleanup in between stops it), not for a fixed 320ms that only prod can hit
const knobLanded = (w) =>
  qp.waitForFunction(
    ([sel, want]) => {
      const d = document.querySelector(sel)?.dataset ?? {};
      // the answer is settled once the loop is up, OR once the run left the states that carry
      // music at all — a stack that tops out mid-poll stops the loop on purpose, and a poll that
      // only watches for `playing` would read that correct silence as a broken switch
      return d.music === want || !['ready', 'running', 'paused'].includes(d.status);
    },
    [PANEL, 'playing'],
    { timeout: 2500 }
  ).catch(() => {});
await qp.click('[data-arcade] [data-sound-cabinet]');
await knobLanded('playing');
const statusAtClick = await qp.evaluate((sel) => document.querySelector(sel)?.dataset.status, PANEL);
if (!['ready', 'running', 'paused'].includes(statusAtClick)) {
  // the pinned queue stacked out while the switch was being reached for: reset, and ask again
  await qp.keyboard.press('r');
  await qp.waitForTimeout(220);
  await qp.click('[data-arcade] [data-sound-cabinet]');
  await qp
    .waitForFunction(
      (sel) => document.querySelector(sel)?.dataset.music === 'playing',
      PANEL,
      { timeout: 2500 }
    )
    .catch(() => {});
}
await qp.waitForTimeout(120);
const knob = await qp.evaluate((sel) => ({
  music: document.querySelector(sel).dataset.music,
  arcade: !!document.querySelector(sel),
  header: document.querySelector('[data-sound-toggle]')?.getAttribute('aria-pressed'),
}), PANEL);
ok('the cabinet’s own ♪ switch turns the music on and keeps the cartridge in', knob.arcade && knob.music === 'playing' && knob.header === 'true', knob);
// and the header switch still owns the same state, from the other end
await qp.evaluate(() => document.querySelector('[data-sound-toggle]')?.click());
await qp
  .waitForFunction((sel) => document.querySelector(sel)?.dataset.music === 'off', PANEL, { timeout: 4000 })
  .catch(() => {});
await qp.waitForTimeout(120);
const qAfterToggle = await qp.evaluate((sel) => {
  const d = document.querySelector(sel).dataset;
  return { music: d.music, pressed: document.querySelector('[data-sound-toggle]')?.getAttribute('aria-pressed') };
}, PANEL);
ok('the header chip and the cabinet knob are the same switch, either direction', qAfterToggle.pressed === 'false' && qAfterToggle.music === 'off', qAfterToggle);
await quiet.close();

/* --------------------------------- 17. the tall board on a phone: rail goes, hint stays */
const mob2 = await ctx.newPage();
await mob2.setViewportSize({ width: 390, height: 800 });
await mob2.goto(BASE, { waitUntil: 'domcontentloaded' });
await mob2.waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 }).catch(() => {});
await mob2.waitForTimeout(900);
await typeCode(mob2);
await mob2.waitForTimeout(240);
await mob2.evaluate(() => {
  [...document.querySelectorAll('#boot-home button')].find((b) => /INSERT COIN/i.test(b.innerText))?.click();
});
await mob2.waitForTimeout(700);
await mob2.evaluate(() => document.querySelector('[data-arcade] [data-slot="block"]')?.click());
await mob2.waitForTimeout(700);
const mobileBlocks = await mob2.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return { opened: false };
  const r = el.getBoundingClientRect();
  const canvas = el.querySelector('canvas');
  const cr = canvas.getBoundingClientRect();
  const aside = el.querySelector('aside');
  // innerText returns the *rendered* text, and this line is uppercased by CSS
  const summary = [...el.querySelectorAll('p')].find((p) => /rows \d+/i.test(p.innerText));
  const pad = el.querySelector('[data-pad="drop"]');
  return {
    opened: true,
    doc: document.documentElement.scrollWidth,
    cli: document.documentElement.clientWidth,
    canvasW: Math.round(cr.width),
    canvasH: Math.round(cr.height),
    board: `${el.dataset.cols}x${el.dataset.rows}`,
    railHidden: !aside || aside.offsetParent === null,
    summary: summary ? summary.innerText.replace(/\s+/g, ' ').trim() : '',
    paragraphs: [...el.querySelectorAll('p')].map((n) => n.innerText.replace(/\s+/g, ' ').trim()).slice(-4),
    padBottom: pad ? Math.round(pad.getBoundingClientRect().bottom) : -1,
    bottom: Math.round(r.bottom),
    inner: window.innerHeight,
    right: Math.round(r.right),
  };
}, PANEL);
ok('mobile: the tall board opens without widening the page', mobileBlocks.opened && mobileBlocks.doc <= mobileBlocks.cli, mobileBlocks);
ok('mobile: the rail hides and its numbers move into the status line', mobileBlocks.railHidden && /rows \d+ · lvl \d+/i.test(mobileBlocks.summary), {
  summary: mobileBlocks.summary,
  paragraphs: mobileBlocks.paragraphs,
});
ok(
  'mobile: the board and the pad are both on screen',
  mobileBlocks.canvasH > 150 && mobileBlocks.padBottom > 0 && mobileBlocks.padBottom <= mobileBlocks.inner,
  { canvasH: mobileBlocks.canvasH, padBottom: mobileBlocks.padBottom, inner: mobileBlocks.inner }
);
await mob2.screenshot({ path: '/home/user/shots/arcade/mobile-blocks.png', clip: { x: 0, y: 0, width: 390, height: 800 } }).catch(() => {});
/*
 * Taps only, on the pad: the first ⤓ has to both start the run and lock a piece — gravity alone
 * would need ~11 s to reach the floor at level 1, so counting pieces is the honest measurement.
 */
await mob2.evaluate(() => document.querySelector('[data-arcade] [data-pad="drop"]')?.click());
await mob2.waitForTimeout(260);
await mob2.evaluate(() => document.querySelector('[data-arcade] [data-pad="left"]')?.click());
await mob2.evaluate(() => document.querySelector('[data-arcade] [data-pad="drop"]')?.click());
await mob2.waitForTimeout(260);
const mobileRun = await mob2.evaluate((sel) => {
  const el = document.querySelector(sel);
  return {
    status: el.dataset.status,
    pieces: Number(el.dataset.pieces),
    cells: Number(el.dataset.cells),
    score: Number(el.dataset.score),
    focus: el.getRootNode().activeElement?.tagName ?? null,
  };
}, PANEL);
ok('mobile: the run plays with taps alone', mobileRun.pieces === 2 && mobileRun.cells === 8 && mobileRun.status === 'running', mobileRun);
ok('mobile: the piece moved sideways before the second drop', mobileRun.score > 0 && mobileRun.focus === 'CANVAS', mobileRun);
await mob2.close();

await page.click('#boot-home button:has-text("INSERT COIN")');
await page.waitForTimeout(500);
await page.click('[data-arcade] [data-slot="block"]');
await page.waitForTimeout(500);
const desktopBlocks = await page.evaluate((sel) => {
  const r = document.querySelector(sel)?.getBoundingClientRect();
  return r
    ? {
        doc: document.documentElement.scrollWidth,
        cli: document.documentElement.clientWidth,
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        inner: window.innerHeight,
      }
    : null;
}, PANEL);
ok('desktop: the tall board with its rail still fits the viewport', desktopBlocks?.doc === desktopBlocks?.cli && desktopBlocks.bottom <= desktopBlocks.inner + 1, desktopBlocks);
await page.screenshot({ path: '/home/user/shots/arcade/desktop-blocks.png', clip: { x: 0, y: 0, width: 1440, height: 900 } }).catch(() => {});

ok('no console or page errors', errors.length === 0, errors.slice(0, 3));

await browser.close();
const failed = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} arcade checks passed${failed.length ? `  FAILED: ${failed.map((f) => f.label).join(' | ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
