import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox','--use-gl=angle', '--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
for (const [w,h] of [[834,1112],[320,700]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  for (const id of ['about','projects','skills','experience','contact']) {
    await p.evaluate((i) => document.getElementById(i)?.scrollIntoView(), id);
    await p.waitForTimeout(700);
    const r = await p.evaluate((vw) => {
      const sw = document.documentElement.scrollWidth;
      if (sw <= vw) return { id: null, sw, vw };
      const hits = [];
      for (const el of document.querySelectorAll('body *')) {
        const bb = el.getBoundingClientRect();
        if (!bb.width || bb.right <= vw + 0.4) continue;
        if (getComputedStyle(el).position === 'fixed') continue;
        let clip = false;
        for (let n = el; n; n = n.parentElement) { const o = getComputedStyle(n); if (n !== el && (o.overflowX === 'hidden' || o.overflow === 'hidden')) { clip = true; break; } if (getComputedStyle(n).position === 'fixed') break; }
        if (clip) continue;
        hits.push({ t: el.tagName.toLowerCase(), c: (el.className||'').toString().slice(0,54), rt: +bb.right.toFixed(1), parent: el.parentElement?.tagName.toLowerCase()+'.'+((el.parentElement?.className||'')+'').slice(0,40) });
      }
      return { sw, vw, hits: hits.slice(0, 5) };
    }, w);
    if (r.sw > w) console.log(w, JSON.stringify(r));
  }
  console.log(w, 'final scrollW', await p.evaluate(() => document.documentElement.scrollWidth));
  await p.close();
}
await b.close();
