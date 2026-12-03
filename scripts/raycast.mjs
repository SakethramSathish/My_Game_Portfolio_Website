import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 200)));
page.on('console', (m) => {
  if (m.type() === 'error') console.log('[console error]', m.text().slice(0, 200));
});
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
await page.waitForTimeout(2500);

// 1) dense synthetic sweep over the canvas, checking for the "project" cursor state
const sweep = await page.evaluate(async () => {
  const canvas = document.querySelector('#hero-canvas canvas');
  if (!canvas) return { error: 'no canvas' };
  const r = canvas.getBoundingClientRect();
  const label = () => document.querySelector('.pxl-cursor')?.innerText.trim() || '';
  const hits = [];
  for (let fx = 0.55; fx <= 0.98; fx += 0.03) {
    for (let fy = 0.15; fy <= 0.8; fy += 0.05) {
      const x = r.left + r.width * fx;
      const y = r.top + r.height * fy;
      for (const type of ['pointermove', 'mousemove', 'pointerover', 'mouseover']) {
        canvas.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true })
        );
      }
      await new Promise((res) => requestAnimationFrame(() => res()));
      await new Promise((res) => setTimeout(res, 12));
      if (label().includes('INSPECT') || label().includes('PROJECT')) hits.push({ fx: +fx.toFixed(2), fy: +fy.toFixed(2) });
    }
  }
  return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, hits: hits.slice(0, 5), hitCount: hits.length };
});
console.log('SYNTHETIC SWEEP:', JSON.stringify(sweep));

// 2) real mouse sweep (CDP trusted events) at a coarser grid
let real = null;
const cv = await page.locator('#hero-canvas canvas').boundingBox();
outer: for (let fx = 0.6; fx <= 0.96; fx += 0.04) {
  for (let fy = 0.2; fy <= 0.75; fy += 0.06) {
    await page.mouse.move(cv.x + cv.width * fx, cv.y + cv.height * fy, { steps: 2 });
    await page.waitForTimeout(120);
    const l = await page.evaluate(() => document.querySelector('.pxl-cursor')?.innerText.trim() || '');
    if (l.includes('INSPECT')) {
      real = { fx: +fx.toFixed(2), fy: +fy.toFixed(2), x: Math.round(cv.x + cv.width * fx), y: Math.round(cv.y + cv.height * fy) };
      break outer;
    }
  }
}
console.log('REAL SWEEP HIT:', JSON.stringify(real));
if (real) {
  await page.screenshot({ path: '/home/user/shots/prod/01c-3d-hover.png', clip: { x: 700, y: 140, width: 740, height: 560 } });
  await page.mouse.click(real.x, real.y);
  await page.waitForTimeout(900);
  console.log('CLICK OPENS MODAL:', JSON.stringify(await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]'), title: document.querySelector('[role="dialog"] h2')?.textContent?.slice(0, 30) }))));
} else {
  await page.screenshot({ path: '/home/user/shots/prod/01c-3d-nohover.png', clip: { x: 700, y: 140, width: 740, height: 560 } });
}
await browser.close();
