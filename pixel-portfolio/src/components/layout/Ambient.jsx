import { memo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const MOTES = [
  { x: '6%', y: '18%', s: 3, d: 0, dur: 17, c: '#FF7A1A' },
  { x: '18%', y: '62%', s: 2, d: 3, dur: 21, c: '#F2D024' },
  { x: '31%', y: '34%', s: 4, d: 6, dur: 25, c: '#42502A' },
  { x: '44%', y: '78%', s: 2, d: 1.5, dur: 19, c: '#7ACB4E' },
  { x: '57%', y: '12%', s: 3, d: 4.5, dur: 23, c: '#C24A12' },
  { x: '68%', y: '52%', s: 5, d: 2, dur: 28, c: '#2E281F' },
  { x: '79%', y: '28%', s: 2, d: 7, dur: 20, c: '#FFB627' },
  { x: '88%', y: '68%', s: 3, d: 5, dur: 24, c: '#EAE2D4' },
  { x: '12%', y: '88%', s: 4, d: 8, dur: 26, c: '#42502A' },
  { x: '50%', y: '44%', s: 2, d: 9.5, dur: 22, c: '#E0362B' },
];

/**
 * Fixed ambient layer: warm field, faint grid, drifting pixels and a slow CRT
 * sweep. Pure CSS transforms so it costs no JS frame budget, and it collapses
 * to a static gradient when reduced motion is requested.
 */
const Ambient = memo(function Ambient() {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void" aria-hidden="true">
      {/* warm light pools */}
      <div
        className="absolute -left-[18%] top-[-12%] h-[70vh] w-[70vw] opacity-[0.5]"
        style={{ background: 'radial-gradient(circle at 40% 40%, rgba(255,122,26,0.16), transparent 62%)' }}
      />
      <div
        className="absolute right-[-14%] top-[36%] h-[60vh] w-[60vw] opacity-[0.45]"
        style={{ background: 'radial-gradient(circle at 60% 40%, rgba(194,74,18,0.13), transparent 62%)' }}
      />
      <div
        className="absolute bottom-[-18%] left-[24%] h-[52vh] w-[62vw] opacity-[0.4]"
        style={{ background: 'radial-gradient(circle at 50% 60%, rgba(66,80,42,0.3), transparent 60%)' }}
      />

      {/* pixel grid */}
      <div className="grid-bg absolute inset-0 opacity-[0.55]" />
      <div className="dots-bg absolute inset-0 opacity-[0.25]" />

      {/* drifting motes */}
      {!reduce
        ? MOTES.map((m, i) => (
            <motion.span
              key={i}
              className="absolute block"
              style={{ left: m.x, top: m.y, width: m.s, height: m.s, background: m.c }}
              animate={{ y: [0, -70, 0], opacity: [0, 0.85, 0] }}
              transition={{ duration: m.dur, delay: m.d, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))
        : null}

      {/* slow scan sweep */}
      {!reduce ? (
        <motion.div
          className="absolute inset-x-0 h-[38vh]"
          style={{
            background:
              'linear-gradient(180deg, transparent, rgba(255,182,39,0.045) 45%, rgba(255,122,26,0.06) 55%, transparent)',
          }}
          animate={{ y: ['-40vh', '110vh'] }}
          transition={{ duration: 13, repeat: Infinity, ease: 'linear', repeatDelay: 9 }}
        />
      ) : null}

      {/* vignette */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(130% 100% at 50% 45%, transparent 52%, rgba(0,0,0,0.72) 100%)' }}
      />
      {/* global faint scanlines */}
      <div
        className="absolute inset-0 opacity-[0.055]"
        style={{
          backgroundImage: 'repeating-linear-gradient(180deg, #000 0 1px, transparent 1px 4px)',
        }}
      />
    </div>
  );
});

export default Ambient;
