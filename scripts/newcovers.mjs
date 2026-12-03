/* covers + modal headers for the projects added in this round, rendered from the
 * built page so what is judged is what ships.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const IDS = ['agentic-sdlc', 'micronucleus', 'dsa-visualizer', 'authenticheck', 'pixelforge'];
mkdirSync('/home/user/shots/new', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.keyboard.press('Space');
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 9000 });
await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await page.waitForTimeout(1200);

const out = [];
for (const id of IDS) {
  const card = page.locator(`[data-cartridge="${id}"]`);
  const art = card.locator('svg[role="img"]').first();
  const label = await art.getAttribute('aria-label');
  await art.screenshot({ path: `/home/user/shots/new/cover-${id}.png` });
  await card.locator('button').first().click();
  await page.waitForSelector('[role="dialog"]', { timeout: 6000 });
  await page.waitForTimeout(700);
  const head = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const txt = (d?.innerText || '').replace(/\s+/g, ' ');
    return {
      title: d?.querySelector('h2')?.innerText?.trim() ?? null,
      bannerW: Math.round(d?.querySelector('svg[role="img"]')?.getBoundingClientRect().width ?? 0),
      hasTbc: /YEAR TBC|ROLE|STATUS/.test(txt),
      specRows: [...(d?.querySelectorAll('dl > div') || [])].map((n) => n.innerText.replace(/\s+/g, ' ')),
      head3: txt.slice(0, 220),
    };
  });
  await page.screenshot({ path: `/home/user/shots/new/modal-${id}.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  out.push({ id, label, ...head });
}
for (const o of out) {
  console.log(`\n${o.id}  banner ${o.bannerW}px\n  label "${o.label}"\n  title "${o.title}"\n  spec ${JSON.stringify(o.specRows)}\n  head "${o.head3}"`);
}
console.log('\nconsole errors:', errors.length ? errors.slice(0, 4) : 'none');
await browser.close();
