import { memo, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useSound } from '../../context/SoundContext.jsx';

/*
 * The Konami payoff, one shot per activation.
 *
 * Dev mode on its own is a tool — outlines and an id tag, useful to the owner and, well,
 * not fun to anyone else. So the unlock also plays like a machine being switched into
 * arcade mode: a cartridge-test band sweep, a coin dropping, thirty-odd pixels thrown
 * out of the centre of the screen, and a `READY` beat. Then it is gone. Nothing here
 * loops, nothing here repeats while you scroll, and nothing here takes a click: the
 * whole layer is `pointer-events-none` and `aria-hidden`, and it unmounts itself, so the
 * site keeps behaving like a portfolio one second later.
 *
 * Re-entering the code is a smaller moment — a status pill saying which way the layout
 * inspector went — because a reward that fires twice at full volume is a flasher.
 */

const SPRITE_COLORS = ['#FF7A1A', '#FFB627', '#F2D024', '#E0362B', '#F7F1E4', '#7ACB4E'];
const SPRITES = 30;
const LIFE_MS = 1900;
const PILL_MS = 1500;

/** deterministic per-activation layout: one burst, but never the same one */
function makeBurst(seed) {
  let s = seed || 1;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  return Array.from({ length: SPRITES }, (_, i) => {
    const angle = -Math.PI + rnd() * Math.PI * 2;
    const dist = 120 + rnd() * 460;
    const size = [3, 4, 5, 6, 8][Math.floor(rnd() * 5)];
    return {
      id: i,
      x: Math.round(Math.cos(angle) * dist),
      // the arc: up and out first, then gravity takes them
      peak: Math.round(-140 - rnd() * 260),
      fall: Math.round(180 + rnd() * 420),
      size,
      pair: rnd() > 0.62, // a two-cell sprite reads as an invader, not as dust
      color: SPRITE_COLORS[Math.floor(rnd() * SPRITE_COLORS.length)],
      spin: (rnd() > 0.5 ? 90 : -90) * (1 + Math.floor(rnd() * 2)),
      delay: 0.1 + rnd() * 0.16,
    };
  });
}

function DevModeFx() {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState(null); // 'burst' | 'pill' | null
  const [note, setNote] = useState('');
  const [seed, setSeed] = useState(1);
  const { play } = useSound();

  useEffect(() => {
    const onUnlock = (e) => {
      const first = e.detail?.first !== false;
      setSeed((s) => s + 1);
      setNote(e.detail?.inspect === false ? 'LAYOUT INSPECTOR OFF' : 'LAYOUT INSPECTOR ON');
      setPhase(first && !reduce ? 'burst' : 'pill');
      play('coin');
    };
    window.addEventListener('pxl:konami', onUnlock);
    return () => window.removeEventListener('pxl:konami', onUnlock);
  }, [play, reduce]);

  /*
   * The dismissal timer belongs to the phase, not to the listener effect: an earlier
   * version started it inside the event handler and cleared it from that effect's
   * cleanup, so any change to `play` (the sound context updates as it warms up)
   * cancelled the countdown and left the burst painted forever.
   */
  useEffect(() => {
    if (!phase) return undefined;
    const hold = phase === 'burst' ? LIFE_MS : PILL_MS;
    const id = window.setTimeout(() => setPhase(null), hold);
    return () => window.clearTimeout(id);
  }, [phase, seed]);

  const burst = useMemo(() => makeBurst(seed), [seed]);

  return (
    <div
      data-dev-fx /* the QA hook: proves the layer painted, then proved it left */
      className="pointer-events-none fixed inset-0 z-[130] overflow-hidden"
      aria-hidden="true"
    >
      <AnimatePresence>
        {phase === 'burst' ? (
          <motion.div
            key={`burst-${seed}`}
            data-dev-burst /* the QA hook: this, not the empty layer, is what has to leave */
            className="absolute inset-0"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.22 } }}
          >
            {/*
             * The test pattern: three bands wipe across once, in the site's own order.
             * The motion lives in CSS (`pxl*` keyframes in index.css) rather than in
             * framer's `animate` prop on purpose: the *base* style of each piece is its
             * visible state, so a machine that cannot hand out frames still gets a flash,
             * while a machine that can gets the sweep and ends with nothing left behind.
             * With JS-driven keyframes from opacity 0, a starved main thread painted an
             * empty rectangle for the whole 1.9s — mounted, asserted present, and unseen.
             */}
            {['#F2D024', '#FF7A1A', '#E0362B'].map((c, i) => (
              <div
                key={c}
                className="pxl-burst-band absolute left-0 h-[8vh] w-full origin-left"
                style={{ top: `${28 + i * 18}vh`, background: c, animationDelay: `${i * 55}ms` }}
              />
            ))}
            {/* one scanline travelling down the sheet, the CRT clearing its throat */}
            <div className="pxl-burst-scan absolute left-0 h-[3px] w-full" />
            {burst.map((s) => (
              <span
                key={s.id}
                className="pxl-burst-sprite absolute left-1/2 top-1/2 block"
                style={{
                  width: s.size,
                  height: s.size,
                  background: s.color,
                  '--tx': `${s.x * 0.8}px`,
                  '--ty': `${s.fall}px`,
                  '--peak': `${s.peak}px`,
                  '--rot': `${s.spin * 2}deg`,
                  animationDelay: `${Math.round(s.delay * 1000)}ms`,
                }}
              >
                {s.pair ? (
                  <span className="absolute left-[-3px] top-0 block h-full w-[3px]" style={{ background: s.color }} />
                ) : null}
              </span>
            ))}
            <div className="absolute inset-x-0 top-[15vh] flex justify-center">
              <span className="pxl-burst-ready px-5 py-3 font-pixel text-[clamp(14px,3vw,26px)] uppercase tracking-[0.3em] text-gold">
                ready
              </span>
            </div>
          </motion.div>
        ) : null}

        {phase === 'pill' ? (
          <motion.div
            key={`pill-${seed}`}
            data-dev-pill
            className="absolute inset-x-0 bottom-[13vh] flex justify-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}
          >
            <span className="bg-void/90 px-3 py-2 font-pixel text-[8px] uppercase tracking-[0.18em] text-amber shadow-[0_0_0_2px_#C24A12]">
              {note}
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default memo(DevModeFx);
