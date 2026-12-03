/* The modal footer has to stay honest as links come and go.
 *
 * A project with a repository and no live demo says SOURCE ONLY; a project with neither
 * says NO PUBLIC LINKS LISTED and must not grow a single anchor. Both states are real in
 * the data today, so this checks each one against the built page and exits non-zero if a
 * footer ever claims a link that is not there — or drops one that is.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';

/* id -> [the string the footer must contain, how many anchors it may contain] */
const EXPECT = {
  'agentic-sdlc': ['VIEW SOURCE', 1],
  enterokinase: ['LIVE SITE', 2],
  pixelforge: ['VIEW SOURCE', 1],
  'dsa-visualizer': ['VIEW SOURCE', 1],
  micronucleus: ['NO PUBLIC LINKS LISTED', 0],
};

mkdirSync('/home/user/shots/new', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2 });
const errs = [];
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.body.classList.contains('is-booting'), null, { timeout: 15000 }).catch(() => {});
await page.keyboard.press('Escape');
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 });
await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await page.waitForTimeout(900);

const rows = [];
for (const [id, [want, wantLinks]] of Object.entries(EXPECT)) {
  const card = page.locator(`[data-cartridge="${id}"]`);
  await card.locator('button').first().click();
  await page.waitForSelector('[role="dialog"]', { timeout: 6000 });
  await page.waitForTimeout(650);
  const foot = await page.evaluate(() => {
    const bar = document.querySelector('[role="dialog"] [class*="bg-coal"]');
    const anchors = [...(bar?.querySelectorAll('a') || [])];
    return {
      text: (bar?.innerText || '').replace(/\s+/g, ' ').trim(),
      links: anchors.map((a) => ({ label: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') })),
    };
  });
  const has = foot.text.includes(want);
  const count = foot.links.length === wantLinks;
  // a rendered anchor must point somewhere, and nowhere must point at a placeholder
  const hrefsOk = foot.links.every((l) => /^https?:\/\/[^/]+$|^[^<]*$/.test(l.href || '') && !/your-|placeholder|example\.com/i.test(l.href || ''));
  rows.push({ id, want, has, wantLinks, gotLinks: foot.links.length, count, hrefsOk, text: foot.text.slice(0, 110) });
  if (id === 'micronucleus') {
    await page.locator('[role="dialog"] [class*="bg-coal"]').screenshot({ path: '/home/user/shots/new/footer-micronucleus.png' });
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

let bad = 0;
for (const r of rows) {
  const ok = r.has && r.count && r.hrefsOk;
  if (!ok) bad += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(16)} "${r.want}" ${r.has ? '✓' : '✗'}  anchors ${r.gotLinks}/${r.wantLinks}  hrefs ${r.hrefsOk ? 'ok' : 'BAD'}`);
  console.log(`      footer: "${r.text}"`);
}
if (errs.length) {
  bad += 1;
  console.log('console errors:', errs.slice(0, 3));
} else {
  console.log('console errors: none');
}
await browser.close();
console.log(bad ? `\n${bad} footer state(s) wrong` : `\n${rows.length}/${rows.length} footers honest`);
process.exit(bad ? 1 : 0);
