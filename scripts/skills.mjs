/*
 * The module rail: keyboard movement (APG tablist), roving tabindex, the "more tabs"
 * fade on a strip whose scrollbar is deliberately hidden, and centring of the selected
 * tab. Run: node scripts/skills.mjs
 */
import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const EXEC = '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome';
const results = [];
const ok = (n, pass, d) => { results.push({ n, pass, d }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}${d ? '  — ' + JSON.stringify(d) : ''}`); };

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
for (const [tag, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: tag === 'mobile', isMobile: tag === 'mobile' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(`${e.message} @ ${(e.stack || '').split('\n')[1]?.trim() ?? ''}`));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
  await page.evaluate(() => document.getElementById('skills')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(900);

  const rail = await page.evaluate(() => {
    const strip = document.querySelector('#skills [role="tablist"]');
    const tabs = [...strip.querySelectorAll('[role="tab"]')];
    return {
      scrollable: strip.scrollWidth - strip.clientWidth,
      mask: getComputedStyle(strip).maskImage !== 'none' || getComputedStyle(strip).webkitMaskImage !== 'none',
      tabbable: tabs.filter((t) => t.tabIndex === 0).length,
      total: tabs.length,
    };
  });
  ok(`${tag}: one tabbable tab (roving tabindex)`, rail.tabbable === 1, rail);
  ok(`${tag}: fade only where the strip scrolls`, rail.mask === (rail.scrollable > 4), { scrollablePx: rail.scrollable, fadeShown: rail.mask });

  const before = await page.evaluate(() => document.querySelector('#skills [role="tablist"]').scrollLeft);
  await page.locator('#skills [role="tab"]').first().focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(260);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(420);
  const afterRight = await page.evaluate(() => ({
    selected: document.querySelector('#skills [role="tab"][aria-selected="true"]')?.id,
    focus: document.activeElement?.id,
    scrollLeft: Math.round(document.querySelector('#skills [role="tablist"]').scrollLeft),
    heading: document.querySelector('#module-panel h3')?.innerText.trim().slice(0, 30),
  }));
  // modules are languages | frontend | backend | aiml | data | cloud, in that order
  ok(`${tag}: ArrowRight x2 moves selection and follows focus`, afterRight.selected === 'tab-backend' && afterRight.focus === 'tab-backend', afterRight);
  ok(`${tag}: panel follows the keyboard`, !!afterRight.heading && afterRight.heading.length > 2, { heading: afterRight.heading });
  if (tag === 'mobile') {
    ok(`${tag}: the selected tab is scrolled into view`, afterRight.scrollLeft > before, { before, after: afterRight.scrollLeft });
  }
  await page.keyboard.press('End');
  await page.waitForTimeout(320);
  const atEnd = await page.evaluate(() => document.querySelector('#skills [role="tab"][aria-selected="true"]')?.id);
  await page.keyboard.press('ArrowRight'); // wraps
  await page.waitForTimeout(320);
  const wrapped = await page.evaluate(() => document.querySelector('#skills [role="tab"][aria-selected="true"]')?.id);
  ok(`${tag}: End jumps last, ArrowRight wraps to first`, atEnd === 'tab-cloud' && wrapped === 'tab-languages', { atEnd, wrapped });

  console.log(`  ${tag} errors: ${errs.length ? errs.slice(0, 2) : 'none'}`);
  if (errs.length) ok(`${tag}: no console errors`, false, errs.slice(0, 2));
  await ctx.close();
}
await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} skills-rail checks passed`);
process.exit(failed.length ? 1 : 0);
