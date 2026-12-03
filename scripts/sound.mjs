/**
 * scripts/sound.mjs — the audio contract, asserted rather than trusted.
 *
 * 1. Nothing is synthesized before a gesture, and a *persisted* preference does not
 *    create an AudioContext on load (that was a real autoplay-warning bug).
 * 2. State is read, never assumed: the sequence derives on/off from aria-pressed.
 * 3. While ON, real interactions synthesize cues; while OFF they do not.
 * 4. Disabling suspends the graph instead of leaving a silent audio thread running.
 * 5. The choice survives a reload, and hydration never plays a blip.
 */
import { chromium } from 'playwright-core';

const bar = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});
const out = {};
const warns = [];
const ctx = await bar.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => {
  // A returning visitor who already opted in. Seeded once per tab: sessionStorage
  // survives a reload, so the app's own writes are what the reload check reads back.
  if (!sessionStorage.getItem('pxl:seeded')) {
    sessionStorage.setItem('pxl:seeded', '1');
    localStorage.setItem('pxl:sound', 'on');
  }
  window.__ctxs = [];
  window.__starts = 0;
  const RealAC = window.AudioContext;
  window.AudioContext = class extends RealAC {
    constructor(...a) {
      super(...a);
      window.__ctxs.push(this);
      const real = this.createOscillator.bind(this);
      this.createOscillator = () => {
        const o = real();
        const start = o.start.bind(o);
        o.start = (...args) => {
          window.__starts += 1;
          return start(...args);
        };
        return o;
      };
    }
  };
});
const page = await ctx.newPage();
page.on('console', (m) => {
  if (m.type() === 'warning' && /AudioContext|autoplay/i.test(m.text())) warns.push(m.text().slice(0, 120));
});
page.on('pageerror', (e) => {
  out.pageErrors = (out.pageErrors ?? []).concat(String(e).slice(0, 160));
});

const snap = () =>
  page.evaluate(() => ({
    contexts: window.__ctxs.length,
    state: window.__ctxs[window.__ctxs.length - 1]?.state ?? null,
    starts: window.__starts,
    labels: [...document.querySelectorAll('[data-sound-toggle]')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()),
    pressed: [...document.querySelectorAll('[data-sound-toggle]')].map((b) => b.getAttribute('aria-pressed')),
  }));
const isOn = () => page.evaluate(() => document.querySelector('[data-sound-toggle]')?.getAttribute('aria-pressed') === 'true');
const setSound = async (want) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await isOn()) === want) return;
    await page.locator('[data-sound-toggle]').first().click();
    await page.waitForTimeout(350);
  }
  throw new Error(`could not reach SND ${want ? 'ON' : 'OFF'}`);
};

await page.goto('http://localhost:4173/', { waitUntil: 'load' });
await page.waitForTimeout(5200);

/* 1 — a stored preference alone must not open a context or make a sound */
out.loadWithPersistedOn = await snap();

/* inert click: a gesture, but no cue-owning control behind it */
await page.mouse.click(4, 620);
await page.waitForTimeout(300);
out.afterInertGesture = await snap();

/* 2/3 — hover + press a cartridge while ON */
await page.locator('#projects').scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await setSound(true);
out.beforeCues = await snap();
const card = page.locator('li:has(button[aria-label^="Open project window"]) button').first();
await card.hover();
await page.waitForTimeout(260);
out.afterHover = await snap();
await card.click();
await page.waitForTimeout(500);
out.afterOpen = await snap();
out.modalOpen = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* 4 — turning off parks the graph, and stays quiet */
await setSound(false);
await page.waitForTimeout(300);
out.rightAfterOff = await snap();
await card.hover();
await card.click();
await page.waitForTimeout(400);
out.whileOff = await snap();
out.modalAfterOffClick = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
await page.keyboard.press('Escape');

/* 5 — the off choice survives a reload, and still makes no context on load */
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(4600);
out.reloadOff = await page.evaluate(() => ({
  stored: localStorage.getItem('pxl:sound'),
  contexts: window.__ctxs.length,
  starts: window.__starts,
  pressed: document.querySelector('[data-sound-toggle]')?.getAttribute('aria-pressed'),
}));
out.warnings = [...new Set(warns)];

await bar.close();
console.log(JSON.stringify(out, null, 1));

const grew = (a, b) => (out[b].starts > out[a].starts ? 'yes' : 'NO');
const verdict = {
  noContextBeforeGesture: out.loadWithPersistedOn.contexts === 0,
  noAutoplayWarning: out.warnings.length === 0,
  noBlipOnHydration: out.loadWithPersistedOn.starts === 0 && out.afterInertGesture.starts === 0,
  hoverCueWhileOn: grew('beforeCues', 'afterHover'),
  clickCueWhileOn: grew('afterHover', 'afterOpen'),
  suspendedAfterOff: out.rightAfterOff.state === 'suspended',
  silentWhileOff: out.whileOff.starts === out.rightAfterOff.starts,
  togglesInSync: out.beforeCues.pressed.every((p) => p === 'true') && out.rightAfterOff.pressed.every((p) => p === 'false'),
  offPersisted: out.reloadOff.stored === 'off' && out.reloadOff.contexts === 0 && out.reloadOff.pressed === 'false',
  pageErrors: out.pageErrors ?? 'none',
};
console.log(JSON.stringify(verdict, null, 1));
const bad = Object.entries(verdict)
  .filter(([, v]) => v !== true && v !== 'yes' && v !== 'none')
  .map(([k, v]) => `${k} (${JSON.stringify(v)})`);
console.log(bad.length ? `FAIL:\n - ${bad.join('\n - ')}` : 'PASS — opt-in only, cues only while on, graph parked when off');
process.exitCode = bad.length ? 1 : 0;
