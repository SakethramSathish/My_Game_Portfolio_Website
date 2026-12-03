// throwaway: contrast + focus walk inside the open cabinet
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.goto(process.env.BASE, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => !document.body.classList.contains('is-booting'), null, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(1100);
for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
  await p.keyboard.press(k);
  await p.waitForTimeout(22);
}
await p.click('#boot-home button:has-text("INSERT COIN")');
await p.waitForTimeout(600);
const out = await p.evaluate(() => {
  const lum = (c) => {
    const [r, g, bl] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const bgOf = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const c = getComputedStyle(n).backgroundColor;
      const a = (c.match(/[\d.]+/g) || []);
      if (a.length >= 4 && Number(a[3]) > 0.6) return parse(c);
      n = n.parentElement;
    }
    return [10, 9, 8];
  };
  const panel = document.querySelector('[data-arcade]');
  const rows = [];
  for (const el of panel.querySelectorAll('*')) {
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
    if (!text || text.length > 70) continue;
    const fg = parse(getComputedStyle(el).color);
    const bg = bgOf(el);
    const l1 = lum(fg);
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    rows.push({ text: text.slice(0, 26), size: getComputedStyle(el).fontSize, ratio: Number(ratio.toFixed(2)) });
  }
  const low = rows.filter((r) => r.ratio < 4.5);
  // focus walk
  panel.querySelector('canvas')?.focus();
  const seen = [];
  for (let i = 0; i < 8; i += 1) {
    seen.push(document.activeElement?.tagName + ':' + (document.activeElement?.getAttribute('aria-label') || document.activeElement?.innerText?.slice(0, 14) || '').trim());
    const inPanel = panel.contains(document.activeElement);
    // shift-tab once to step backwards after the first pass
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    if (!inPanel) break;
  }
  return { low, measured: rows.length, min: Math.min(...rows.map((r) => r.ratio)), sample: rows.slice(0, 6) };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
