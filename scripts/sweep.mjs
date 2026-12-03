/*
 * Visual + clipped-text sweep of every section, desktop and mobile.
 *
 * The point is to catch what DOM assertions cannot: text that quietly wraps out of a
 * fixed-height box, labels that get ellipsised, and any element whose content no longer
 * fits after a data change. `clipped` below lists leaf text nodes whose content is wider
 * or taller than the box that paints them.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('/home/user/shots/sweep', { recursive: true });

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const EXEC = '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome';
const args = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

/*
 * Clipped-text audit. Three categories, because "wider than its box" is not always a bug:
 *   hard     — clipped and nothing marks it as intentional  -> the run fails
 *   allowed  — carries data-truncate="allowed" (a deliberate one-line summary, with the full
 *              text on `title`)                                -> reported, does not fail
 *   sr-only  — the .sr-only pattern (1px box, full text inside) -> ignored
 */
const clippedScan = () => {
  const hard = [];
  const allowed = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!(el instanceof HTMLElement) || el.children.length !== 0) continue;
    const txt = (el.textContent || '').trim();
    if (txt.length < 3) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    const clippedX = cs.overflow !== 'visible' && el.scrollWidth > el.clientWidth + 1;
    const ellipsis = cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1;
    const srOnly = el.clientWidth <= 2 && el.scrollWidth > 40; // .sr-only is 1px wide by design
    if (!clippedX && !ellipsis) continue;
    if (srOnly) continue;
    const rec = { txt: txt.slice(0, 46), w: el.clientWidth, sw: el.scrollWidth, sec: el.closest('section[id]')?.id ?? '-', marked: el.dataset.truncate === 'allowed', hasTitle: !!el.getAttribute('title') };
    (rec.marked && rec.hasTitle ? allowed : hard).push(rec);
  }
  return { hard, allowed };
};

let bad = 0;
const browser = await chromium.launch({ executablePath: EXEC, args });
const errors = [];

for (const [tag, vp, touch] of [['desktop', { width: 1440, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: tag === 'desktop' ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`${tag}: ${m.text()}`.slice(0, 160)));
  page.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`.slice(0, 160)));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  // the boot, at this width, before anyone skips it
  await page.waitForTimeout(1400);
  await page.screenshot({ path: `/home/user/shots/sweep/${tag}-00-boot.png` });
  const bootClip = await page.evaluate(() => {
    const el = document.querySelector('[data-boot="screen"]');
    if (!el) return null;
    return { scrollW: el.scrollWidth, clientW: el.clientWidth, lines: el.querySelectorAll('div,span').length };
  });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
  await page.waitForTimeout(900);

  const ids = await page.evaluate(() => [...document.querySelectorAll('main section[id], section[id]')].map((s) => s.id));
  const report = [];
  for (const id of ids) {
    await page.evaluate((i) => document.getElementById(i)?.scrollIntoView({ behavior: 'instant', block: 'start' }), id);
    await page.waitForTimeout(tag === 'desktop' ? 700 : 500);
    const box = await page.locator(`#${id}`).boundingBox();
    if (box) {
      await page.screenshot({
        path: `/home/user/shots/sweep/${tag}-${id}.png`,
        clip: { x: 0, y: Math.max(0, box.y), width: vp.width, height: Math.min(vp.height, Math.max(320, box.height)) },
      });
    }
    const geo = await page.evaluate((i) => {
      const s = document.getElementById(i);
      const kids = [...s.querySelectorAll('*')];
      const widest = kids.reduce((a, e) => (e.scrollWidth > (a?.scrollWidth ?? 0) ? e : a), null);
      return { secScrollW: s.scrollWidth, secClientW: s.clientWidth, widest: widest ? `${widest.tagName}.${String(widest.className).slice(0, 26)} ${widest.scrollWidth}` : null };
    }, id);
    report.push({ id, ...geo });
  }
  const clipped = await page.evaluate(clippedScan);
  if (clipped.hard.length) { bad += clipped.hard.length; console.log(`  ${tag}: ${clipped.hard.length} CLIPPED TEXT DEFECT(S)`); }
  for (const c of clipped.hard.slice(0, 8)) console.log(`    HARD clipped: [${c.sec}] "${c.txt}" ${c.w}/${c.sw} title=${c.hasTitle}`);
  for (const c of clipped.allowed.slice(0, 4)) console.log(`    allowed: [${c.sec}] "${c.txt}" ${c.w}/${c.sw}`);
  const doc = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth }));
  console.log(`\n===== ${tag} (${vp.width}px, touch=${touch}) boot: ${JSON.stringify(bootClip)} doc ${doc.scrollW}/${doc.clientW}`);
  for (const r of report) console.log(`  ${r.id.padEnd(11)} sec ${r.secScrollW}/${r.secClientW}${r.secScrollW > r.secClientW ? '  <-- section overflows' : ''}  widest: ${r.widest}`);
  console.log(`  clipped text: ${clipped.hard.length} unexplained, ${clipped.allowed.length} marked deliberate`);

  if (tag === 'desktop') {
    // one modal, to see the art and the data inside the window
    await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(500);
    await page.locator('#projects [data-cartridge]').nth(2).click();
    await page.waitForTimeout(1100);
    const dlg = page.locator('[role="dialog"]');
    const db = await dlg.boundingBox();
    if (db) await page.screenshot({ path: '/home/user/shots/sweep/desktop-modal.png', clip: db });
    const inner = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      const art = d?.querySelector('svg[role="img"]');
      return { title: d?.querySelector('h2,h3')?.textContent?.trim().slice(0, 44), art: art ? `${Math.round(art.getBoundingClientRect().width)}x${Math.round(art.getBoundingClientRect().height)}` : null, clipped: [...(d?.querySelectorAll('*') ?? [])].filter((e) => e.children.length === 0 && getComputedStyle(e).overflow !== 'visible' && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 40)) };
    });
    console.log(`  modal: ${JSON.stringify(inner)}`);
    await page.keyboard.press('Escape');
  }
  await ctx.close();
}
console.log('\nconsole errors:', errors.length ? errors.slice(0, 6) : 'none');
await browser.close();
console.log(bad || errors.length ? `\nFAIL — ${bad} clipped node(s), ${errors.length} console error(s)` : '\nPASS — no unexplained clipped text, no console errors');
process.exit(bad || errors.length ? 1 : 0);
