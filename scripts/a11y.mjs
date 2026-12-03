/**
 * DOM accessibility lint for the built portfolio. No external a11y deps —
 * every check is computed from the live document so it cannot drift from
 * what actually renders.
 *
 *   node scripts/a11y.mjs [origin]
 */
import { chromium } from 'playwright-core';

const ORIGIN = process.argv[2] || 'http://localhost:4173';
const exe = process.env.CHROME || 'chrome';

const inPageAudit = () => {
  const lum = (c) => {
    const s = c.map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2];
  };
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const parse = (s) => {
    const m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return null;
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
  };
  const blend = (fg, bg) => {
    const a = fg.a;
    return { rgb: fg.rgb.map((v, i) => v * a + bg.rgb[i] * (1 - a)), a: 1 };
  };

  // The last positioned sibling that precedes `n` in DOM order and covers it:
  // that is a highlight layer painted *behind* n (nav chips, buttons, tags).
  const coveringBehind = (n) => {
    const parent = n.parentElement;
    if (!parent) return null;
    const box = n.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    let pick = null;
    for (const sib of parent.children) {
      if (sib === n) break;
      const cs = getComputedStyle(sib);
      if (cs.position === 'static') continue;
      const c = parse(cs.backgroundColor);
      if (!c || c.a < 0.9) continue;
      const r = sib.getBoundingClientRect();
      if (r.width * r.height >= box.width * box.height * 0.6) pick = c;
    }
    return pick;
  };

  const backdropOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const own = parse(cs.backgroundColor);
      if (own && own.a > 0.9) return own;
      const behind = coveringBehind(n);
      if (behind) return behind;
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        if (own && own.a > 0.5) return own; // gradient over a solid base — use the base
        if (n === document.documentElement) return { rgb: [10, 9, 8], a: 1 };
        continue;
      }
      if (own && own.a > 0.02) {
        const under = n.parentElement ? backdropOf(n.parentElement) : { rgb: [10, 9, 8], a: 1 };
        return blend(own, under);
      }
    }
    return { rgb: [10, 9, 8], a: 1 };
  };

  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };

  const nameOf = (el) => {
    const al = el.getAttribute('aria-label');
    if (al && al.trim()) return al.trim();
    const lb = el.getAttribute('aria-labelledby');
    if (lb) {
      const t = lb
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim();
      if (t) return t;
    }
    const txt = (el.innerText || el.textContent || '').trim();
    if (txt) return txt;
    const t = el.getAttribute('title');
    if (t) return t;
    const av = el.getAttribute('aria-valuetext') || el.getAttribute('alt') || el.getAttribute('value');
    if (av) return String(av);
    const id = el.id;
    if (id) {
      const lab = document.querySelector(`label[for="${id}"]`);
      if (lab && lab.textContent.trim()) return lab.textContent.trim();
    }
    const wrap = el.closest('label');
    if (wrap && wrap.textContent.trim()) return wrap.textContent.trim();
    return '';
  };

  const out = {
    doc: {
      lang: document.documentElement.lang || null,
      title: document.title,
      oneH1: [...document.querySelectorAll('h1')].filter((h) => h.getClientRects().length > 0).length,
      h1Texts: [...document.querySelectorAll('h1')]
        .filter((h) => h.getClientRects().length > 0)
        .map((h) => (h.innerText || h.textContent || '').trim().slice(0, 30)),
    },
    landmarks: ['header', 'main', 'footer', 'nav', 'aside'].reduce((acc, t) => {
      acc[t] = document.querySelectorAll(t).length;
      return acc;
    }, {}),
    dupIds: [],
    brokenIdRefs: [],
    unnamedInteractive: [],
    blankNoRel: [],
    unlabelledInputs: [],
    headingOrder: [],
    contrast: [],
    focusRuleForButtons: false,
    smallTargets: 0,
    smallTargetList: [],
  };

  const seen = new Map();
  for (const el of document.querySelectorAll('[id]')) {
    const id = el.id;
    if (seen.has(id)) out.dupIds.push({ id, tags: [seen.get(id), el.tagName.toLowerCase()] });
    else seen.set(id, el.tagName.toLowerCase());
  }

  for (const el of document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls]')) {
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      const v = el.getAttribute(attr);
      if (!v) continue;
      for (const id of v.split(/\s+/).filter(Boolean)) {
        const target = document.getElementById(id);
        if (!target) out.brokenIdRefs.push({ attr, id, on: el.tagName.toLowerCase() });
        else if (attr !== 'aria-controls' && !(target.innerText || target.textContent || '').trim())
          out.brokenIdRefs.push({ attr, id, on: el.tagName.toLowerCase(), note: 'target is empty' });
      }
    }
  }

  const interactives = document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])');
  for (const el of interactives) {
    if (!visible(el)) continue;
    if (!nameOf(el)) {
      out.unnamedInteractive.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 60),
        html: el.outerHTML.slice(0, 90),
      });
    }
    if (el.tagName === 'A' && el.target === '_blank' && !/noopener|noreferrer/.test(el.rel || '')) {
      out.blankNoRel.push({ href: el.getAttribute('href') });
    }
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      const id = el.id;
      const lab = (id && document.querySelector(`label[for="${id}"]`)) || el.closest('label');
      const ar = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
      if (!lab && !ar) out.unlabelledInputs.push({ type: el.type || el.tagName.toLowerCase(), name: el.name || null });
    }
    const r = el.getBoundingClientRect();
    if (window.innerWidth < 500 && (r.height < 28 || r.width < 28)) {
      out.smallTargets += 1;
      if (r.height < 26)
        out.smallTargetList.push({
          tag: el.tagName.toLowerCase(),
          h: Math.round(r.height),
          w: Math.round(r.width),
          txt: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 20),
          sec: el.closest('section')?.id ?? el.closest('header') ? 'header' : '-',
        });
    }
  }

  let prev = 0;
  for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    if (!visible(h)) continue;
    const lvl = Number(h.tagName[1]);
    if (prev && lvl > prev + 1) out.headingOrder.push({ from: `h${prev}`, to: h.tagName.toLowerCase(), text: (h.innerText || '').slice(0, 40) });
    prev = lvl;
  }

  // ---- contrast over real text runs -------------------------------------
  const seenText = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!hasOwnText) continue;
    const txt = el.textContent.trim();
    if (!txt || txt.length < 2) continue;
    const cs = getComputedStyle(el);
    if (Number(cs.opacity) < 0.4) continue;
    const size = parseFloat(cs.fontSize);
    const weight = Number(cs.fontWeight) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const key = `${el.tagName}|${txt.slice(0, 24)}|${cs.color}`;
    if (seenText.has(key)) continue;
    seenText.add(key);
    const fgRaw = parse(cs.color);
    if (!fgRaw) continue;
    const bg = backdropOf(el);
    const fg = fgRaw.a >= 0.999 ? fgRaw.rgb : blend(fgRaw, bg).rgb;
    const r = ratio(fg, bg.rgb);
    const need = large ? 3 : 4.5;
    if (r < need - 0.05) {
      out.contrast.push({
        text: txt.slice(0, 34),
        size: +size.toFixed(1),
        weight,
        ratio: +r.toFixed(2),
        need,
        fg: cs.color,
        bg: `rgb(${bg.rgb.join(',')})`,
        cls: (el.className || '').toString().slice(0, 46),
      });
    }
  }
  out.contrast.sort((a, b) => a.ratio - b.ratio);

  // Self-test: if the walker cannot detect a deliberately unreadable pair,
  // the zero above means nothing. Probe node is measured, then removed.
  {
    const host = document.createElement('div');
    host.setAttribute('style', 'position:fixed;left:-9999px;top:0;background:#171410;padding:4px');
    host.innerHTML = '<span style="font:400 9px monospace;color:#2E281F">SELFTEST</span>';
    document.body.appendChild(host);
    const probe = host.firstElementChild;
    const cs = getComputedStyle(probe);
    const fgRaw = parse(cs.color);
    const bg = backdropOf(probe);
    const fg = fgRaw && fgRaw.a >= 0.999 ? fgRaw.rgb : fgRaw ? blend(fgRaw, bg).rgb : [0, 0, 0];
    out.selfTest = { ratio: +ratio(fg, bg.rgb).toFixed(2), detectsLowContrast: ratio(fg, bg.rgb) < 4.5 };
    host.remove();
  }
  return out;
};

const browser = await chromium.launch({
  executablePath: exe,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const report = {};
for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 40000 });
  await page.waitForTimeout(1800);
  for (const id of ['about', 'projects', 'skills', 'experience', 'contact']) {
    await page.evaluate((i) => document.getElementById(i)?.scrollIntoView({ behavior: 'instant' }), id);
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(400);
  report[name] = await page.evaluate(inPageAudit);
  report[name].cssFocusRules = await page.evaluate(() => {
    let focusVisible = 0;
    for (const sheet of document.styleSheets) {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const r of rules) {
        const t = r.cssText || '';
        if (t.includes(':focus-visible')) focusVisible += 1;
        if (r.cssRules) for (const rr of r.cssRules) if ((rr.cssText || '').includes(':focus-visible')) focusVisible += 1;
      }
    }
    return focusVisible;
  });
  await page.close();
}

const j = (v, n = 6) => JSON.stringify(Array.isArray(v) ? v.slice(0, n) : v);
for (const [name, d] of Object.entries(report)) {
  console.log(`\n===== ${name} =====`);
  console.log('doc            ', d.doc, '| landmarks', d.landmarks, '| :focus-visible rules', d.cssFocusRules);
  console.log('dupIds         ', d.dupIds.length, j(d.dupIds, 4));
  console.log('brokenIdRefs   ', d.brokenIdRefs.length, j(d.brokenIdRefs, 4));
  console.log('unnamedInteract', d.unnamedInteractive.length, j(d.unnamedInteractive, 6));
  console.log('targetBlankRel ', d.blankNoRel.length, j(d.blankNoRel, 3));
  console.log('unlabelledInput', d.unlabelledInputs.length, j(d.unlabelledInputs, 3));
  console.log('headingSkips   ', d.headingOrder.length, j(d.headingOrder, 4));
  console.log('smallTargets@mv', d.smallTargets, 'under26px:', d.smallTargetList.length);
  for (const t of d.smallTargetList.slice(0, 12)) console.log('   ', `${t.h}x${t.w}`, t.tag, JSON.stringify(t.txt), '@', t.sec);
  console.log('contrastFails  ', d.contrast.length, '| walker self-test', JSON.stringify(d.selfTest));
  for (const c of d.contrast.slice(0, 14)) console.log('   ', c.ratio, `(need ${c.need})`, c.size + 'px', JSON.stringify(c.text), c.fg, 'on', c.bg, '|', c.cls);
}
await browser.close();
