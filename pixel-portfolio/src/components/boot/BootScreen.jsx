import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import ScrambleText from '../ui/ScrambleText.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery.js';
import { pad2 } from '../../utils/helpers.js';
import { github } from '../../data/profile.js';
import { projects } from '../../data/projects.js';

const BOOT_LINES = [
  { at: 4, text: 'PX-OS v2.6.0  ·  kernel 8bit-ok', tone: 'dim' },
  { at: 12, text: 'POST ................................ OK', tone: 'ok' },
  { at: 20, text: 'detecting GPU ....................... present', tone: 'ok' },
  { at: 28, text: 'loading /dev/sakethram.sys', tone: 'dim' },
  { at: 37, text: `mount /projects ..................... ${projects.length} builds`, tone: 'ok' },
  { at: 46, text: 'mount /skills ....................... 6 modules', tone: 'ok' },
  { at: 50, text: `mount /github ....................... ${github.publicRepos} repos`, tone: 'ok' },
  { at: 55, text: 'mount /campaign_log ................. 2 internships', tone: 'ok' },
  { at: 63, text: 'calibrating CRT geometry ............ done', tone: 'dim' },
  { at: 73, text: 'uplink /contact ..................... ready', tone: 'ok' },
  { at: 82, text: 'decompressing session ............... 98%', tone: 'dim' },
  { at: 90, text: 'WELCOME, VISITOR.', tone: 'hot' },
];

const SEGMENTS = 26;

/* the collapse below and the hand-over are timed to this one number */
const POWER_OFF_MS = 420;
const LINES_MS = 5200;
const LINES_MS_REDUCED = 320;
const HANDOVER_REDUCED_MS = 60;

/**
 * The intro's whole span, published so `App`'s never-trap-anyone timer can be derived from
 * it. Hard-coding that guard one number at a time is how it ended up 20ms *shorter* than
 * the intro and clipped the power-off collapse; now lengthening the boot lengthens the net.
 */
export const BOOT_TOTAL_MS = LINES_MS + POWER_OFF_MS;
export const BOOT_TOTAL_REDUCED_MS = LINES_MS_REDUCED + HANDOVER_REDUCED_MS;

/**
 * The boot sequence. ~5.2s of loaded lines plus a 0.42s CRT power-off — long enough to
 * read as a machine booting, short enough that nobody reaches for the skip. The prompt
 * names `Esc`; Space, Enter and a click skip too, because a visitor who wants in is
 * never gated. A flash instead for prefers-reduced-motion. It runs on EVERY load: the app no longer
 * remembers that the intro has already been seen, so a refresh plays it again.
 */
export default function BootScreen({ onDone }) {
  const reduced = usePrefersReducedMotion();
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const { play } = useSound();
  const finished = useRef(false);
  const skipRef = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setPct(100);
    setLeaving(true);
    // self-reported duration, so the intro's real cost is measurable
    if (window.__bootT0) window.__bootMs = Math.round(performance.now() - window.__bootT0);
    // hand over exactly when the collapse ends, so the intro never cuts mid-beat
    window.setTimeout(onDone, reduced ? HANDOVER_REDUCED_MS : POWER_OFF_MS);
  };

  useEffect(() => {
    window.__bootT0 = performance.now();
    play('boot');
    const t = window.setTimeout(() => setPct(4), 40);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
   * Progress is driven by wall-clock time on a 60 ms interval, NOT by
   * requestAnimationFrame. A rAF-driven boot stretches out whenever the main
   * thread is busy (first paint, font decode, WebGL warm-up) and a "2.9s"
   * intro can quietly turn into 6s on a slow laptop. Timers keep it honest —
   * the length below is wall-clock, so the intro is as long as it claims to be.
   */
  useEffect(() => {
    /*
     * 5200ms of lines, then a 420ms power-off. Wall-clock, so the number is the
     * experience: on this software-rendered QA box the unmount still adds
     * ~0.8-1.3s of main-thread contention (the WebGL hero warms up in the same
     * window), which is why the painted span runs past the clock and why the QA
     * band is written as a range rather than a target.
     */
    const DURATION = reduced ? LINES_MS_REDUCED : LINES_MS;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const elapsed = performance.now() - t0;
      if (skipRef.current || elapsed >= DURATION) {
        window.clearInterval(id);
        finish();
        return;
      }
      const p = (elapsed / DURATION) * 100;
      // uneven crawl reads more like real IO than a linear ramp
      const eased = p >= 96 ? 99.9 : Math.min(99.9, p + Math.sin(p * 0.9) * 1.4);
      setPct(Math.max(0, eased));
    }, 60);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    const skip = () => {
      skipRef.current = true;
    };
    /*
     * A key pressed before this effect ran is not a key that was ignored: index.html has been
     * recording presses since the document parsed, and replaying the oldest one here closes the
     * cold-load window that used to swallow it. The progress interval reads skipRef within 60ms,
     * so the intro starts collapsing on the same tick it mounts.
     */
    if (window.__bootSkipAt != null) skipRef.current = true;
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, []);

  const shownLines = BOOT_LINES.filter((l) => pct >= l.at);
  const filled = Math.round((pct / 100) * SEGMENTS);

  return (
    <motion.div
      data-boot="screen" /* stable hook for QA: the intro's on-screen span is a spec item */
      className="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-void px-5 py-6 sm:px-10 sm:py-8"
      style={{ pointerEvents: leaving ? 'none' : undefined }}
      initial={{ opacity: 1 }}
      /*
       * The CRT power-off IS the transition: the sheet squeezes into a scanline,
       * blows out bright, then dies. One owner for these properties on purpose —
       * a CSS `animation` here and framer's `exit` both wrote `opacity`, which left
       * the overlay painted at 30% over the hero for a full second while the main
       * thread was busy with WebGL warm-up. Keyframe arrays keep the two-stage shape.
       */
      animate={
        leaving
          ? reduced
            ? { opacity: 0, transition: { duration: 0.06 } }
            : {
                opacity: [1, 1, 0],
                transform: ['scaleY(1) scaleX(1)', 'scaleY(0.02) scaleX(1.04)', 'scaleY(0.001) scaleX(0.2)'],
                filter: ['brightness(1)', 'brightness(2.6)', 'brightness(4)'],
                transition: { duration: POWER_OFF_MS / 1000, times: [0, 0.55, 1], ease: [0.2, 0.9, 0.1, 1] },
              }
          : { opacity: 1 }
      }
      exit={{ opacity: 0, transition: { duration: 0.01 } }}
      aria-live="polite"
      role="status"
    >
      {/* top meta */}
      <div className="flex items-start justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.18em] text-smoke">
        <span>PX-OS / BOOTSTRAP</span>
        <span className="hidden sm:inline">0x{(0xa1f0 + Math.floor(pct) * 16).toString(16).toUpperCase()}</span>
        <span>{pad2(Math.floor(pct))}%</span>
      </div>

      {/* centre logo */}
      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-6 text-center">
        <div
          className="grid w-full max-w-[560px] place-items-center"
          style={{ imageRendering: 'pixelated' }}
        >
          <PreLogo />
        </div>
        <ScrambleText
          text="SAKETHRAM"
          reduced={reduced}
          speed={26}
          lockEvery={2}
          className="font-pixel text-[clamp(1rem,4.4vw,2.05rem)] leading-none text-cream"
        />
        <div className="font-pixel text-[9px] uppercase tracking-[0.3em] text-ember">
          SYSTEM&nbsp;INITIALIZING
        </div>
        <p className="max-w-[46ch] font-mono text-[11px] leading-relaxed text-smoke">
          AI systems &amp; full-stack engineering — loading personal workstation.
        </p>
      </div>

      {/* diagnostics */}
      <div className="mx-auto w-full max-w-[720px]">
        <div className="min-h-[104px] space-y-[3px] font-mono text-[10.5px] leading-relaxed sm:text-[11.5px]">
          {shownLines.map((l) => (
            <div
              key={l.text}
              className={
                l.tone === 'ok'
                  ? 'text-phos'
                  : l.tone === 'warn'
                    ? 'text-gold'
                    : l.tone === 'hot'
                      ? 'text-ember'
                      : 'text-smoke'
              }
            >
              <span className="text-smoke">»</span> {l.text}
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-[14px] flex-1 gap-[3px]" role="presentation">
            {Array.from({ length: SEGMENTS }).map((_, i) => (
              <span
                key={i}
                className="h-full flex-1"
                style={{
                  background: i < filled ? (i > SEGMENTS - 5 ? '#FF7A1A' : '#F2D024') : '#221D17',
                  boxShadow: i < filled ? '0 0 10px -2px rgba(255,182,39,.8)' : 'none',
                }}
              />
            ))}
          </div>
          <span className="font-pixel text-[8px] text-smoke">PRESS ESC TO SKIP</span>
        </div>
      </div>

    </motion.div>
  );
}

/** Little CRT mark that draws itself in, made of the same pixel language as the site. */
function PreLogo() {
  const cells = [
    '..1111111111..',
    '.1..........1.',
    '1.22...33...1',
    '1.22...33...1',
    '1.........1.',
    '1..44.55..1.',
    '1.........1.',
    '.1........1.',
    '..111111111..',
    '.....11......',
    '....1111.....',
    '...111111....',
  ];
  const colors = { 1: '#2E281F', 2: '#FF7A1A', 3: '#7ACB4E', 4: '#F2D024', 5: '#E0362B' };
  return (
    <div className="grid gap-0" style={{ gridTemplateColumns: 'repeat(14, 7px)' }} aria-hidden="true">
      {cells.flatMap((row, y) =>
        row.split('').map((c, x) => (
          <motion.span
            key={`${x}-${y}`}
            className="block h-[7px] w-[7px]"
            initial={{ opacity: 0, transform: 'scale(0.2)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            transition={{ delay: (x + y) * 0.012, duration: 0.18 }}
            style={{ background: colors[c] ?? 'transparent' }}
          />
        ))
      )}
    </div>
  );
}
