import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => {
  localStorage.setItem('pxl:sound', 'on');
  window.__ctx = 0;
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__ctx++; } };
});
const p = await ctx.newPage();
const msgs = [];
p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') msgs.push(`${m.type()}: ${m.text().slice(0, 140)}`); });
p.on('pageerror', (e) => msgs.push(`pageerror: ${String(e).slice(0, 160)}`));
await p.goto('http://localhost:4173/', { waitUntil: 'load' });
await p.waitForTimeout(5000); // through the boot, no gesture at all
const before = await p.evaluate(() => ({ created: window.__ctx, state: null }));
await p.mouse.click(4, 700); // a gesture
await p.waitForTimeout(800);
const after = await p.evaluate(() => ({ created: window.__ctx }));
await b.close();
console.log(JSON.stringify({
  contextsCreatedBeforeAnyGesture: before.created,
  contextsCreatedAfterGesture: after.created,
  messages: [...new Set(msgs)].filter((m) => !/favicon|Download the React DevTools/.test(m)),
}, null, 1));
