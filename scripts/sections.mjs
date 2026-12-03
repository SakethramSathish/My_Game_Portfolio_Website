import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox','--use-gl=angle', '--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
await p.waitForTimeout(2200);
for (const id of ['about','projects','skills','experience','contact']) {
  await p.evaluate((i) => document.getElementById(i)?.scrollIntoView({ block: 'start', behavior: 'instant' }), id);
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `shots/prod/sec-${id}.png` });
}
await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
await p.waitForTimeout(900);
await p.locator('#projects button, #projects a').first().click().catch(()=>{});
await p.waitForTimeout(500);
await p.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant' }));
await p.keyboard.press('Escape');
await p.waitForTimeout(400);
const m = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await m.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await m.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
await m.waitForTimeout(2500);
for (const id of ['projects','skills','contact']) {
  await m.evaluate((i) => document.getElementById(i)?.scrollIntoView({ behavior: 'instant' }), id);
  await m.waitForTimeout(1200);
  await m.screenshot({ path: `shots/prod/m-${id}.png` });
}
await b.close();
console.log('done');
