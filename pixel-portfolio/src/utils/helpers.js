/**
 * Small helpers shared across the site.
 */

export const cn = (...parts) => parts.filter(Boolean).join(' ');

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const pad2 = (n) => String(n).padStart(2, '0');

/** deterministic PRNG so generated pixel-art never changes between renders */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rnd() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** run-length merge of a pixel matrix → far fewer SVG rects */
export function runLength(rows) {
  const out = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === '.') {
        x += 1;
        continue;
      }
      let len = 1;
      while (x + len < row.length && row[x + len] === c) len += 1;
      out.push({ x, y, w: len, c });
      x += len;
    }
  });
  return out;
}

export const scrollToId = (id) => {
  const el = document.getElementById(id);
  if (!el) return;
  const body = document.body;
  /*
   * A menu/modal may still hold the scroll lock this frame (React removes it
   * in an effect, after this call). Drop it here so navigation never no-ops
   * when a link both closes an overlay and scrolls.
   */
  const wasLocked = body.classList.contains('is-locked');
  if (wasLocked) {
    body.classList.remove('is-locked');
    body.style.overflow = '';
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  if (!reduce) watchTheScroll(el);
  // keep the URL honest without triggering a second jump
  if (window.history?.replaceState) window.history.replaceState(null, '', `#${id}`);
};

/*
 * Smooth scrolling is driven by animation frames. When frames are starved — a
 * backgrounded tab, a busy compositor, a low-end phone, another scroll animation
 * stealing the queue — the request is quietly dropped: the hash changes and the
 * visitor never moves. That is the worst possible outcome for a "skip to content"
 * affordance, so the navigation confirms it happened and otherwise jumps instantly.
 * Timers (not rAF) are used for the same reason: they still fire when frames do not.
 */
let watchdogSeq = 0;
function watchTheScroll(el) {
  const my = (watchdogSeq += 1);
  // the bar's height is the scroll-margin the CSS promises, so "arrived" is measurable
  const arrived = () => Math.abs(el.getBoundingClientRect().top - 62) <= 12;
  let lastY = window.scrollY;
  let parkedFor = 0;
  let ticks = 0;
  const step = () => {
    if (my !== watchdogSeq) return; // a newer navigation superseded this one
    ticks += 1;
    if (arrived()) return;
    const y = window.scrollY;
    // judge motion between ticks, not distance from a starting point: layout jitter of
    // a few pixels is normal here, and "did we move at all?" would read that as success
    parkedFor = Math.abs(y - lastY) > 1 ? 0 : parkedFor + 1;
    lastY = y;
    if (parkedFor >= 8 || ticks >= 60) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }
    setTimeout(step, 50);
  };
  setTimeout(step, 50);
}

export const nowIST = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

/**
 * Spelled-out counts for prose that names how many projects are profiled, so a
 * heading cannot drift out of sync with the data file. Beyond twelve it falls
 * back to the numeral rather than inventing words.
 */
const COUNT_WORDS = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five',
  'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
];
export const countWord = (n) => COUNT_WORDS[n] ?? String(n);
