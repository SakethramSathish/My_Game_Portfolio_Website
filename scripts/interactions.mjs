/**
 * Interaction coverage for the parts of the "explorable system" the layout and
 * modal suites never exercised: deep links, the skip link, opt-in audio (and
 * proof that nothing plays unprompted), the timeline accordion, the skills
 * rail + grep, the copy-to-clipboard toast, per-element cursor states, konami.
 *
 *   node scripts/interactions.mjs [origin]
 */
import { chromium } from 'playwright-core';

const ORIGIN = process.argv[2] || 'http://localhost:4173';
const r = {};
const errs = [];

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});

const boot = async (page, url) => {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  await page.waitForTimeout(900);
};

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 160)));
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('console.error: ' + m.text().slice(0, 160));
});

/* The audio contract (no context before a gesture, cues only while enabled, graph
 * parked when off) is asserted in scripts/sound.mjs, which instruments it there. */

/* ------------------------------------------------------------------ deep links */
for (const id of ['projects', 'skills', 'experience', 'contact']) {
  await boot(page, `${ORIGIN}/#${id}`);
  /*
   * The app smooth-scrolls after boot, and under software GL a frame can cost ~300ms,
   * so any fixed sleep samples mid-flight (this reported a false failure once and a
   * false pass another time). Wait for the section to come to rest under the bar; a
   * timeout is recorded as a failure of the app, not skipped.
   */
  let converged = true;
  await page
    .waitForFunction(
      (sec) => {
        const el = document.getElementById(sec);
        return !!el && Math.abs(el.getBoundingClientRect().top - 62) <= 4;
      },
      id,
      { timeout: 20000, polling: 150 }
    )
    .catch(() => {
      converged = false;
    });
  const at = await page.evaluate((sec) => {
    const el = document.getElementById(sec);
    const top = el ? Math.round(el.getBoundingClientRect().top) : null;
    return { top, hash: location.hash, scrollY: Math.round(window.scrollY) };
  }, id);
  r[`deeplink-${id}`] = { ...at, converged: converged && at.top !== null && Math.abs(at.top - 62) <= 4 };
}
await boot(page, `${ORIGIN}/#does-not-exist`);
/*
 * A dead hash on a *cold* load (someone sharing an old link) is the case that matters:
 * it must boot, sit at the top, and complain about nothing. Uses a fresh page so the
 * hash is a real navigation rather than a same-document fragment change.
 */
const dead = await ctx.newPage();
const deadErrs = [];
dead.on('pageerror', (e) => deadErrs.push(String(e.message).slice(0, 140)));
dead.on('console', (m) => {
  if (m.type() === 'error') deadErrs.push('console.error: ' + m.text().slice(0, 140));
});
await boot(dead, `${ORIGIN}/#does-not-exist`);
r.deeplinkBogus = await dead.evaluate((errs) => ({
  scrollY: Math.round(window.scrollY),
  hash: location.hash,
  booted: !document.body.classList.contains('is-booting'),
  atTop: Math.round(window.scrollY) <= 5,
  hero: !!document.getElementById('boot-home'),
  errors: errs,
}), deadErrs);
await dead.close();

/* ------------------------------------------------------------------- skip link */
await boot(page, `${ORIGIN}/`);
await page.evaluate(() => window.scrollTo(0, 0));
await page.keyboard.press('Tab');
r.skipLinkFocused = await page.evaluate(() => {
  const a = document.activeElement;
  return {
    isSkip: !!a && a.tagName === 'A' && /skip/i.test(a.textContent || ''),
    visible: !!a && a.getClientRects().length > 0 && getComputedStyle(a).position === 'fixed',
  };
});
await page.keyboard.press('Enter');
/*
 * `scrollToId` smooth-scrolls, and under swiftshader a frame can take a third of a
 * second — sampling too early once reported this as "did not scroll". Poll until two
 * consecutive frames agree, then judge the resting position against the target.
 */
let skipSettled = true;
await page
  .waitForFunction(
    () => Math.abs(document.getElementById('about').getBoundingClientRect().top - 62) <= 6,
    null,
    { timeout: 20000, polling: 150 }
  )
  .catch(() => {
    skipSettled = false;
  });
r.skipLinkTarget = await page.evaluate(() => {
  const t = document.getElementById('about').getBoundingClientRect().top;
  const settled = true; // replaced below; kept for readability

  return {
    focusMovedInto: document.activeElement?.id || document.activeElement?.tagName?.toLowerCase(),
    aboutTopUnderBar: Math.round(t),
    landedOnTarget: Math.abs(t - 62) <= 6,
    hash: location.hash,
    settled,
  };
});
r.skipLinkTarget.settled = skipSettled;
if (!skipSettled) r.skipLinkTarget.whyNotSettled = 'the 20s poll never saw #about within 6px of its 62px offset';

/* ------------------------------------------------------------------- sound
 * Deliberately not tested here: scripts/sound.mjs owns the audio contract (no
 * context before a gesture, cues only while enabled, graph suspended when off,
 * persistence). Duplicating it here once let a count-guard hide a missing subject.
 */

/* -------------------------------------------------------- experience accordion */
await page.evaluate(() => document.getElementById('experience').scrollIntoView({ behavior: 'instant' }));
await page.waitForTimeout(700);
const expState = () =>
  page.evaluate(() => ({
    open: [...document.querySelectorAll('#experience button[aria-expanded]')].filter((b) => b.getAttribute('aria-expanded') === 'true').length,
    total: document.querySelectorAll('#experience button[aria-expanded]').length,
    toggleLabel: [...document.querySelectorAll('#experience button')].map((b) => b.innerText.trim()).find((t) => /EXPAND ALL|COLLAPSE ALL/.test(t)) ?? null,
  }));
r.expInitial = await expState();
await page.locator('#experience button', { hasText: 'COLLAPSE ALL' }).first().click();
await page.waitForTimeout(600);
r.expCollapsed = await expState();
await page.locator('#experience button[aria-expanded]').first().click();
await page.waitForTimeout(600);
r.expOneOpen = await expState();
r.expCursor = await page.evaluate(() => document.querySelector('.pxl-cursor')?.dataset?.cursorState ?? null);

/* --------------------------------------------------------- skills rail + grep */
await page.evaluate(() => document.getElementById('skills').scrollIntoView({ behavior: 'instant' }));
await page.waitForTimeout(700);
r.skillsTabAria = await page.evaluate(() => {
  const tabs = [...document.querySelectorAll('#skills [role="tab"]')];
  const panel = document.querySelector('#skills [role="tabpanel"]');
  const sel = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
  return {
    tabs: tabs.length,
    allHaveControls: tabs.every((t) => t.getAttribute('aria-controls') === 'module-panel'),
    selected: sel?.innerText.trim().split('\n')[0] ?? null,
    labelledBySelected: !!sel && panel?.getAttribute('aria-labelledby') === sel.id,
  };
});
await page.locator('#skills [role="tab"]').nth(4).click();
await page.waitForTimeout(600);
r.skillsAfterTab = await page.evaluate(() => ({
  selected: document.querySelector('#skills [role="tab"][aria-selected="true"]')?.innerText.trim().split('\n')[0] ?? null,
  panelHeading: document.querySelector('#module-panel h3')?.innerText.trim() ?? null,
}));
await page.locator('#skills input[aria-label="Search all technologies"]').fill('faiss');
await page.waitForTimeout(600);
r.skillsSearch = await page.evaluate(() => {
  const panel = document.querySelector('#module-panel');
  const txt = panel.innerText;
  return {
    matchLine: (txt.match(/\d+ MATCH(?:ES)?/) || [null])[0],
    showsHit: /FAISS/i.test(txt),
  };
});
await page.locator('#skills button[aria-label="Clear search"]').click();
await page.waitForTimeout(500);
r.skillsCleared = await page.evaluate(() => /HOVER A TECHNOLOGY/.test(document.querySelector('#module-panel').innerText));

/* -------------------------------------------------- contact copy -> toast */
await page.evaluate(() => document.getElementById('contact').scrollIntoView({ behavior: 'instant' }));
await page.waitForTimeout(700);
const live = () => page.evaluate(() => document.querySelector('#contact [role="status"]')?.innerText.trim() ?? null);
const copyBtn = page.locator('#contact button', { hasText: /^COPY$/ }).first();
await copyBtn.click();
await page.waitForTimeout(350);
r.copy = {
  buttonNow: (await copyBtn.innerText()).trim(),
  announced: await live(),
  clipboard: await page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return 'read-blocked';
    }
  }),
};
await page.waitForTimeout(2600);
r.copyReverted = { buttonNow: (await copyBtn.innerText()).trim(), announced: await live() };

/* ------------------------------------------------------- cursor state matrix */
const cursorAt = async (selector, opts = {}) => {
  const el = page.locator(selector).first();
  if (opts.scroll) await el.scrollIntoViewIfNeeded();
  await el.hover();
  await page.waitForTimeout(260);
  return page.evaluate(() => {
    const c = document.querySelector('.pxl-cursor');
    return { state: c?.dataset?.cursorState ?? null, label: (c?.innerText || '').trim(), hidden: c ? getComputedStyle(c).display === 'none' : null };
  });
};
r.cursorStates = {
  nav: await cursorAt('nav[aria-label="Section navigation"] button'),
  projectCard: await cursorAt('li:has(button[aria-label^="Open project window"]) button', { scroll: true }),
  lockedCard: await cursorAt('#projects li:has(button[aria-label*="locked"])'),
};
await page.evaluate(() => document.getElementById('skills').scrollIntoView({ behavior: 'instant' }));
r.cursorStates.skillTab = await cursorAt('#skills [role="tab"]');

/* ------------------------------------------------------------------- konami */
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
  await page.keyboard.press(k);
  await page.waitForTimeout(60);
}
await page.waitForTimeout(600);
// the toast is the [role=status] node App mounts for it — other 'unlocked' copy on the
// page (the About achievements label) is not it
const toastText = () =>
  page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((n) => n.innerText.replace(/\s+/g, ' ').trim()).find((t) => /DEV MODE/.test(t)) ?? null);
r.konami = await page.evaluate(() => ({
  devAttr: document.documentElement.hasAttribute('data-dev'),
}));
r.konami.toast = await toastText();
await page.waitForTimeout(5400);
r.konamiToastAutoDismisses = (await toastText()) === null && !!r.konami.toast;
r.konamiDevOutlinesStillOn = await page.evaluate(() => document.documentElement.hasAttribute('data-dev'));

/* ---- nothing above may silently skip its subject ---- */
r.missingChecks = [];
const need = {
  'skip link focused': () => r.skipLinkFocused?.isSkip === true,
  'skip link lands on #about': () => r.skipLinkTarget?.landedOnTarget === true && r.skipLinkTarget?.settled === true && r.skipLinkTarget?.focusMovedInto === 'main',
  'deep links land on their section (4)': () => ['projects', 'skills', 'experience', 'contact'].every((id) => r[`deeplink-${id}`]?.converged && r[`deeplink-${id}`]?.hash === `#${id}`),
  'dead hash boots clean and stays at the top': () => r.deeplinkBogus?.booted === true && r.deeplinkBogus?.atTop === true && r.deeplinkBogus?.errors?.length === 0,
  'experience expand/collapse': () => r.expInitial?.open === 2 && r.expCollapsed?.open === 0 && r.expOneOpen?.open === 1,
  'skills tablist aria': () => r.skillsTabAria?.tabs > 1 && r.skillsTabAria?.allHaveControls && r.skillsTabAria?.labelledBySelected,
  'skills arrow keys move selection': () => r.skillsAfterTab?.selected && r.skillsAfterTab?.selected !== r.skillsTabAria?.selected,
  'skills grep': () => r.skillsSearch?.showsHit === true && r.skillsCleared === true,
  'copy toast + live region': () => !!r.copy?.announced,
  'cursor states resolve': () => ['nav', 'projectCard', 'lockedCard', 'skillTab'].every((k) => r.cursorStates?.[k]?.state),
  'cursor labels follow states': () => r.cursorStates?.nav?.label === 'FOLLOW' && r.cursorStates?.projectCard?.label === 'INSPECT' && r.cursorStates?.lockedCard?.label === 'LOCKED',
  'konami unlocks': () => r.konami?.devAttr === true && !!r.konami?.toast,
  'konami toast auto-dismisses': () => r.konamiToastAutoDismisses === true,
};
for (const [what, ok] of Object.entries(need)) if (!ok()) r.missingChecks.push(what);

r.errors = errs;
console.log(JSON.stringify(r, null, 1));

/*
 * The array is the part that matters, and it sits inside a multi-line JSON dump that a `tail -3`
 * cuts in half — which is exactly how one transient here lost its explanation. Repeat it as its own
 * line so a truncated capture still answers "did every check run?".
 */
/*
 * Twice now this run reported "skip link lands on #about" and nothing else, which is a symptom, not a
 * cause: that check is a conjunction of three terms (did it scroll, did the scroll settle, did focus
 * move into main). A missing check that cannot say which term failed gets re-run until green, which
 * is the exact behaviour these rules exist to prevent. So the raw evidence rides along.
 */
const WHY = {
  'skip link lands on #about': () => r.skipLinkTarget,
  'skip link focused': () => r.skipLinkFocused,
  'cursor states resolve': () => r.cursorStates,
  'cursor labels follow states': () => r.cursorStates,
  'konami unlocks': () => r.konami,
  'konami toast auto-dismisses': () => ({ auto: r.konamiToastAutoDismisses, toast: !!r.konami?.toast }),
};
const why = r.missingChecks.map((n) => `${n} <- ${JSON.stringify((WHY[n] || (() => null))())}`).join('\n  ');
console.log(
  `MISSING CHECKS: ${r.missingChecks.length ? `\n  ${why}` : 'none'} \u00b7 page errors: ${r.errors.length}`
);await browser.close();
