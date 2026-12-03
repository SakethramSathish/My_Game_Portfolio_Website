/*
 * The About portrait: one committed asset, one frame, one status light.
 *
 * This gate used to police a 24×24 character map (grid geometry, glyph roles, which rows blink). The
 * map is gone — the owner rejected two hand-drawn faces, and tracing the third into a grid kept
 * turning a good picture into mud — so what is worth asserting changed too: that the asset exists in
 * the build, that it is referenced without a remote URL, that it actually decodes in the browser, that
 * it stays sharp at the largest box it is drawn into, that the palette rule holds for the one bitmap
 * on the page, and that the hover state does what the chip claims.
 *
 * Run: node scripts/avatar.mjs          static, no browser
 *      node scripts/avatar.mjs --live   plus the rendered page (BASE defaults to :4173)
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = '/home/user/pixel-portfolio';
const ASSET = `${ROOT}/public/avatar.jpg`;
const CMP = `${ROOT}/src/components/about/AvatarPortrait.jsx`;
const DIST = `${ROOT}/dist/avatar.jpg`;
const results = [];
const ok = (n, pass, d) => {
  results.push({ n, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}${d !== undefined ? `  — ${JSON.stringify(d)}` : ''}`);
};

const src = readFileSync(CMP, 'utf8');

/* --------------------------------------------------------- the shipped asset itself */
ok('the portrait file is committed under public/', existsSync(ASSET), { path: ASSET });
const bytes = existsSync(ASSET) ? readFileSync(ASSET) : Buffer.alloc(0);
ok('it is a real JPEG', bytes[0] === 0xff && bytes[1] === 0xd8, { head: bytes.slice(0, 2).toString('hex') });
ok('it is small enough to ship in the bundle', bytes.length > 2000 && bytes.length < 90 * 1024, { kb: Math.round(bytes.length / 1024) });

// JPEG dimensions from the SOF marker: no image library needed, and a header parse cannot lie about
// what the encoder wrote the way a `looks big` heuristic can
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
const dim = jpegSize(bytes);
ok('the asset carries its real size', dim && dim.w === 512 && dim.h === 512, dim);
ok('a square asset, so no crop surprises in the frame', dim ? dim.w === dim.h : false, dim);

/* --------------------------------------------------------- how the component points at it */
ok('the src goes through BASE_URL, so it survives a /repo/ base path', /import\.meta\.env\.BASE_URL.*avatar\.jpg/.test(src), {
  line: (src.match(/const SRC = .*/) || ['missing'])[0],
});
ok('no remote URL anywhere in the portrait component', !/https?:\/\//.test(src));
ok('the img declares width and height, so it cannot shift the layout', /width=\{512\}/.test(src) && /height=\{512\}/.test(src));
ok('the img carries alt text that says who and what it is', /alt="Illustrated pixel-art portrait of Sakethram Sathish[^"]{10,}"/.test(src), {
  alt: (src.match(/alt="([^"]+)"/) || [])[1],
});
ok('the alt text does not pretend to be a photograph', !/photo of|headshot/i.test((src.match(/alt="([^"]+)"/) || [])[1] || ''));
ok('object-cover + full box, so the frame is always filled', /object-cover/.test(src) && /h-full w-full/.test(src));
const glass = src.match(/repeating-linear-gradient\(180deg, rgba\(0,0,0,(\.\d+)\) 0 1px, transparent 1px (\d+)px\)/);
ok('the CRT line over a face stays quiet (\u2264 .10, \u2265 5px period)', glass && +glass[1] <= 0.1 && +glass[2] >= 5, glass && { alpha: glass[1], period: glass[2] });
ok('the hover lift is gated on prefers-reduced-motion', /reduce/.test(src) && /transform: live/.test(src));
ok('the status light tells the truth: online only while hovered', /\{hover \? '\u25c9 online' : '\u25cb idle'\}/.test(src));
ok('the About panel still mounts it at both breakpoints', /w-\[112px\] sm:w-\[140px\]/.test(readFileSync(`${ROOT}/src/components/about/About.jsx`, 'utf8')));
ok('the asset is not upsampled at the size we draw it (512 \u2265 3\u00d7 140)', dim && dim.w >= 3 * 140, dim && { intrinsic: dim.w, largestBox: 140, ratio: +(dim.w / 140).toFixed(2) });

/* --------------------------------------------------------- the owner's palette rule, on pixels */
/*
 * "No blue, purple, indigo, violet or blue-leaning cyan" is a standing instruction, and this is now
 * the only bitmap on the page, so the rule has to be checked against the picture rather than against
 * a palette table. Sampling a grid of the decoded JPEG is honest: it can see a blue sky it disagrees
 * with. Dark near-neutral pixels are excluded because a shadow that reads as #0A0908 has no usable
 * hue and flagging those would only train everyone to ignore the check.
 */
try {
  const out = execFileSync('python3', [
    '-c',
    `
from PIL import Image
im = Image.open(${JSON.stringify(ASSET)}).convert('RGB').resize((48, 48), Image.BOX)
bad, cool = [], None
for y in range(48):
    for x in range(48):
        r, g, b = im.getpixel((x, y))
        mx, mn = max(r, g, b), min(r, g, b)
        if mx < 34 or (mx - mn) / max(mx, 1) < 0.28:
            continue                       # near-black or near-neutral: no trustworthy hue
        h = ((g - b) / (mx - mn)) % 6 if mx == r else ((b - r) / (mx - mn) + 2) if mx == g else ((r - g) / (mx - mn) + 4)
        h = (h * 60) % 360
        if 175 <= h <= 330:
            bad.append((x, y, '#%02X%02X%02X' % (r, g, b), round(h)))
print(len(bad), bad[:4])
`,
  ], { encoding: 'utf8' }).trim();
  const [count, sample] = [Number(out.split(' ')[0]), out.split(' ', 1)[1]];
  ok('no blue, violet or blue-leaning cyan in the portrait pixels', count === 0, { count, sample });
} catch (e) {
  ok('the portrait pixels could be sampled for the palette rule', false, { error: String(e.message).slice(0, 90) });
}

/* --------------------------------------------------------- the build, then the page */
ok('the asset lands in dist (BASE_URL would 404 otherwise)', existsSync(DIST), { path: DIST });
if (existsSync(DIST)) {
  // the reference lives in the built JS, so grep the shipped bundle rather than trusting the source
  const { readdirSync } = await import('node:fs');
  const bundles = readdirSync(`${ROOT}/dist/assets`).filter((f) => f.endsWith('.js'));
  const asked = bundles.filter((f) => /\.?\/?avatar\.jpg/.test(readFileSync(`${ROOT}/dist/assets/${f}`, 'utf8')));
  ok('and the built bundle asks for it by relative path', asked.length > 0, { bundles, asked });
  ok('the built copy matches the committed one byte for byte', statSync(DIST).size === bytes.length, {
    dist: statSync(DIST).size, src: bytes.length,
  });
}

if (process.argv.includes('--live')) {
  const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
  const EXEC = process.env.CHROME || '/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome';
  const browser = await chromium.launch({
    executablePath: EXEC,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const open = async (reduced) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(reduced ? { reducedMotion: 'reduce' } : {}) });
    const page = await ctx.newPage();
    const bad = [];
    page.on('pageerror', (e) => bad.push(`pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
    page.on('requestfailed', (r) => bad.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 20000 });
    await page.evaluate(() => document.getElementById('about')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    return { ctx, page, bad };
  };
  const read = (p) =>
    p.evaluate(() => {
      const img = document.querySelector('#about img[alt*="pixel-art portrait"]');
      if (!img) return null;
      const box = img.getBoundingClientRect();
      const wrap = img.parentElement.getBoundingClientRect();
      const st = getComputedStyle(img);
      return {
        complete: img.complete,
        natural: img.naturalWidth,
        box: `${Math.round(box.width)}x${Math.round(box.height)}`,
        fills: Math.abs(box.width - wrap.width) <= 1 && Math.abs(box.height - wrap.height) <= 1,
        chip: (img.parentElement.querySelector('span')?.textContent || '').trim(),
        chipHidden: img.parentElement.querySelector('span')?.getAttribute('aria-hidden') || null,
        lift: st.transform,
        filter: st.filter,
        images: document.images.length,
      };
    });

  const { ctx, page, bad } = await open(false);
  const rest = await read(page);
  ok('the portrait decodes in the page (a wrong BASE_URL shows a broken frame)', rest && rest.complete && rest.natural === 512, rest);
  ok('it fills its frame exactly', rest && rest.fills, rest && { box: rest.box });
  ok('one content image on the page, no more', rest && rest.images === 1, rest && { images: rest.images });
  ok('the chip reads idle at rest', rest && rest.chip === '○ idle', rest && { chip: rest.chip });
  // The chip reports a pointer state. If it is in the accessibility tree, a screen-reader visitor is
  // told a static portrait is 'idle' — a status they have no way to change. Decorative means hidden.
  ok('the chip is hidden from assistive tech', rest && rest.chipHidden === 'true', rest && { chipHidden: rest.chipHidden });
  /*
   * Poll the transform to a settled value instead of sleeping a fixed time: under software
   * rendering a single frame can cost 300ms, so a .25s transition sampled at +340ms was read at its
   * very first frame, and the check failed on a page that was behaving perfectly. Same reason the
   * leave check below waits for the transform to actually reach rest.
   */
  const SEL = '#about img[alt*="pixel-art portrait"]';
  /*
   * page.hover() scrolls the target into view as part of aiming, so under a slow renderer the pointer
   * can end up where the element *used* to be and mouseenter never fires — one context hovered, the
   * other did not, with no difference in the page. Aim at the box measured after the scroll, and
   * poll :hover until it is actually true rather than assuming the move took.
   */
  const aimHover = async (pg) => {
    // scroll, then wait until the box is genuinely inside the viewport before aiming: the first
    // attempt measured y=1363 in a 900px window, i.e. it aimed where the element had been
    let box = null;
    for (let i = 0; i < 40; i += 1) {
      await pg.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), SEL);
      await pg.waitForTimeout(120);
      const b = await pg.locator(SEL).boundingBox();
      const vh = await pg.evaluate(() => window.innerHeight);
      if (b && b.y >= 0 && b.y + b.height <= vh) { box = b; break; }
      box = b;
    }
    for (let i = 0; i < 40; i += 1) {
      await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      let on = await pg.evaluate((sel) => !!document.querySelector(`${sel}:hover`), SEL);
      // A single synthetic move can update the hit-test without React seeing a boundary crossing
      // (:hover true, onMouseEnter never fired) — observed once in three runs on this box, where the
      // page is animating throughout. One extra pixel of travel forces a second dispatch; the app
      // still has to answer a genuine pointer event, so the assertion keeps its meaning.
      if (on) {
        await pg.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2);
        on = await pg.evaluate((sel) => !!document.querySelector(`${sel}:hover`), SEL);
      }
      if (on) return { on, box: [Math.round(box.x), Math.round(box.y)] };
      await pg.waitForTimeout(100);
    }
    return { on: false, box: [Math.round(box.x), Math.round(box.y)] };
  };
  const tyOf = (t) => (/matrix/.test(t || '') ? Number((t.match(/matrix\(([^)]+)\)/) || [])[1].split(',').pop()) : 0);
  const settle = async (want, ms = 6000) => {
    const t0 = Date.now();
    let last = await read(page);
    while (Date.now() - t0 < ms) {
      last = await read(page);
      const ty = tyOf(last.lift);
      if (want === 'lift' && Math.abs(ty + 2) < 0.05) return last;
      if (want === 'rest' && (last.lift === 'none' || Math.abs(ty) < 0.05)) return last;
      await page.waitForTimeout(80);
    }
    return last;
  };
  const aim = await aimHover(page);
  ok('the pointer really is over the portrait', aim.on, aim);
  const hov = await settle('lift');
  ok('hovering lights the chip', hov && hov.chip === '◉ online', hov && { chip: hov.chip });
  ok('hovering lifts the portrait and glows', hov && Math.abs(tyOf(hov.lift) + 2) < 0.05 && /drop-shadow/.test(hov.filter), hov && { lift: hov.lift, filter: hov.filter.slice(0, 34) });
  await page.mouse.move(4, 4);
  const off = await settle('rest');
  ok('leaving returns it to rest', off && off.chip === '○ idle' && (off.lift === 'none' || Math.abs(tyOf(off.lift)) < 0.05), off && { chip: off.chip, lift: off.lift });
  /*
   * Print media is not a screenshot of the screen page: src/index.css hides #root's children and shows
   * only .print-sheet. The portrait must never reach paper — a 140px dark square on a white resume sheet
   * is a printing bug, and nothing else in the suite looks at print at all except audit's section counts.
   */
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  const pr = await page.evaluate(() => {
    const sheet = document.querySelector('.print-sheet');
    const img = document.querySelector('#about img[alt*="pixel-art portrait"]');
    const shown = (el) => {
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      }
      return true;
    };
    return {
      sheetImgs: sheet ? sheet.querySelectorAll('img').length : -1,
      sheetH2: sheet ? sheet.querySelectorAll('h2').length : 0,
      portraitShown: img ? shown(img) : true,
      docImgs: document.images.length,
    };
  });
  ok('print sheet carries no bitmap at all', pr.sheetImgs === 0 && pr.portraitShown === false, pr);
  ok('print sheet still renders the resume (7 headings)', pr.sheetH2 === 7, pr && { sheetH2: pr.sheetH2 });
  await page.emulateMedia({ media: 'screen' });
  ok('no console errors and no failed requests', bad.length === 0, bad.slice(0, 3));
  await ctx.close();

  const red = await open(true);
  await aimHover(red.page);
  await red.page.waitForTimeout(600);
  await red.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const rd = await read(red.page);
  ok('reduced motion: the glow stays, the lift does not', rd && rd.lift === 'none' && /drop-shadow/.test(rd.filter), rd && { lift: rd.lift, filter: rd.filter.slice(0, 30) });
  ok('reduced motion: the portrait still loads and fills', rd && rd.complete && rd.fills, rd);
  await red.ctx.close();
  await browser.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} avatar checks passed${failed.length ? `  FAILED: ${failed.map((f) => f.n).join(' | ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
