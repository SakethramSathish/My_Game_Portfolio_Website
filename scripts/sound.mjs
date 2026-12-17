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
  window.__gains = [];
  const RealAC = window.AudioContext;
  window.AudioContext = class extends RealAC {
    constructor(...a) {
      super(...a);
      window.__ctxs.push(this);
      // every gain node this page makes, in creation order: the FIRST one is the master, because
      // ensure() builds it before any cue or music bus. That is how this file checks a *real* level
      // instead of trusting the app's own readout.
      const realGain = this.createGain.bind(this);
      this.createGain = (...ga) => {
        const g = realGain(...ga);
        window.__gains.push(g);
        return g;
      };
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


/* --------------------------------------------------------------- volume fader */
/*
 * The HUD fader is a named control with a claimed effect, so the gate measures the effect: the actual
 * gain node's value, not the percentage printed next to it. It also holds the two things a hover
 * disclosure usually breaks — the closed panel must not sit in the tab order, and moving a volume
 * slider while the site is MUTED must not conjure an AudioContext into existence.
 */
const volState = () =>
  page.evaluate(() => {
    const wrap = document.querySelector('[data-volume-wrap]');
    const panel = wrap?.querySelector('[data-volume-panel]');
    const input = wrap?.querySelector('input[data-volume="range"]');
    const cs = panel ? getComputedStyle(panel) : null;
    let stored = 'blocked';
    try {
      stored = localStorage.getItem('pxl:volume');
    } catch {
      /* storage blocked */
    }
    return {
      panelVis: cs ? cs.visibility : 'absent',
      shownToUser: !!(input && input.checkVisibility && input.checkVisibility({ visibilityProperty: true, opacityProperty: false })),
      input: input ? Number(input.value) : null,
      readout: wrap?.querySelector('[data-volume-readout]')?.textContent?.trim() ?? null,
      ariaLabel: input?.getAttribute('aria-label') ?? null,
      valueText: input?.getAttribute('aria-valuetext') ?? null,
      stored,
      contexts: window.__ctxs.length,
      starts: window.__starts,
      masterGain: window.__gains.length ? Number(window.__gains[0].gain.value.toFixed(3)) : null,
    };
  });
// fill() is not supported on input[type=range], and React only sees a value pushed through the
// native setter — assign it the way the browser would and let onChange do the rest.
const setRange = (v) =>
  page.evaluate((val) => {
    const el = document.querySelector('[data-volume-wrap] input[data-volume="range"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, String(val));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, v);
const near = (x, y) => x !== null && x !== undefined && Math.abs(x - y) < 0.002;

out.volClosed = await volState();
await page.hover('[data-volume-wrap]');
await page.waitForTimeout(240);
out.volHover = await volState();
await setRange(60);
await page.waitForTimeout(240);
out.volDragWhileMuted = await volState();

await page.mouse.move(2, 720); // leave the disclosure, then reach it by keyboard only
await page.waitForTimeout(200);
await page.locator('[data-sound-toggle]').first().focus();
await page.waitForTimeout(220);
out.volFocus = await volState();
await page.keyboard.press('Tab');
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(220);
out.volKey = await volState();

await setSound(true); // a gesture: the first AudioContext is allowed to exist now
await page.waitForTimeout(360);
out.volAfterEnable = await volState();
await setRange(30);
await page.waitForTimeout(240);
out.volDragWhileOn = await volState();

await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(4600);
out.volReload = await volState();
await page.evaluate(() => localStorage.setItem('pxl:volume', '9'));
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(4600);
out.volClamp = await volState();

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
  volumeClosedAtRest: out.volClosed.panelVis === 'hidden' && out.volClosed.shownToUser === false,
  volumeRevealedByHover: out.volHover.panelVis === 'visible' && out.volHover.shownToUser === true,
  volumeRevealedByFocus: out.volFocus.panelVis === 'visible',
  volumeMutedDragMakesNoContext: out.volDragWhileMuted.contexts === 0 && out.volDragWhileMuted.starts === 0,
  volumeStoredWhileMuted: out.volDragWhileMuted.stored === '0.6' && out.volDragWhileMuted.readout === '60%',
  // The readout and the gain node must agree, whatever the sequence of steps got them there:
  // an assertion pinned to 0.6 was a stale expectation of mine (a Tab+ArrowRight step moved the level
  // to 0.65 first) and it would break on any change to the step size while proving nothing new.
  volumeGainMatchesReadout: out.volAfterEnable.masterGain !== null && Math.abs(out.volAfterEnable.masterGain - out.volAfterEnable.input / 100) < 0.002,
  // and the bug this whole pair exists to catch: a context built after a gesture must start at the
  // level the user set while muted, not silently reset to the shipped default.
  volumeLevelSurvivesContextCreation: Math.abs(out.volAfterEnable.masterGain - out.volKey.input / 100) < 0.002,
  volumeLiveDragMovesGain: near(out.volDragWhileOn.masterGain, 0.3),
  volumeKeyboardSteps: out.volKey.input === 65 && out.volKey.readout === '65%',
  volumePersistsAcrossReload: out.volReload.stored === '0.3' && out.volReload.readout === '30%',
  volumeClampsJunkStorage: out.volClamp.readout === '100%' && out.volClamp.input === 100,
  volumeSliderIsLabelled: out.volClosed.ariaLabel === 'Interface sound volume' && /percent/.test(out.volClosed.valueText || ''),
  pageErrors: out.pageErrors ?? 'none',
};
console.log(JSON.stringify(verdict, null, 1));
const bad = Object.entries(verdict)
  .filter(([, v]) => v !== true && v !== 'yes' && v !== 'none')
  .map(([k, v]) => `${k} (${JSON.stringify(v)})`);
console.log(bad.length ? `FAIL:\n - ${bad.join('\n - ')}` : 'PASS — opt-in only, cues only while on, graph parked when off, the fader moves the real gain');
process.exitCode = bad.length ? 1 : 0;
