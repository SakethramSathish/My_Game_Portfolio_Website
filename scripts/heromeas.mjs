import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox','--use-gl=angle', '--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
for (const [w,h,name] of [[1440,900,'desk'],[1280,800,'lap'],[834,1112,'tab'],[390,844,'mob']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  await p.waitForTimeout(2500);
  const m = await p.evaluate(() => {
    const r = (s) => { const el = document.querySelector(s); if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    const hero = r('#boot-home'); const cv = r('#hero-canvas'); const term = r('#hero-terminal') || r('#boot-home form');
    return { vh: innerHeight, hero, canvas: cv, canvasEl: r('#hero-canvas canvas'), term, termBottom: term ? Math.round(term.y + term.h) : null, strip: r('#boot-home .absolute.inset-x-0.bottom-0') };
  });
  console.log(name, w+'x'+h, JSON.stringify(m));
  await p.screenshot({ path: `shots/prod/${name}-hero.png` });
  await p.close();
}
await b.close();
