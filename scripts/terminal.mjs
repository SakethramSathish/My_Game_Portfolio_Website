/**
 * The visitor shell is a real command line reading the same data files the UI
 * renders from — so it gets the same treatment as the visual layers: every
 * advertised command is executed and its output asserted.
 *
 *   node scripts/terminal.mjs [origin]
 */
import { chromium } from 'playwright-core';

const ORIGIN = process.argv[2] || 'http://localhost:4173';
const OUT = '/tmp/terminal.json';
const results = {};

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e.message).slice(0, 160)));
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('console.error: ' + m.text().slice(0, 160));
});

await page.addInitScript(() => {
  window.__printed = 0;
  window.print = () => {
    window.__printed += 1;
  };
});
await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
await page.waitForTimeout(1500);

const box = page.locator('[aria-label="Terminal output"]');
const linesNow = () => box.locator('> div').allInnerTexts();

const run = async (cmd) => {
  await page.locator('#pxl-term').click();
  await page.locator('#pxl-term').fill('');
  await page.locator('#pxl-term').type(cmd, { delay: 8 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(280);
  return linesNow();
};

/* ---------------------------------------------------------- help discoverability */
const help = await run('help');
const advertised = help
  .filter((l) => /^\s{2}\S/.test(l))
  .map((l) => l.trim().split(/\s{2,}/)[0]);
results.helpCommands = advertised;

// every command the app implements must be listed, and vice versa
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../pixel-portfolio/src/components/hero/HeroTerminal.jsx', import.meta.url), 'utf8');
// keys inside the `commands` memo: "help: () => [...]" — ls/cat are routed through `open`'s branch
const implemented = [...src.matchAll(/^ {6}([a-z]+): \(\) =>/gm)].map((m) => m[1]);
if (!implemented.length) throw new Error('could not read implemented commands from source');
results.implemented = implemented;
const advertisedKeys = new Set(advertised.map((k) => k.split(' ')[0]));
// `date` and `sudo` are deliberately not listed (a shell doesn't advertise its jokes)
const INTENTIONALLY_HIDDEN = ['date', 'sudo'];
results.undocumented = implemented.filter((k) => !advertisedKeys.has(k) && !INTENTIONALLY_HIDDEN.includes(k));
results.advertisedButMissing = advertised
  .map((k) => k.split(' ')[0])
  .filter((k, i, arr) => arr.indexOf(k) === i)
  .filter((k) => !implemented.includes(k) && !['open', 'clear', 'help'].includes(k));

/* ------------------------------------------------------------- each command */
const cases = {
  whoami: (ls) => ls.some((l) => /Sakethram Sathish/.test(l) && /—/.test(l)),
  'ls projects': (ls) => ls.some((l) => /\[1\]/.test(l)) && ls.some((l) => /\[4\]/.test(l)),
  skills: (ls) => /modules loaded/.test(ls.join('\n')),
  log: (ls) => /Anthem/.test(ls.join('\n')) && /Siemens/.test(ls.join('\n')),
  contact: (ls) => /ssakethram@gmail\.com/.test(ls.join('\n')),
  status: (ls) => /SYSTEM ONLINE/.test(ls.join('\n')) && /IST/.test(ls.join('\n')),
  date: (ls) => /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(ls.join('\n')),
  sudo: (ls) => /read-only/.test(ls.join('\n')),
  'cat focus.txt': (ls) => /llm agents/.test(ls.join('\n')),
  linkedin: (ls) => /opening linkedin profile/.test(ls.join('\n')),
};
// count of records straight from the data module the app itself imports —
// this is what makes the "cannot drift" claim testable instead of aspirational
const dataUrl = new URL('../pixel-portfolio/src/data/projects.js', import.meta.url);
const { projects: dataProjects, lockedSlot: dataLocked } = await import(dataUrl.href);

results.commands = {};
for (const [cmd, test] of Object.entries(cases)) {
  const ls = await run(cmd);
  results.commands[cmd] = test(ls) ? 'ok' : { FAIL: ls.slice(-4) };
}

/* ------------------------------------------------------ counts derived, not typed */
const inv = await run('ls projects');
const header = inv.find((l) => /\/inventory/.test(l)) || '';
const helpLine = (await run('help')).find((l) => /open 1-/.test(l)) || '';
results.inventoryCount = header.trim();
results.openRange = helpLine.trim();
results.drift = {
  recordsInData: dataProjects.length,
  lockedSlotExists: !!dataLocked,
  lsHeaderFollowsData: header.includes(`${dataProjects.length} cartridge`),
  helpRangeFollowsData: new RegExp(`open 1-${dataProjects.length}\\b`).test(helpLine),
};
results.drift.ok = results.drift.lsHeaderFollowsData && results.drift.helpRangeFollowsData;

/* ------------------------------------------------------------ open + modal */
await run('clear');
const beforeOpen = await run('open 2');
await page.waitForTimeout(700);
results.openTwo = await page.evaluate(() => {
  const d = document.querySelector('[role="dialog"]');
  return { dialog: !!d, title: d?.querySelector('h2')?.innerText.trim() ?? null, launching: !!document.body.textContent.includes('launching') };
});
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
results.openTwoClosed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));

// the encrypted slot is shown in the grid but must stay unopenable from the shell
const lockedIdx = dataProjects.length + 1;
results.openLocked = await run(`open ${lockedIdx}`);
results.openLockedRefused = results.openLocked.some((l) => /slot \d+ is encrypted|no cartridge in slot/.test(l));
results.openLockedOpensNothing = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
delete results.openLocked;

// the hint and `ls` both used to show a bracketed placeholder, and visitors faithfully
// typed `open <3>` / `open [3]`; either spelling has to reach the same cartridge.
for (const [spelling, name] of [['open <3>', 'angle'], ['open [3]', 'square'], ['open 3.', 'dot']]) {
  await run('clear');
  const lines = await run(spelling);
  const ok = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { dialog: !!d, title: d?.querySelector('h2')?.innerText.trim() ?? null };
  });
  // one key per spelling — collapsing them into the same sanitized name hid two of
  // the three cases behind each other, so only the last run was ever reported.
  results[`copied_${name}`] = ok.dialog && ok.title ? `opens ${ok.title}` : `FAIL ${JSON.stringify({ spelling, lines, ok })}`;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
}
results.openOutOfRange = (await run('open 99')).some((l) => new RegExp(`no cartridge in slot 99 \\(1-${dataProjects.length}\\)`).test(l))
  ? 'warns with the real range'
  : 'FAIL';

/* ------------------------------------------------- clickable cartridge rows */
await run('clear');
await run('ls projects');
const row = box.locator('button', { hasText: '[3]' }).first();
results.rowIsButton = await row.count();
if (results.rowIsButton) {
  await row.click();
  await page.waitForTimeout(700);
  results.rowOpensModal = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { dialog: !!d, title: d?.querySelector('h2')?.innerText.trim().slice(0, 34) ?? null };
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

/* ------------------------------------------------------ history, chips, clear */
await run('clear');
await run('whoami');
await run('status');
await page.locator('#pxl-term').click();
await page.keyboard.press('ArrowUp');
results.historyUp = await page.locator('#pxl-term').inputValue();
await page.keyboard.press('ArrowUp');
results.historyUp2 = await page.locator('#pxl-term').inputValue();
await page.keyboard.press('ArrowDown');
results.historyDown = await page.locator('#pxl-term').inputValue();
await page.keyboard.press('Escape');

const chip = page.locator('#boot-home button', { hasText: 'LS PROJECTS' }).first();
await chip.click();
await page.waitForTimeout(350);
results.chipRuns = (await linesNow()).some((l) => /\[2\]/.test(l)) ? 'ls projects ran from the chip' : 'FAIL';

await run('clear');
results.cleared = (await box.innerText()).includes('screen cleared');

/* ----------------------------------------------------- email -> clipboard */
await run('email');
results.clipboard = await page.evaluate(async () => {
  try {
    return await navigator.clipboard.readText();
  } catch (e) {
    return 'read-blocked: ' + String(e.message).slice(0, 40);
  }
});

/* ------------------------------------------------------- resume -> print */
await run('resume');
await page.waitForTimeout(400);
results.printTriggered = await page.evaluate(() => window.__printed);

/* ------------------------------------- output stays inside its own box, no page overflow */
results.geometry = await page.evaluate(() => {
  const el = document.querySelector('[aria-label="Terminal output"]');
  const panel = el.closest('.panel');
  const pr = panel.getBoundingClientRect();
  const er = el.getBoundingClientRect();
  return {
    insidePanel: er.right <= pr.right + 1 && er.bottom <= pr.bottom + 1,
    scrollsInternally: el.scrollHeight >= el.clientHeight,
    docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});

/* ---------------------------------------------------------- reduced motion parity */
{
  const rp = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const rerrs = [];
  rp.on('pageerror', (e) => rerrs.push(String(e.message).slice(0, 120)));
  await rp.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' });
  await rp.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  await rp.waitForTimeout(900);
  await rp.locator('#pxl-term').type('help', { delay: 5 });
  await rp.keyboard.press('Enter');
  await rp.waitForTimeout(400);
  results.reducedMotion = {
    works: (await rp.locator('[aria-label="Terminal output"]').innerText()).includes('AVAILABLE COMMANDS'),
    errors: rerrs,
  };
  await rp.close();
}

results.errors = errs;
console.log(JSON.stringify(results, null, 1));
const fs = await import('node:fs');
fs.writeFileSync(OUT, JSON.stringify(results, null, 1));

/* This script used to print a verdict and always exit 0, which meant a red line in the
 * report could still be read as a green run. Walk the results and fail on it instead.
 */
const bad = [];
const walk = (obj, path) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, `${path}${k}.`);
    else if (typeof v === 'boolean' && !v) bad.push(`${path}${k}`);
    else if (typeof v === 'string' && v.startsWith('FAIL')) bad.push(`${path}${k}`);
  }
};
walk(results, '');
if (errs.length) bad.push(`consoleErrors(${errs.length})`);
console.log(bad.length ? `FAILED: ${bad.join(', ')}` : 'all terminal checks green');
await browser.close();
process.exit(bad.length ? 1 : 0);
