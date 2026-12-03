/*
 * The narrowest-phone probe, and the only one that measures the cabinet *open*.
 *
 * It answers two questions that the sweep cannot: does any element inside the dialog leave the
 * cabinet's own box (a clipped `⤓` on a 320px screen is invisible to a section-level scan), and
 * does the fixed header still fit? The header has its own check because it is `position: fixed`:
 * it can stick out of the viewport without ever growing `documentElement.scrollWidth`, so every
 * other overflow harness in this folder reads it as clean.
 *
 *   node scripts/narrow.mjs                 # 320, 360, 390 · both cartridges
 *   WIDTHS=320 node scripts/narrow.mjs
 */
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const PANEL = '[data-arcade]';
const widths = (process.env.WIDTHS || '320,360,390').split(',').map(Number);
const checks = [];
const ok = (label, pass, detail) => {
  checks.push({ label, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}${detail !== undefined ? `  — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});

const measure = (sel) =>
  (() => {
    const inner = window.innerWidth;
    const out = {
      inner,
      doc: document.documentElement.scrollWidth,
      cli: document.documentElement.clientWidth,
      header: null,
      modal: null,
      offenders: [],
      plate: null,
      deepest: 0,
    };
    const hd = document.querySelector('header');
    if (hd) {
      const r = hd.getBoundingClientRect();
      const burger = [...hd.querySelectorAll('button')].at(-1)?.getBoundingClientRect();
      out.header = {
        scrollW: hd.scrollWidth,
        clientW: hd.clientWidth,
        right: Math.round(r.right),
        burgerRight: burger ? Math.round(burger.right) : null,
      };
    }
    const panel = document.querySelector(sel);
    if (!panel) return out;
    const box = panel.getBoundingClientRect();
    out.modal = { left: Math.round(box.left), right: Math.round(box.right), top: Math.round(box.top), bottom: Math.round(box.bottom), h: Math.round(box.height) };
    // the sheet is height-capped, so the question is whether anything fell off the bottom
    out.scroll = { overflow: panel.scrollHeight - panel.clientHeight, sh: panel.scrollHeight, ch: panel.clientHeight };
    out.deepest = Math.round(box.bottom);
    for (const el of panel.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
      const over = Math.round(Math.max(r.right - box.right, box.left - r.left));
      if (over > 0.5)
        out.offenders.push({ over, tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 50), text: (el.innerText || '').replace(/\s+/g, ' ').slice(0, 26) });
      if (el.scrollHeight > el.clientHeight + 1 && cs.overflowY === 'visible' && el.children.length === 0)
        out.offenders.push({ over: 0, clippedY: `${el.scrollHeight}>${el.clientHeight}`, tag: el.tagName.toLowerCase(), text: (el.innerText || '').slice(0, 26) });
    }
    out.offenders.sort((a, b) => (b.over ?? 0) - (a.over ?? 0));
    /*
     * Two elements carry `data-plate`: the overlay card inside the board and the status card in the
     * footer, one of them switched off by a breakpoint. The invariant worth asserting is not the
     * width of either, it is that exactly one is painted — the bug this probe found was both being
     * visible at once, which said `insert coin — ← → move …` twice, one copy wrapped into a stub.
     */
    const plates = [...panel.querySelectorAll('[data-plate]')];
    const shown = plates.filter((n) => n.offsetWidth > 0);
    out.plates = {
      total: plates.length,
      visible: shown.length,
      // framed = drawn as a card. Below `sm` that is the status line; at `sm` and up the overlay
      // takes the job over and the status line drops its border, so the count must stay at one.
      framed: shown.filter((n) => parseFloat(getComputedStyle(n).borderTopWidth) > 0).length,
    };
    // how much of the canvas box the drawn well actually uses; `fit()` centres integer cells, so
    // a small number means the board is floating in dead margin rather than filling its frame
    const cvs = panel.querySelector('canvas');
    const d = panel.dataset;
    if (cvs && d.cols) {
      const cr = cvs.getBoundingClientRect();
      const well = Math.min(cr.width, cr.height * (Number(d.cols) / Number(d.rows)));
      const wellH = Math.min(cr.height, cr.width * (Number(d.rows) / Number(d.cols)));
      out.fill = {
        w: Math.round(well / cr.width * 100) / 100,
        h: Math.round(wellH / cr.height * 100) / 100,
        well: Math.round(well),
        box: Math.round(cr.width),
      };
    }
    const overlay = plates.find((n) => n.parentElement?.className.includes('absolute'));
    out.overlayVisible = Boolean(overlay && overlay.offsetWidth > 0);
    const plate = shown.find((n) => parseFloat(getComputedStyle(n).borderTopWidth) > 0);
    if (plate) {
      const pr = plate.getBoundingClientRect();
      const inBoard = Boolean(overlay && plate === overlay);
      const wrap = inBoard ? panel.querySelector('canvas')?.parentElement?.getBoundingClientRect() : box;
      const copy = plate.querySelector('p');
      out.plate = {
        lines: copy ? Math.round(copy.getBoundingClientRect().height / (parseFloat(getComputedStyle(copy).lineHeight) || 14)) : null,
        w: Math.round(pr.width),
        boardW: wrap ? Math.round(wrap.width) : null,
        over: wrap ? Math.round(Math.max(pr.right - wrap.right, wrap.left - pr.left, 0)) : null,
        inBoard,
        overModal: Math.round(Math.max(pr.right - box.right, box.left - pr.left, 0)),
        text: (plate.innerText || '').replace(/\s+/g, ' ').slice(0, 70),
      };
    }
    return out;
  })();

for (const width of widths) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(() => localStorage.setItem('pxl:sound', 'on'));
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 30000 });
  for (const k of CODE) { await page.keyboard.press(k); await page.waitForTimeout(24); }
  await page.waitForTimeout(420);
  /*
   * Overflow is only measurable once the hero's boot warp has settled. `@keyframes warp` opens at
   * `scale(1.06)`, so sampled during its 600ms the page reads 330/320 at 320px, 402/390 at 390 and
   * 1483/1440 at 1440 — the transform inflates `scrollWidth` while `clientWidth` is unmoved. A
   * harness that samples in that window reports a horizontal-overflow bug that a visitor cannot see
   * and no layout has, which is exactly how a stale "+1-2px, must be the scrollbar" note survived in
   * the README for a round. So: wait for `transform: none`, then judge, and print both numbers.
   */
  const warpCleared = await page
    .waitForFunction(() => getComputedStyle(document.querySelector('#boot-home')).transform === 'none', null, { timeout: 6000 })
    .then(() => true)
    .catch(() => false);
  const pageFit = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    cli: document.documentElement.clientWidth,
  }));
  ok(`${width}px: the page itself is exact once the boot warp settles`, warpCleared && pageFit.doc === pageFit.cli, { ...pageFit, warpCleared });
  const unlocked = await page.evaluate(() =>
    [...document.querySelectorAll('#boot-home button')].some((b) => /INSERT COIN/i.test(b.innerText))
  );
  ok(`${width}px: the code revealed the coin`, unlocked);

  for (const g of ['serp', 'block']) {
    await page.locator('#boot-home button:has-text("INSERT COIN")').first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(700);
    await page.locator(`${PANEL} [data-slot="${g}"]`).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(450);
    const r = await page.evaluate(measure, PANEL);
    const tag = `${width}px ${g}`;
    ok(`${tag}: the header fits the viewport`, r.header && r.header.scrollW <= r.header.clientW && r.header.burgerRight !== null && r.header.burgerRight <= width - 8, r.header);
    ok(`${tag}: nothing leaves the cabinet box`, r.modal && r.offenders.filter((x) => (x.over ?? 0) > 0).length === 0, r.offenders.slice(0, 3));
    ok(`${tag}: the cabinet is inside the fold`, r.deepest > 0 && r.deepest <= 800, { deepest: r.deepest, inner: 800 });
    ok(`${tag}: the panel scrolls nothing — its footer is not being cut off`, r.scroll === null || r.scroll.overflow <= 1, r.scroll);
    ok(`${tag}: nothing sits under the fixed header`, r.modal && r.modal.top >= 58, { top: r.modal?.top });
    // below `sm` the overlay is switched off entirely, so only one card is even in the layout;
    // at `sm` and up both exist but exactly one of them is framed
    ok(
      `${tag}: exactly one attract card is framed`,
      r.plates && r.plates.total === 2 && r.plates.framed === 1 && r.plates.visible === (width < 640 ? 1 : 2),
      r.plates
    );
    ok(`${tag}: the overlay card is the desktop one`, width < 640 ? r.overlayVisible === false : r.overlayVisible === true, { width, overlayVisible: r.overlayVisible });
    ok(`${tag}: the attract card overlaps nothing`, !r.plate || (r.plate.over === 0 && r.plate.overModal === 0), r.plate);
    ok(`${tag}: the attract card is readable, not a 4-line stub`, !r.plate || r.plate.lines <= 3, { lines: r.plate?.lines, w: r.plate?.w, board: r.plate?.boardW, text: r.plate?.text });
    ok(`${tag}: the well fills its frame`, r.fill && (width < 640 ? r.fill.w >= 0.92 : r.fill.w >= 0.85) && (width < 640 ? r.fill.h >= 0.92 : r.fill.h >= 0.85), r.fill);
    console.log(`   · ${tag} doc/cli ${r.doc}/${r.cli} · modal ${JSON.stringify(r.modal)} · plate ${JSON.stringify(r.plate)} · fill ${JSON.stringify(r.fill)}`);
    ok(`${tag}: no console or page errors`, errs.length === 0, errs.slice(0, 3));
  }
  await ctx.close();
}
await browser.close();
const bad = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - bad.length}/${checks.length} narrow checks passed`);
process.exit(bad.length ? 1 : 0);
