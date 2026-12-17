/*
 * Verifies this round's changes against the rendered page:
 *   1  the repo count is 48 and now also appears in the about-section SYSTEM LOG
 *   2  "Palette Audit" is gone from the DOM *and* from the shipped bundle
 *   3  no native cursor painted on top of the pixel sprite over a skill row
 *   4  the right-hand minimap names the section you just arrived at, then hides it
 *   5  the sprite hands the OS cursor back while the page is blurred or hidden
 *   6  nothing new overflows horizontally, no console errors
 *   7  under prefers-reduced-motion the rail label holds instead of blinking on and off
 * Run: node scripts/fixes.mjs        BASE=http://127.0.0.1:5173/ to test dev instead
 */
import { chromium } from 'playwright-core';
import { readdirSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { execFileSync } from 'node:child_process';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const DIST = '/home/user/pixel-portfolio/dist/assets';
const EXEC = '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome';
// The count is read from the data file rather than hardcoded here: it has already been bumped
// twice, and a gate pinned to a stale copy of a moving number reports a working app as broken.
const REPOS = Number(readFileSync('/home/user/pixel-portfolio/src/data/profile.js', 'utf8').match(/repoCount:\s*(\d+)/)[1]);
mkdirSync('/home/user/shots/fixes', { recursive: true });

const results = [];
const ok = (n, pass, d) => {
  results.push({ n, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}${d !== undefined ? `  — ${JSON.stringify(d)}` : ''}`);
};
/*
 * A check that was never attempted is not a check that passed. The pixel proofs below are conditional
 * on the environment being still, and headless is not always still — so they are counted, in a
 * denominator the summary prints, instead of quietly vanishing from a "57/57" line.
 */
const skipped = [];
const skip = (n, why) => {
  skipped.push({ n, why });
  console.log(`SKIP  ${n}  — not attempted: ${why}`);
};
const STILL = 'idle crops differ, so a pixel diff would prove nothing this run';

const browser = await chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(`${e.message} @ ${(e.stack || '').split('\n')[1]?.trim() ?? ''}`));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));

/* ------------------------------------------------------------------ boot text */
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
/* Poll, never sleep-and-hope: read the intro once its last line is on screen, which is
 * also after the /github line has been logged at 50% of the 2.9s intro. */
const boot = await page
  .waitForFunction(
    () => {
      const el = document.querySelector('[data-boot="screen"]');
      if (!el) return false;
      const txt = el.innerText;
      if (!/WELCOME, VISITOR/.test(txt)) return false;
      return {
        line: (txt.match(/mount \/github[^\n]*/) || [null])[0],
        hasPalette: /palette guard|NO BLUE|NO PURPLE/i.test(txt),
        mountLines: txt.split('\n').filter((l) => /mount \//.test(l)).length,
      };
    },
    null,
    { timeout: 8000 }
  )
  .then((h) => h.jsonValue());
ok('boot logs the repo count', boot.line === `mount /github ....................... ${REPOS} repos`, boot.line);
ok('boot has no palette-audit line', boot.hasPalette === false, { mountLines: boot.mountLines });

await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
await page.waitForTimeout(400);

/* --------------------------------------------------- 1. counts in the profile */
const dom = await page.evaluate((REPOS) => {
  const txt = document.body.innerText;
  const about = document.getElementById('about')?.innerText ?? '';
  const i = about.indexOf('SYSTEM LOG');
  /* Proximity, not DOM nesting: the line has to sit in the SYSTEM LOG block itself. */
  const log = i === -1 ? '' : about.slice(i, i + 400);
  return {
    vitals: new RegExp(`${REPOS}\\s*on GitHub`).test(about),
    badge: new RegExp(`${REPOS}\\s*REPOS`).test(txt),
    logLine: (log.match(/github repos[^\n]*/) || [null])[0],
    buildsLine: (log.match(/mounting \/projects[^\n]*/) || [null])[0],
    stale35: new RegExp(`(^|[^\\d])35([^\\d]|$)`).test(about),
    // targeted, not a bare grep for "public": the résumé text itself says "outside the public root"
    // and "public speaking", and a check that fires on those is a check people switch off.
    publicClaim:
      /public repositories on GitHub/i.test(txt) || /PUBLIC REPOS/.test(txt) || /github repos[^\n]*public/i.test(log),
    headingWord: (document.getElementById('projects')?.innerText.match(/\w+ cartridges/) || [null])[0],
  };
}, REPOS);
ok(`about vitals say ${REPOS} on GitHub`, dom.vitals === true);
ok(`hero stat badge says ${REPOS} REPOS`, dom.badge === true);
ok('no label claims a public count', dom.publicClaim === false, dom.publicClaim);
  ok('system log carries the repo count', dom.logLine === `github repos .................. ${REPOS} total`, dom.logLine);
ok('system log project count is derived', dom.buildsLine === 'mounting /projects ............ 8 builds', dom.buildsLine);
ok('projects heading word follows the data', dom.headingWord === 'Eight cartridges', dom.headingWord);
ok('no stale 35 left in the profile section', dom.stale35 === false);

/* -------------------------------------------- 2. the bundle is clean of audits */
const hits = [];
for (const rel of readdirSync(DIST).filter((f) => ['.js', '.css', '.html'].includes(extname(f)))) {
  const body = readFileSync(`${DIST}/${rel}`, 'utf8');
  if (/PALETTE AUDIT/i.test(body)) hits.push(`${rel}:PALETTE AUDIT`);
  if (/NO BLUE/i.test(body)) hits.push(`${rel}:NO BLUE`);
}
const domAudit = await page.evaluate(() => /palette audit/i.test(document.body.innerText));
ok('no palette-audit string in the bundle', hits.length === 0, hits);
ok('no palette-audit string on screen', domAudit === false);

/* --------------------- 4b. controls whose handler a prop spread used to swallow ---- */
/*
 * OPEN INVENTORY and save résumé both played a click and did nothing: `useHoverFx`
 * returns an `onClick`, and the spread landed after the element's own `onClick=`, so the
 * sound survived and the action did not. These assert the *outcome* of each control,
 * plus the nav label and the dev-mode reward, all of which are invisible to a build.
 */
{
  const hero = await page.evaluate(() => {
    const byText = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.innerText));
    return {
      inventory: !!byText(/OPEN INVENTORY/i),
      print: !!byText(/save résumé/i),
      navContact: (document.querySelector('header nav, [data-hud]')?.parentElement?.innerText || document.body.innerText)
        .split('\n')
        .map((s) => s.trim())
        .includes('CONTACT →'),
      navHire: /\bHIRE →/.test(document.querySelector('header')?.innerText || ''),
    };
  });
  ok('hero offers both controls', hero.inventory && hero.print, JSON.stringify(hero));
  ok('the header CTA reads CONTACT, not HIRE', hero.navContact && !hero.navHire, JSON.stringify(hero));

  // the print path is stubbed — asserting the call is the only honest check available
  await page.evaluate(() => {
    window.__printed = 0;
    window.print = () => {
      window.__printed += 1;
    };
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /save résumé/i }).first().click();
  await page.waitForTimeout(250);
  const printed = await page.evaluate(() => window.__printed);
  ok('save résumé reaches window.print', printed === 1, `calls: ${printed}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const yBefore = await page.evaluate(() => Math.round(window.scrollY));
  await page.getByRole('button', { name: /OPEN INVENTORY/i }).first().click();
  await page.waitForFunction((y) => Math.abs(window.scrollY - y) > 120, yBefore, { timeout: 6000 }).catch(() => {});
  /*
   * Then wait until it has actually stopped. The app smooth-scrolls, and under software
   * rendering 1490px of a 2200px trip is a normal thing to catch mid-flight — judging the
   * position while it is still moving is how a working button reads as a broken one.
   */
  // settle on the *target's* position, not on scrollY: a smooth scroll can be caught
  // between two frames with the page apparently still, and this run then measured the trip
  // mid-flight (top 707 instead of 62) and reported a working button as a broken one.
  await page
    .waitForFunction(
      () => {
        const el = document.querySelector('#projects');
        if (!el) return false;
        const top = Math.round(el.getBoundingClientRect().top);
        const s = window.__settleTop;
        window.__settleTop = s && s.top === top ? { top, n: s.n + 1 } : { top, n: 1 };
        return window.__settleTop.n > 3 && Math.abs(top - 62) <= 140;
      },
      null,
      { timeout: 9000, polling: 150 }
    )
    .catch(() => {});
  await page.waitForTimeout(220);
  const landed = await page.evaluate(() => {
    const el = document.getElementById('projects');
    return {
      top: Math.round(el.getBoundingClientRect().top),
      moved: Math.round(window.scrollY),
      hash: location.hash,
      // whatever the scroll offset is, the section has to be the thing on screen
      inView: el.getBoundingClientRect().top < window.innerHeight * 0.5 && el.getBoundingClientRect().bottom > 0,
    };
  });
  ok(
    'OPEN INVENTORY actually goes to the cartridges',
    landed.moved > 200 && landed.inView && landed.hash === '#projects',
    JSON.stringify(landed)
  );
}

function burstIsSeen(frames) {
  /*
   * Not a plain frame diff, and not an absolute colour count: the page's own drift is worth
   * 4-10% of changed pixels, and the bands are `mix-blend-mode: screen`, so over a cream
   * section they land near white and a "this pixel is amber" filter misses a fully painted
   * frame. `screen` can only ever *lift* what is underneath, so the honest measure is how
   * much of the clip got markedly brighter between the idle pair and the burst.
   */
  const py = [
    'from PIL import Image',
    'def lifted(a, b):',
    '    x = list(Image.open(a).convert("RGB").getdata())',
    '    y = list(Image.open(b).convert("RGB").getdata())',
    '    hit = sum(1 for (r1, g1, _), (r2, g2, _) in zip(x, y) if r2 - r1 > 40 and g2 - g1 > 20)',
    '    return 100.0 * hit / max(1, len(x))',
    'import json',
    `print(json.dumps({`,
    `    "before": round(lifted("/tmp/fx-idle.png", "/tmp/fx-idle2.png"), 2),`,
    `    "peak": round(max(${frames.map((f) => `lifted("/tmp/fx-idle.png", "${f}")`).join(', ')}), 2),`,
    `    "frames": ${frames.length},`,
    `}))`,
  ].join('\n');
  try {
    return JSON.parse(execFileSync('python3', ['-c', py], { encoding: 'utf8' }).trim());
  } catch (e) {
    return { before: -1, peak: -1, err: String(e).slice(0, 60) };
  }
}

/* --------------------- 4c. the Konami payoff: a reward, and a second meaning -------- */
{
  const typeCode = async () => {
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
      await page.keyboard.press(k);
      await page.waitForTimeout(28);
    }
  };
  /*
   * Reload first. `useKonami` decides burst-vs-pill from React state, not from the
   * `data-dev` attribute, so on a page that has already been unlocked once the tenth key is a
   * toggle and there is no one-shot to measure — that is the specified behaviour, and this
   * block has to test it from a cold start to mean anything.
   */
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .waitForFunction(() => document.body && !document.body.classList.contains('is-booting'), null, { timeout: 25000 })
    .catch(() => {});
  await page.waitForTimeout(2400); // past the hero's staggered reveal, so the idle pair is still
  /*
   * A DOM query proves the reward layer exists; the frames below prove it is actually seen.
   */  const clipBox = { x: 300, y: 200, width: 840, height: 420 };
  await page.screenshot({ path: '/tmp/fx-idle.png', clip: clipBox });
  await page.waitForTimeout(620);
  await page.screenshot({ path: '/tmp/fx-idle2.png', clip: clipBox });
  await typeCode();
  const fx = await page.evaluate(() => {
    const root = document.querySelector('[data-dev-fx]');
    return {
      painted: !!document.querySelector('[data-dev-burst]'),
      pointerEvents: root ? getComputedStyle(root).pointerEvents : null,
      dev: document.documentElement.hasAttribute('data-dev'),
      score: (document.querySelector('header')?.innerText.match(/SCORE (\d{5})/) || [null, null])[1],
      toast: [...document.querySelectorAll('[role="status"]')].map((n) => n.innerText.replace(/\s+/g, ' ')).join(' | '),
      /* if the visibility check ever fails, this says which piece was not painted */
      diag: [...(document.querySelector('[data-dev-burst]')?.children ?? [])].slice(0, 6).map((n) => {
        const cs = getComputedStyle(n);
        return `${n.className.split(' ').find((c) => c.startsWith('pxl-')) || n.tagName} op=${cs.opacity} tf=${cs.transform.slice(0, 14)} h=${Math.round(n.getBoundingClientRect().height)}`;
      }),
    };
  });
  /*
   * The star is allowed to wink, but only briefly: an unbounded blink is a constant animation,
   * and the whole point of the burst is that it *ends*. Sampled twice on purpose — the promise is
   * "moving now, still later", and asserting only the later half would also pass if nothing ever
   * blinked. The early sample belongs *here*, before the burst frames are shot: seven
   * screenshots cost the best part of a second and the wink window is 4.5s from the unlock, so
   * reading it afterwards measured a star that had legitimately already stopped.
   */
  const readStar = () =>
    page.evaluate(() => {
      const star = [...document.querySelectorAll('header span')].find((n) => n.textContent.trim() === '\u2605');
      if (!star) return 'no star';
      const cs = getComputedStyle(star);
      return `${cs.animationName}/${cs.animationIterationCount}`;
    });
  const winkNow = await readStar();

  /*
   * The one-shot is a flash, not a scene, and the burst is over inside 1.9s. Two timed samples
   * used to decide this, and on a loaded box both could land after the fade — the gate failed
   * while the reward was fine, which is worse than no gate because it trains you to ignore it.
   * So: sample the whole window as densely as screenshots allow and take the peak. The claim
   * being tested is "at some point in the burst, the screen got brighter", and that is what the
   * measurement now makes.
   */
  const frames = [];
  for (let i = 0; i < 7; i += 1) {
    const f = `/tmp/fx-d${i}.png`;
    await page.screenshot({ path: f, clip: clipBox });
    frames.push(f);
    if (i < 6) await page.waitForTimeout(120);
  }
  const seen = burstIsSeen(frames);   // after every frame exists, or it reads the previous run
  ok('unlock paints the one-shot fx layer', fx.painted, JSON.stringify(fx));
  // a moving baseline invalidates the measurement, so the gate is the *lift over* it
  ok('the burst is visible, not just mounted', seen.peak - seen.before > 6, JSON.stringify(seen));
  ok('the fx layer cannot eat a click', fx.pointerEvents === 'none', `pointer-events: ${fx.pointerEvents}`);
  ok('unlock turns the inspector on', fx.dev === true);
  ok('the hud grows an arcade score', /^\d{5}$/.test(fx.score || ''), `SCORE ${fx.score}`);
  await page.waitForTimeout(5200);
  const winkAfter = await readStar();
  ok(
    'the arcade star winks for a while and then stops',
    // while armed the utility is `blink 1s steps(1) infinite`; the promise is only that
    // the class is *gone* 4.5s later, so nothing is left pulsing for the rest of the visit
    winkNow.startsWith('blink') && winkAfter === 'none/1',
    `${winkNow} -> ${winkAfter}`
  );
  ok('the toast says what the reward is', /cartridge test passed/i.test(fx.toast), fx.toast.slice(0, 90));
  // and it leaves on its own: a permanent confetti layer is a defect, not a feature
  await page.waitForTimeout(2400);
  const gone = await page.evaluate(() => ({
    burst: !!document.querySelector('[data-dev-burst]'),
    pill: !!document.querySelector('[data-dev-pill]'),
    dev: document.documentElement.hasAttribute('data-dev'),
  }));
  ok('the one-shot really leaves', gone.burst === false && gone.pill === false, JSON.stringify(gone));
  ok(
    'the header still fits the page in dev mode',
    await page.evaluate(() => document.querySelector('header').getBoundingClientRect().width <= window.innerWidth),
    await page.evaluate(
      () =>
        `${Math.round(document.querySelector('header').getBoundingClientRect().width)}/${window.innerWidth}  bar contents: ${document
          .querySelector('header')
          .innerText.replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60)}`
    )
  );
  // a second entry is the inspector toggle, not a repeat of the burst
  await typeCode();
  await page.waitForTimeout(200);
  const toggle = await page.evaluate(() => ({
    dev: document.documentElement.hasAttribute('data-dev'),
    pill: /INSPECTOR OFF/i.test([...document.querySelectorAll('[role="status"]')].map((n) => n.innerText).join(' ')),
  }));
  ok('typing it again toggles the inspector off', toggle.dev === false && toggle.pill, JSON.stringify(toggle));
  await typeCode();
  await page.waitForTimeout(150);
  ok(
    '…and back on',
    await page.evaluate(() => document.documentElement.hasAttribute('data-dev'))
  );
}

/* -------------------------------------- 5. the cursor hands itself back on blur */
/* This runs BEFORE the row probe below, because that one writes `has-cursor` by hand;
 * React would not undo it, so measuring the class afterwards would prove nothing. */
await page.evaluate(() => document.getElementById('skills')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
await page.mouse.move(500, 400);
await page.mouse.move(540, 440);
// Gate on the flag React owns, then read the cascade it produced. The timeout is
// 8s rather than 2.5s: nine animated covers under software GL can hold the first
// settled frame past the old bound, which showed up as a harness timeout, not a defect.
await page.waitForFunction(
  () =>
    document.documentElement.classList.contains('has-cursor') &&
    getComputedStyle(document.querySelector('.pxl-cursor')).opacity === '1',
  null,
  { timeout: 8000 }
);
const before = await page.evaluate(() => ({
  armed: document.documentElement.classList.contains('has-cursor'),
  sprite: getComputedStyle(document.querySelector('.pxl-cursor')).opacity,
}));
await page.evaluate(() => {
  // hasFocus has to stay a function — the app calls it, and a getter here would throw
  document.hasFocus = () => false;
  window.dispatchEvent(new Event('blur'));
});
await page.waitForTimeout(150);
const duringBlur = await page.evaluate(() => ({
    armed: document.documentElement.classList.contains('has-cursor'),
    bodyCursor: getComputedStyle(document.body).cursor,
    rowCursor: getComputedStyle(document.querySelector('#skills .cursor-pointer') || document.body).cursor,
    sprite: getComputedStyle(document.querySelector('.pxl-cursor')).opacity,
  }));
await page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(150);
const duringHide = await page.evaluate(() => document.documentElement.classList.contains('has-cursor'));
await page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  document.hasFocus = () => true;
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(200);
const afterFocus = await page.evaluate(() => ({
    armed: document.documentElement.classList.contains('has-cursor'),
    rowCursor: getComputedStyle(document.querySelector('#skills .cursor-pointer') || document.body).cursor,
  }));
ok('armed before the dialog', before.armed === true && before.sprite === '1', before);
ok('blur puts the native cursor back', duringBlur.armed === false && duringBlur.bodyCursor !== 'none', duringBlur);
ok('and on the row that started this', duringBlur.rowCursor !== 'none', { rowCursor: duringBlur.rowCursor });
ok('the sprite parks itself while blurred', duringBlur.sprite === '0', { sprite: duringBlur.sprite });
ok('a hidden tab keeps it native', duringHide === false, { armedWhileHidden: duringHide });
ok('focus takes it back again', afterFocus.armed === true && afterFocus.rowCursor === 'none', afterFocus);

/* ------------------------------------ 3. one cursor, even over a skill row */
const rowProbe = await page.evaluate(() => {
  const row = document.querySelector('#skills .cursor-pointer') || document.body;
  const btn = document.querySelector('#skills button');
  const link = document.querySelector('a[href]');
  const cs = (el) => (el ? getComputedStyle(el).cursor : 'no element');
  const armed = document.documentElement.classList.contains('has-cursor');
  const withUs = { row: cs(row), btn: cs(btn), link: cs(link) };
  document.documentElement.classList.remove('has-cursor');
  const without = { row: cs(row), btn: cs(btn) };
  document.documentElement.classList.add('has-cursor');
  return { armed, withUs, without, hasUtility: row?.classList.contains('cursor-pointer') ?? false };
});
ok('pixel sprite is armed for the cursor probe', rowProbe.armed === true);
ok('skill row paints no native cursor', rowProbe.withUs.row === 'none', rowProbe.withUs);
ok('button and link too', rowProbe.withUs.btn === 'none' && rowProbe.withUs.link === 'none', rowProbe.withUs);
ok('the row really does carry cursor-pointer', rowProbe.hasUtility === true);
/*
 * The sprite may contain exactly one thing as text: the state label. A block comment left in
 * JSX children position once turned this element into a paragraph of grey prose trailing the
 * pointer, and no style-based check noticed, so the text itself is the assertion.
 */
const spriteText = await page.evaluate(() => {
  const el = document.querySelector('.pxl-cursor');
  return { text: el.innerText.replace(/\s+/g, ' ').trim(), markup: el.textContent.replace(/\s+/g, ' ').trim() };
});
ok('the sprite carries no stray text of its own', spriteText.text === '' && spriteText.markup === '', spriteText);
// React synthesises onMouseEnter from a delegated mouseover, so a hand-dispatched
// mouseenter on the node never reaches it — move a real pointer instead.
await page.hover('nav[aria-label="Section navigation"] button');
await page.waitForTimeout(240);
const spriteLabel = await page.evaluate(() => {
  const el = document.querySelector('.pxl-cursor');
  return { state: el.dataset.cursorState, text: el.innerText.replace(/\s+/g, ' ').trim() };
});
ok('and only the state label when there is one', spriteLabel.state === 'link' && spriteLabel.text === 'FOLLOW', spriteLabel);
ok('without the class the affordance returns', rowProbe.without.row === 'pointer', rowProbe.without);

/* ---------------------------------------------------------- 4. minimap arrival */
/*
 * The label's own opacity is a CSS transition, and a transition only reaches its end
 * value if the browser keeps handing out frames — in a throttled headless frame the
 * computed number can sit at its start value forever. So the checks here are on the
 * two things that are deterministic: the reveal STATE (data-reveal, an attribute the
 * component owns) and the CLASS the state writes, plus a proof from the shipped CSS
 * that the class actually wins over the base opacity-0. A pixel crop is then layered on
 * top when the environment is quiet enough for it to mean anything.
 */
const railSel = 'nav[aria-label="Quick section map"]';
const railW0 = await page.evaluate((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().width), railSel);
const cascade = await page.evaluate(() => {
  let idx0 = -1;
  let idx100 = -1;
  let i = 0;
  for (const s of document.styleSheets) {
    let rules;
    try {
      rules = s.cssRules;
    } catch {
      continue;
    }
    for (const r of rules) {
      if (r.selectorText === '.opacity-0') idx0 = i;
      if (r.selectorText === '.opacity-100') idx100 = i;
      i += 1;
    }
  }
  return { idx0, idx100, laterWins: idx100 > idx0 };
});
await page.evaluate(() => document.getElementById('skills')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await page.waitForTimeout(450);
const railBox = await page.evaluate((sel) => {
  const r = document.querySelector(sel).getBoundingClientRect();
  return { x: Math.max(0, Math.round(r.right) - 210), y: Math.round(r.top) - 16, width: 210, height: Math.round(r.height) + 32 };
}, railSel);
const crop = async (name) => {
  const buf = await page.screenshot({ clip: railBox });
  if (name) {
    writeFileSync(`/home/user/shots/fixes/${name}.png`, buf);
  }
  return buf;
};
/*
 * Stillness is judged from three samples. Two samples flip the whole pixel-proof block on and off
 * depending on whether headless happens to recomposite a frame in the 320ms gap, and a check that
 * disappears from half the runs is worth little even when the summary admits it. If any *adjacent*
 * pair agrees, the page was still for at least one interval and a diff of that pair means something.
 */
const idleA = await crop();
await page.waitForTimeout(320);
const idleB = await crop();
let idleC = idleB;
if (!idleA.equals(idleB)) {
  await page.waitForTimeout(320);
  idleC = await crop();
}
const quiet = idleA.equals(idleB) || idleB.equals(idleC);
const idleRef = idleA.equals(idleB) ? idleA : idleB;
const readRail = () =>
  page.evaluate(
    (sel) => {
      const nav = document.querySelector(sel);
      const li = [...nav.querySelectorAll('li')].find((l) => l.querySelector('[aria-current="true"]'));
      const open = [...nav.querySelectorAll('li > span')].filter((s) => s.classList.contains('opacity-100')).map((s) => s.textContent.trim());
      return {
        reveal: nav.dataset.reveal ?? null,
        activeLabel: li.querySelector('span').textContent.trim(),
        activeHasClass: li.querySelector('span').classList.contains('opacity-100'),
        open,
        w: Math.round(nav.getBoundingClientRect().width),
      };
    },
    railSel
  );
await readRail(); // let the spy settle on SKILLS before we look for a change
const wasReveal = await page.evaluate((sel) => document.querySelector(sel).dataset.reveal ?? null, railSel);
await page.evaluate(() => document.getElementById('experience')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
let shown = { reveal: null, timedOut: true };
try {
  shown = await page
    .waitForFunction(
      ([sel, prev]) => {
        const v = document.querySelector(sel).dataset.reveal;
        return v && v !== prev ? { reveal: v, timedOut: false } : false;
      },
      [railSel, wasReveal],
      { timeout: 4000 }
    )
    .then((h) => h.jsonValue());
} catch {
  shown = { reveal: null, timedOut: true };
}
ok('the rail notices the arrival', shown.timedOut === false, { wasReveal, now: shown.reveal });
ok('arrival names the section you landed on', shown.reveal === 'experience', shown.reveal);
const atArrival = await readRail();
ok('exactly one label is revealed', atArrival.open.length === 1, atArrival);
ok('it is the active section\'s label', atArrival.activeHasClass && atArrival.open[0] === atArrival.activeLabel, atArrival);
ok('rail never widens for the label', railW0 <= 28 && atArrival.w <= 28, { before: railW0, during: atArrival.w });
ok('.opacity-100 outranks .opacity-0 in the shipped CSS', cascade.laterWins === true, cascade);
const duringCrop = await crop('reveal-during');
await page.waitForTimeout(2900);
const afterState = await readRail();
ok('the reveal clears itself', afterState.reveal === 'none' && afterState.open.length === 0, afterState);
const afterCrop = await crop('reveal-after');
if (quiet) {
  ok('the label paints pixels the idle rail does not have', !duringCrop.equals(idleRef), { bytes: duringCrop.length });
  ok('and the rail goes back to its idle look', afterCrop.equals(idleRef) || !afterCrop.equals(duringCrop), {
    backToIdle: afterCrop.equals(idleRef),
  });
} else {
  skip('the label paints pixels the idle rail does not have', STILL);
  skip('and the rail goes back to its idle look', STILL);
}
// keyboard focus still pins a label open, independent of the arrival reveal
await page.evaluate((sel) => document.querySelector(sel + ' button').focus(), railSel);
await page.waitForTimeout(260);
const focusCrop = await crop('reveal-focus');
const focusState = await page.evaluate((sel) => {
  const li = document.querySelector(sel + ' button').closest('li');
  return { focused: document.activeElement?.getAttribute('aria-label'), isWithin: li.matches(':focus-within') };
}, railSel);
ok('keyboard focus reaches the rail button', focusState.focused === 'Jump to HOME' && focusState.isWithin === true, focusState);
if (quiet) {
  ok('focus paints that label too', !focusCrop.equals(idleRef), { bytes: focusCrop.length });
} else {
  skip('focus paints that label too', STILL);
}

/* ---- 5b. nothing that reads like source syntax may be painted as text ---- */
/*
 * Two defects in this codebase were the same defect: a block comment written among JSX
 * children is not a comment at all — it is a text node, and it renders. The cursor sprite
 * carried one once; the header bar did this round, measuring 428px of prose inside a
 * 390px viewport. Judge rendered text, because every style-based check passes on it.
 */
{
  const leak = await page.evaluate(() => {
    const re = /\/\*|\*\/|\{\/\*|className=|\bconst\s|=>\s/;
    const hits = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length) continue;
      /*
       * innerText falls back to textContent whenever an element is not being rendered — so a
       * <script> sitting in <body> reports its own source as "text", and index.html carries one now.
       * That source is real DOM text and not one painted pixel, and this check is about pixels.
       * Requiring a client rect keeps the check pointed at the defect it was written for: a comment
       * written among JSX children renders as a text node, and a rendered text node always has a box.
       */
      if (!el.getClientRects().length) continue;
      const txt = (el.innerText || '').trim();
      if (txt.length > 3 && re.test(txt)) hits.push(`${el.tagName}: ${txt.slice(0, 60)}`);
    }
    return { hits: hits.slice(0, 5), bodyHas: /\/\*/.test(document.body.innerText) };
  });
  ok('no source syntax rendered as text', leak.hits.length === 0 && !leak.bodyHas, leak);
}

/* ------------------------------------------------------------- 6. no overflow */
for (const [tag, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  await page.setViewportSize(vp);
  await page.waitForTimeout(300);
  const o = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('section, header, footer, nav')) {
      if (el.scrollWidth - el.clientWidth > 1 && getComputedStyle(el).overflowX === 'visible') {
        bad.push(`${el.tagName}#${el.id || el.className.slice(0, 18)} ${el.scrollWidth}>${el.clientWidth}`);
      }
    }
    return { doc: `${document.documentElement.scrollWidth}/${document.documentElement.clientWidth}`, bad };
  });
  ok(`${tag}: page width is exact`, Number(o.doc.split('/')[0]) <= Number(o.doc.split('/')[1]) + 1, o.doc);
  ok(`${tag}: no section overflows its box`, o.bad.length === 0, o.bad);
}
ok('no console or page errors this run', errs.length === 0, errs.slice(0, 4));
await ctx.close();

/* ------------------------------------ mobile: no rail, and the native cursor stays */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const mpage = await mctx.newPage();
await mpage.goto(BASE, { waitUntil: 'networkidle' });
await mpage.keyboard.press('Space');
await mpage.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
const mobile = await mpage.evaluate(() => {
  const nav = document.querySelector('nav[aria-label="Quick section map"]');
  return {
    minimap: nav ? getComputedStyle(nav).display : 'absent',
    sprite: !!document.querySelector('.pxl-cursor'),
    hide: document.documentElement.classList.contains('has-cursor'),
    rowCursor: getComputedStyle(document.querySelector('#skills .cursor-pointer') || document.body).cursor,
  };
});
ok('mobile renders no minimap to reveal', mobile.minimap === 'none' || mobile.minimap === 'absent', mobile.minimap);
ok('touch device keeps the native cursor', !mobile.sprite && !mobile.hide && mobile.rowCursor !== 'none', mobile);
await mctx.close();

/* ------------------------------- reduced motion: the label stays, it does not blink */
const rctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
});
const rpage = await rctx.newPage();
const rerrs = [];
rpage.on('pageerror', (e) => rerrs.push(e.message));
await rpage.goto(BASE, { waitUntil: 'networkidle' });
await rpage.keyboard.press('Space');
await rpage.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
await rpage.evaluate(() => document.getElementById('skills')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await rpage.waitForTimeout(400);
await rpage.evaluate(() => document.getElementById('experience')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
let rreveal = null;
try {
  rreveal = await rpage
    .waitForFunction(
      (sel) => {
        const v = document.querySelector(sel).dataset.reveal;
        return v === 'experience' ? v : false;
      },
      railSel,
      { timeout: 4000 }
    )
    .then((h) => h.jsonValue());
} catch {
  rreveal = null;
}
ok('reduced motion: arrival still names the section', rreveal === 'experience', rreveal);
await rpage.waitForTimeout(3200);
const rhold = await rpage.evaluate((sel) => {
  const nav = document.querySelector(sel);
  const shown = [...nav.querySelectorAll('li > span')].filter((s) => s.classList.contains('opacity-100')).map((s) => s.textContent.trim());
  return { reveal: nav.dataset.reveal, shown };
}, railSel);
ok('reduced motion: it holds instead of blinking out', rhold.reveal === 'experience' && rhold.shown.length === 1 && rhold.shown[0] === '05 campaign.log', rhold);
ok('reduced motion: no console errors from the rail', rerrs.length === 0, rerrs.slice(0, 3));
await rctx.close();

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(
  `\n${results.length - failed.length}/${results.length + skipped.length} checks passed` +
    `${skipped.length ? `  (${skipped.length} not attempted: ${skipped.map((f) => f.n).join(' | ')})` : ''}` +
    `${failed.length ? `  FAILED: ${failed.map((f) => f.n).join(' | ')}` : ''}`
);
process.exit(failed.length ? 1 : 0);
