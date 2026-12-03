import { chromium } from 'playwright-core';

const URL = process.env.DEV_URL || 'http://localhost:5177/';
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const msgs = [];
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') msgs.push(m.type() + ': ' + m.text().slice(0, 160));
});
p.on('pageerror', (e) => msgs.push('pageerror: ' + String(e.message).slice(0, 160)));
await p.goto(URL, { waitUntil: 'load' });
await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 60000 });
await p.waitForTimeout(3500);
const state = await p.evaluate(() => ({
  hero: !!document.getElementById('boot-home'),
  canvas: !!document.querySelector('#hero-canvas canvas'),
  sections: [...document.querySelectorAll('main section[id]')].map((s) => s.id),
  imgs: document.images.length,
  nav: !!document.querySelector('header'),
  scrollX: document.documentElement.scrollLeft,
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  bodyPos: getComputedStyle(document.body).position,
}));
await p.screenshot({ path: 'shots/prod/dev-01-hero.png' });
await p.evaluate(() => document.getElementById('experience')?.scrollIntoView({ behavior: 'instant' }));
await p.waitForTimeout(1200);
await p.screenshot({ path: 'shots/prod/dev-02-experience.png' });
console.log('DEV STATE', JSON.stringify(state));
console.log('DEV CONSOLE', msgs.length ? JSON.stringify(msgs.slice(0, 8), null, 1) : 'clean — no errors or warnings');
await b.close();
