/* why does the header report a 428px scrollWidth at 390 in one state and not another?
 * prints every header child's box so the culprit is named, not guessed.
 */
import { chromium } from 'playwright-core';

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.goto(BASE, { waitUntil: 'networkidle' });
await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 });

const dump = async (label) => {
  const o = await p.evaluate(() => {
    const h = document.querySelector('header');
    const kids = [...h.querySelectorAll('*')].map((n) => {
      const r = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      return {
        t: (n.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 18) || n.tagName,
        cls: String(n.className).slice(0, 34),
        disp: cs.display,
        x: Math.round(r.x),
        w: Math.round(r.width),
        right: Math.round(r.right),
      };
    });
    return {
      label_note: '',
      headerScroll: h.scrollWidth,
      headerClient: h.clientWidth,
      doc: `${document.documentElement.scrollWidth}/${document.documentElement.clientWidth}`,
      widest: kids.filter((k) => k.right > window.innerWidth + 1).slice(0, 8),
      menuOpen: !!document.querySelector('header [role="menu"], header .absolute.top-full, header [data-mobile-menu]'),
    };
  });
  console.log(`\n=== ${label}: header ${o.headerScroll}>${o.headerClient}  doc ${o.doc}  menuOpen=${o.menuOpen}`);
  for (const k of o.widest) console.log(`   over: "${k.t}" [${k.cls}] display=${k.disp} x=${k.x} w=${k.w} right=${k.right}`);
};

await dump('plain, at top');

await p.evaluate(() => document.getElementById('projects')?.scrollIntoView({ behavior: 'instant', block: 'start' }));
await p.waitForTimeout(500);
await dump('scrolled to #projects');

for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
  await p.keyboard.press(k);
  await p.waitForTimeout(25);
}
await p.waitForTimeout(600);
await dump('dev mode on, scrolled');

await p.setViewportSize({ width: 1440, height: 900 });
await p.waitForTimeout(400);
console.log(
  '\n=== desktop, dev mode on: header',
  JSON.stringify(
    await p.evaluate(() => {
      const h = document.querySelector('header');
      return {
        scroll: h.scrollWidth,
        client: h.clientWidth,
        chips: [...h.querySelectorAll('span')].map((s) => (s.innerText || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 10),
      };
    })
  )
);
await b.close();
