/**
 * scripts/make-favicon.mjs — designs, compares and emits the favicon set.
 *
 * Favicons are judged at 16px, so the mark is authored as a 16x16 pixel grid where every
 * feature is a whole unit — nothing that can smear when resampled — and the candidate is
 * proofed at 16/24/32/48/64 on both a dark and a light tab before anything ships.
 *
 * Three variants are rendered into a contact sheet (shots/favicon-sheet.png) so the choice
 * is made by looking, not by imagination:
 *   A  "screen"   the void S punched out of a lit amber tube (negative-space monogram)  [runner-up]
 *   D  "bezel"    A with void side bezels   ·   E  "two-stop"  A with a single amber->ember ramp
 *   B  "ember"    an ember->amber S on void, clean edges, no banding over the mark
 *   C  "scanline" B, with the CRT banding confined to the BACKGROUND so it never cuts the glyph
 *
 * The selected variant is written out as:
 *   public/favicon.svg                     the vector master (also inlined as a data URI)
 *   public/favicon-{16,32,48}.png          rendered by Chromium at exactly those pixels
 *   public/favicon.ico                     16/32/48 PNG frames in an ICO container
 *   public/apple-touch-icon.png            180x180, opaque
 *   public/icon-{192,512}.png              home-screen / share tiles
 *
 *   node scripts/make-favicon.mjs --review        # contact sheet only
 *   node scripts/make-favicon.mjs                 # sheet + write the shipped set
 *
 * Decision, made from the sheet rather than by taste-in-the-abstract:
 *   - banding drawn ACROSS the glyph (the first attempt) chops the letterform at 48px+ and
 *     turns it into a blob at 16px — scanlines belong behind the mark, or not at all;
 *   - B/C (ember glyph on void) are too thin to read at 16px: the tile reads as one dot;
 *   - D's void side-bezel costs 2 of 16 units of glow and makes the tile look narrow on a
 *     light tab bar;
 *   - A's burnt base band reads as a shadow that fights the letter's bottom stroke.
 *   E keeps A's negative-space legibility with one clean amber->ember ramp;
 *   F is shipped: same small-size reading as E, but its stepped gold->amber->ember->burnt
 *   ramp means the 128/512 renders look like a lit tube instead of two flat colour blocks.
 *   (Chosen from shots/favicon-sheet.png + shots/favicon-in-tab.png, both generated here.)
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', 'pixel-portfolio');
const PUB = resolve(ROOT, 'public');
const SHOTS = resolve(import.meta.dirname, '..', 'shots');

const C = {
  void: '#0A0908',
  coal: '#100E0A',
  panel: '#171410',
  line: '#2E281F',
  ember: '#FF7A1A',
  burnt: '#C24A12',
  amber: '#FFB627',
  gold: '#F2D024',
};

/* the 5x7 "S" from the site's own pixel face; '.' = empty, '#' = ink */
const S5x7 = ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'];

/** paint a glyph onto the grid; returns the rect markup */
function glyph({ rows, col0, row0, u, colors }) {
  const out = [];
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch !== '#') return;
      const fill = typeof colors === 'function' ? colors(r, rows.length) : colors;
      out.push(`<rect x="${col0 + c * u}" y="${row0 + r * u}" width="${u}" height="${u}" fill="${fill}"/>`);
    });
  });
  return out.join('');
}

const scan = (color, opacity, ys) =>
  ys.map((y) => `<rect x="0" y="${y}" width="16" height="1" fill="${color}" opacity="${opacity}"/>`).join('');

/* full-tile row bands, e.g. banded([[0,8,amber],[8,14,ember]]) */
function bands(list) {
  return list.map(([y0, y1, fill]) => `<rect x="0" y="${y0}" width="16" height="${y1 - y0}" fill="${fill}"/>`).join('');
}

export const VARIANTS = {
  A: {
    name: 'screen',
    blurb: 'void monogram punched out of a lit amber tube',
    svg: () =>
      bands([[0, 8, C.amber], [8, 14, C.ember], [14, 16, C.burnt]]) +
      glyph({ rows: S5x7, col0: 3, row0: 1, u: 2, colors: C.void }) +
      // one bright row at the top of the tube so the square never reads as a flat sticker
      `<rect x="0" y="0" width="16" height="1" fill="${C.gold}"/>`,
  },
  B: {
    name: 'ember',
    blurb: 'ember-to-amber S on void, no banding',
    svg: () =>
      `<rect width="16" height="16" fill="${C.void}"/>` +
      `<rect x="0" y="15" width="16" height="1" fill="${C.line}"/>` +
      glyph({
        rows: S5x7,
        col0: 3,
        row0: 1,
        u: 2,
        colors: (r, n) => (r === 3 ? C.gold : r < 2 ? C.amber : r > 4 ? C.burnt : C.ember),
      }),
  },
  D: {
    name: 'bezel',
    blurb: 'A with a 1u void side-bezel so the screen reads as hardware, not a sticker',
    svg: () =>
      `<rect width="16" height="16" fill="${C.void}"/>` +
      // the lit tube, inset one unit left/right
      [
        `<rect x="1" y="0" width="14" height="10" fill="${C.amber}"/>`,
        `<rect x="1" y="10" width="14" height="4" fill="${C.ember}"/>`,
        `<rect x="1" y="14" width="14" height="2" fill="${C.burnt}"/>`,
        `<rect x="1" y="0" width="14" height="1" fill="${C.gold}"/>`,
      ].join('') +
      glyph({ rows: S5x7, col0: 3, row0: 1, u: 2, colors: C.void }),
  },
  E: {
    name: 'two-stop',
    blurb: 'A reduced to a single amber->ember ramp with no base band',
    svg: () =>
      bands([[0, 9, C.amber], [9, 16, C.ember]]) +
      `<rect x="0" y="0" width="16" height="1" fill="${C.gold}"/>` +
      glyph({ rows: S5x7, col0: 3, row0: 1, u: 2, colors: C.void }),
  },
  F: {
    name: 'four-band',
    blurb: 'E with a stepped 4-band tube ramp so large sizes read as a glow, not two blocks',
    svg: () =>
      bands([[0, 2, C.gold], [2, 7, C.amber], [7, 12, C.ember], [12, 16, C.burnt]]) +
      glyph({ rows: S5x7, col0: 3, row0: 1, u: 2, colors: C.void }),
  },
  C: {
    name: 'scanline',
    blurb: 'as B, with CRT banding behind the mark only',
    svg: () =>
      `<rect width="16" height="16" fill="${C.void}"/>` +
      scan(C.coal, 1, [2, 6, 10, 14]) +
      glyph({
        rows: S5x7,
        col0: 3,
        row0: 1,
        u: 2,
        colors: (r) => (r === 3 ? C.gold : r < 2 ? C.amber : r > 4 ? C.burnt : C.ember),
      }),
  },
};

/* E is the shipped mark (see the header note for why the others were rejected). */
export const CHOSEN = 'F';

export function faviconSvg(key = CHOSEN) {
  const v = VARIANTS[key] || VARIANTS[CHOSEN];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"${''} shape-rendering="crispEdges">` +
    v.svg() +
    `</svg>`
  );
}
const withSize = (svg, px) => svg.replace('viewBox="0 0 16 16"', `viewBox="0 0 16 16" width="${px}" height="${px}"`);

const asDataUri = (svg) =>
  `data:image/svg+xml,${svg
    .replace(/"/g, "'")
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/\s+/g, ' ')}`;

/* ------------------------------------------------------------------- driver */
const args = process.argv.slice(2);
const PICK = args.find((a) => a.startsWith('--pick='))?.split('=')[1]?.toUpperCase() || CHOSEN;
const PNG_SIZES = (args.find((a) => a.startsWith('--sizes='))?.split('=')[1] || '16,32,48').split(',').map(Number);
const OUT = args.find((a) => a.startsWith('--out='))?.split('=')[1] || PUB;

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 820, height: 700 }, deviceScaleFactor: 2 });

const SIZES = [16, 24, 32, 48, 64, 128];
const BGS = [
  ['#201C17', 'dark tab'],
  ['#EDE7DA', 'light tab'],
];
const row = (title, bg) =>
  `<div style="display:flex;align-items:flex-end;gap:14px;padding:10px 16px;border-top:1px solid #2E281F">` +
  `<div style="width:150px;font-size:11px;color:#8E8375">${title}</div>` +
  SIZES.map(
    (px) =>
      `<div style="text-align:center">` +
      `<div style="background:${bg};padding:5px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center">` +
      `<img src="${asDataUri(faviconSvg(title[0]))}" width="${px}" height="${px}" alt=""></div>` +
      `<div style="font-size:10px;margin-top:4px;color:#8E8375">${px}px</div></div>`
  ).join('') +
  `</div>`;

await page.setContent(
  `<!doctype html><body style="margin:0;background:#141210;color:#A9A08F;font:12px ui-monospace,monospace">
   <div style="padding:14px 16px 6px;font-weight:700">favicon candidates — each cell is the real mark at that CSS size</div>
   ${Object.entries(VARIANTS)
     .map(([key, v]) => `<div style="padding:12px 16px 0;font-size:11px;color:#F2D024">${key} — ${v.name}: ${v.blurb}</div>${row(key, BGS[0][0])}${row(key, BGS[1][0])}`)
     .join('')}
   </body>`
);
await page.waitForTimeout(400);
mkdirSync(SHOTS, { recursive: true });
await page.screenshot({ path: resolve(SHOTS, 'favicon-sheet.png'), fullPage: true });
console.log('sheet -> shots/favicon-sheet.png');


/*
 * A tab-strip mock, because a favicon is never seen on its own: it sits at 16px next to a
 * title, on chrome the app designer does not control. This is the honest preview.
 */
async function tabMock(target, label, host = 'sakethram-portfolio-website.vercel.app') {
  const svgSrc = readFileSync(resolve(target, 'favicon.svg'), 'utf8');
  const png32 = `data:image/png;base64,${readFileSync(resolve(target, 'favicon-32.png')).toString('base64')}`;
  const strip = (chrome, activeTab, ink, dim) =>
    `<div style="background:${chrome};padding:8px 10px 0">
       <div style="display:flex;gap:6px;align-items:flex-end">
         ${[
           { t: `${label}`, icon: true, on: true },
           { t: 'Docs', icon: false, on: false },
           { t: 'Inbox (3)', icon: false, on: false },
         ]
           .map(
             (tab) =>
               `<div style="display:flex;align-items:center;gap:7px;padding:7px 12px;border-radius:8px 8px 0 0;background:${
                 tab.on ? activeTab : 'transparent'
               };color:${tab.on ? ink : dim};font:12px -apple-system,system-ui,sans-serif;max-width:230px">
                  ${tab.icon ? `<img src="${png32}" width="16" height="16" alt="" style="flex:none">` : ''}
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${tab.t}</span>
                  ${tab.icon ? '<span style="color:' + dim + ';margin-left:4px">✕</span>' : ''}
                </div>`
           )
           .join('')}
       </div>
       <div style="background:${activeTab};padding:8px 12px;display:flex;align-items:center;gap:8px">
         <img src="${png32}" width="16" height="16" alt="">
         <div style="flex:1;background:${chrome};color:${dim};font:11px system-ui;padding:4px 8px;border-radius:10px">${host} — an explorable CRT portfolio</div>
       </div>
     </div>`;
  const shot = await browser.newPage({ viewport: { width: 420, height: 250 }, deviceScaleFactor: 3 });
  await shot.setContent(
    `<!doctype html><body style="margin:0;background:#0A0908">
       <div style="font:10px ui-monospace,monospace;color:#8E8375;padding:6px 10px">${label}: tab strip + address bar, real 16px icons from ${target
         .split('/')
         .pop()}</div>
       ${strip('#1F1D1B', '#2A2724', '#EAE2D4', '#8E8375')}
       <div style="height:10px"></div>
       ${strip('#DEDCD8', '#FFFFFF', '#1A1815', '#6B655D')}
       <div style="padding:10px;background:#100E0A">
         <div style="font:10px ui-monospace,monospace;color:#8E8375;margin-bottom:6px">svg master, same art, scaled:</div>
         <img src="${asDataUri(svgSrc)}" width="128" height="128" alt="" style="background:#100E0A;border:1px solid #2E281F">
       </div>
     </body>`
  );
  await shot.waitForTimeout(300);
  await shot.screenshot({ path: resolve(SHOTS, 'favicon-in-tab.png'), fullPage: true });
  await shot.close();
  console.log('tab mock -> shots/favicon-in-tab.png');
}

if (process.argv.includes('--review')) {
  await browser.close();
  console.log(`review mode: sheet only, nothing written to public/. Chosen variant is ${CHOSEN}.`);
  process.exit(0);
}
if (!VARIANTS[PICK]) throw new Error(`unknown variant ${PICK}`);

const svg = faviconSvg(PICK);
mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'favicon.svg'), svg);
// kept OUT of public/, otherwise it would ship inside dist/ for no reason
writeFileSync(resolve(SHOTS, 'favicon.datauri.txt'), `${asDataUri(svg)}\n`);
console.log('wrote favicon.svg (variant', PICK, ')', svg.length, 'bytes');

async function renderPng(px, file) {
  const p = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
  await p.setContent(
    `<!doctype html><body style="margin:0;overflow:hidden;background:${C.void}">${withSize(faviconSvg(PICK), px)}</body>`,
    { waitUntil: 'load' }
  );
  await p.screenshot({ path: file, clip: { x: 0, y: 0, width: px, height: px }, omitBackground: false });
  await p.close();
}

const targets = [...new Set([...PNG_SIZES, 180, 192, 512])];
for (const px of targets) {
  const file = px === 180 ? 'apple-touch-icon.png' : px === 192 || px === 512 ? `icon-${px}.png` : `favicon-${px}.png`;
  await renderPng(px, resolve(OUT, file));
  console.log('wrote', file);
}

/* ---- favicon.ico: PNG-in-ICO so every frame stays pixel-exact ----
 * Resampling one base bitmap through Pillow/ImageMagick would blur the 2-unit blocks;
 * embedding the already-rendered PNGs needs no dependency and no interpolation.
 */
function buildIco(entries) {
  const u16 = (n) => Buffer.from([n & 0xff, (n >> 8) & 0xff]);
  const u32 = (n) =>
    Buffer.from([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff]);
  const head = 6 + entries.length * 16;
  let at = head;
  const dir = Buffer.concat([u16(0), u16(1), u16(entries.length)]);
  const heads = [];
  for (const { px, data } of entries) {
    heads.push(
      Buffer.concat([
        Buffer.from([px >= 256 ? 0 : px, px >= 256 ? 0 : px, 0, 0]),
        u16(1),
        u16(32),
        u32(data.length),
        u32(at),
      ])
    );
    at += data.length;
  }
  return Buffer.concat([dir, ...heads, ...entries.map((e) => e.data)]);
}
const icoEntries = PNG_SIZES.filter((px) => px <= 48)
  .sort((a, b) => a - b)
  .map((px) => ({ px, data: readFileSync(resolve(OUT, `favicon-${px}.png`)) }));
writeFileSync(resolve(OUT, 'favicon.ico'), buildIco(icoEntries));
console.log('wrote favicon.ico <-', icoEntries.map((e) => `${e.px}x${e.px}`).join(', '));

/* the tab mock always describes what just shipped, so it runs AFTER the writes */
await tabMock(OUT, 'Sakethram Sathish');

await browser.close();
