import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('/home/user/shots/round', { recursive: true });
const browser = await chromium.launch({
  executablePath: '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1300);
await page.screenshot({ path: '/home/user/shots/round/boot-mid.png' });
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
await page.screenshot({ path: '/home/user/shots/round/boot-handover.png' }); // the collapse frame, hero behind it
await page.waitForTimeout(700);

// the pointer itself: park it on a link, on a cartridge, and on the locked slot
await page.mouse.move(700, 430);
await page.waitForTimeout(250);
await page.mouse.move(700, 431);
await page.waitForTimeout(300);
const clip = (x, y, w = 340, h = 200) => ({ x: Math.max(0, x - w / 2), y: Math.max(0, y - h / 2), width: w, height: h });
await page.screenshot({ path: '/home/user/shots/round/cursor-hero.png', clip: clip(700, 431) });
const state1 = await page.evaluate(() => document.querySelector('.pxl-cursor')?.dataset.cursorState);

const card = page.locator('#projects [data-cartridge]').first();
await card.scrollIntoViewIfNeeded();
await page.waitForTimeout(700);
const bb = await card.boundingBox();
await page.mouse.move(bb.x + bb.width / 2, bb.y + 90);
await page.waitForTimeout(320);
await page.screenshot({ path: '/home/user/shots/round/cursor-project.png', clip: clip(bb.x + bb.width / 2, bb.y + 90) });
const state2 = await page.evaluate(() => document.querySelector('.pxl-cursor')?.dataset.cursorState);

const locked = page.locator('#projects [data-cartridge="locked"]');
await locked.scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
const lb = await locked.boundingBox();
await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2);
await page.waitForTimeout(320);
await page.screenshot({ path: '/home/user/shots/round/cursor-locked.png', clip: clip(lb.x + lb.width / 2, lb.y + lb.height / 2) });
const state3 = await page.evaluate(() => document.querySelector('.pxl-cursor')?.dataset.cursorState);
console.log(JSON.stringify({ hero: state1, project: state2, locked: state3 }));

await page.evaluate(() => document.getElementById('projects')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(900);
const g = await page.locator('#projects').boundingBox();
await page.screenshot({ path: '/home/user/shots/round/grid-final.png', clip: { x: g.x, y: Math.max(0, g.y), width: g.width, height: Math.min(900, g.height) } });
await browser.close();
