import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useTransform } from 'framer-motion';
import { runLength } from '../../utils/helpers.js';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery.js';

const S = 2; // px size of one "pixel"

/** Classic 8-bit pointer, generated as a pixel matrix (no images). */
function arrowRows() {
  const w = 22;
  const h = 20;
  const g = Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
  const set = (x, y, c) => {
    if (y >= 0 && y < h && x >= 0 && x < w) g[y][x] = c;
  };
  // solid head: for each row the fill widens by one
  for (let y = 0; y < 12; y += 1) {
    set(0, y, '2');
    for (let x = 1; x <= y + 1; x += 1) set(x, y, '1');
    set(y + 2, y, '2');
  }
  // stem, drifting right as it goes down
  for (let i = 0; i < 6; i += 1) {
    const y = 12 + i;
    set(4 + i, y, '2');
    for (let x = 5 + i; x <= 7 + i; x += 1) set(x, y, '1');
    set(8 + i, y, '2');
  }
  set(10, 12, '2');
  return g.map((r) => r.join(''));
}

const FILLS = {
  0: '#0A0908',
  1: 'var(--cx-fill)',
  2: 'var(--cx-edge)',
};

const STATE_COLORS = {
  default: { fill: '#EAE2D4', edge: '#0A0908' },
  link: { fill: '#FF7A1A', edge: '#0A0908' },
  button: { fill: '#F2D024', edge: '#0A0908' },
  read: { fill: '#7ACB4E', edge: '#0A0908' },
  locked: { fill: '#E0362B', edge: '#0A0908' },
  project: { fill: '#FFB627', edge: '#0A0908' },
};

function PixelShape() {
  const rects = useMemo(() => runLength(arrowRows()), []);
  const w = 22 * S;
  const h = 20 * S;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <g>
        {rects.map((r, i) => (
          <rect
            // shadow pass: same shape, +1px offset, dark
            key={`s${i}`}
            x={r.x * S + S}
            y={r.y * S + S}
            width={r.w * S}
            height={S}
            fill="#000"
            opacity={0.55}
          />
        ))}
        {rects.map((r, i) => (
          <rect
            key={i}
            x={r.x * S}
            y={r.y * S}
            width={r.w * S}
            height={S}
            fill={FILLS[r.c]}
          />
        ))}
      </g>
    </svg>
  );
}

function Reticle() {
  return (
    <div className="relative h-[46px] w-[46px]">
      {[
        'left-0 top-0 border-l-2 border-t-2',
        'right-0 top-0 border-r-2 border-t-2',
        'left-0 bottom-0 border-l-2 border-b-2',
        'right-0 bottom-0 border-r-2 border-b-2',
      ].map((cls) => (
        <span key={cls} className={`absolute h-[13px] w-[13px] border-amber ${cls}`} />
      ))}
      <span className="absolute left-1/2 top-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 bg-crimson" />
      <span className="absolute left-1/2 top-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 bg-crimson opacity-70 blur-[1px]" />
    </div>
  );
}

function LockMark() {
  return (
    <div className="relative h-[26px] w-[26px]">
      <span className="absolute left-1/2 top-1/2 h-[3px] w-[24px] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-crimson" />
      <span className="absolute left-1/2 top-1/2 h-[3px] w-[24px] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-crimson" />
    </div>
  );
}

function ReadMark() {
  return (
    <div className="relative flex h-[26px] w-[26px] items-center justify-center">
      <span className="h-[20px] w-[3px] bg-phos" />
      <span className="absolute left-[6px] h-[3px] w-[7px] bg-phos" />
      <span className="absolute right-[6px] h-[3px] w-[7px] bg-phos" />
    </div>
  );
}

const BURST = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return { x: Math.cos(a) * 26, y: Math.sin(a) * 26, d: i * 12 };
});

/**
 * The pointer. Not a dot-with-a-halo: a real pixel arrow that recolours per
 * context, grows a reticle over projects, and shatters into 8 pixels on click.
 *
 * It also owns the `html.has-cursor` class that hides the native cursor, and only
 * adds it once the pointer is verifiably tracked — see the notes on `tracking`.
 */
export default function PixelCursor({ state = 'default' }) {
  const reduced = usePrefersReducedMotion();
  /*
   * `tracking` means exactly one thing: the pointer is sending us events whose
   * coordinates actually change. The native cursor stays visible until then — hiding
   * it is a promise we can only keep once we have proved we can follow the mouse.
   * (Embedding the page in a frame that swallows pointer events used to leave the
   * visitor with no cursor at all: the fake one frozen wherever it last was.)
   */
  const [tracking, setTracking] = useState(false);
  const [inside, setInside] = useState(true);
  /* False while the tab is hidden or the window is unfocused — e.g. the moment Chrome
   * asks "open this link in the associated app?" over a mailto: CTA. */
  const [pageUp, setPageUp] = useState(true);
  const [burstKey, setBurstKey] = useState(0);
  const [down, setDown] = useState(false);
  const wrapRef = useRef(null);
  const armedRef = useRef(false);
  const lastPt = useRef({ x: null, y: null });
  const moves = useRef(0);
  const drift = useRef(0);
  /*
   * Latching: once the watchdog decides our position writes are not sticking, it has
   * to STAY decided. Arming again on the very next pointermove would hide the native
   * cursor right after giving it back, which is the exact failure we are guarding —
   * so a given-up session keeps the OS pointer for good.
   */
  const gaveUp = useRef(false);

  const label = useMemo(() => {
    if (state === 'project') return 'INSPECT';
    if (state === 'link') return 'FOLLOW';
    if (state === 'button') return 'PRESS';
    if (state === 'locked') return 'LOCKED';
    return '';
  }, [state]);

  /*
   * Position is written straight to the element from the event, not through a
   * spring or an animation frame. A smoothed follower looks nice but needs rAF to
   * advance, and any throttled/occluded frame (preview pane, background tab,
   * low-power mode) would strand it while the real pointer moved on. Tracking the
   * OS pointer exactly is the requirement; lag is a decoration.
   */
  const apply = (px, py) => {
    const el = wrapRef.current;
    if (el) el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
  };

  const arm = (on) => {
    if (armedRef.current === on) return;
    armedRef.current = on;
    setTracking(on);
    if (!on) drift.current = 0;
  };

  /*
   * Hiding the OS cursor is granted by two facts at once, never by one of them: the
   * sprite is proven to track (`tracking`), and the page is the visible, focused thing
   * on screen (`pageUp`). The second is what makes an OS dialog survivable: pressing
   * ESTABLISH UPLINK raises Chrome's "open this link in the associated app?" sheet,
   * which blurs the document and covers the sprite — with `cursor: none` still on the
   * page the visitor is left aiming an invisible pointer. Blur or hide and the native
   * cursor comes back at once; on return, focus restores ours.
   *
   * `inside` deliberately does NOT gate the hiding. pointerleave can fire while the
   * pointer is still over painted page area (an overlay, an iframe edge), and letting
   * that restore the OS arrow would put two cursors back on screen — the opposite of
   * what this component is for. It only parks our sprite.
   */
  const armedForReal = tracking && pageUp && !gaveUp.current;
  const spriteVisible = armedForReal && inside;
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('has-cursor', armedForReal);
    root.setAttribute('data-cursor-armed', armedForReal ? '1' : '0');
  }, [armedForReal]);

  useEffect(() => {
    const move = (e) => {
      if (e.pointerType === 'touch') return; // touch keeps the native behaviour
      if (gaveUp.current) return; // the fake cursor is parked and invisible; the real one stays
      const nx = e.clientX;
      const ny = e.clientY;
      const prev = lastPt.current;
      const changed =
        prev.x !== null && (Math.abs(nx - prev.x) > 0.5 || Math.abs(ny - prev.y) > 0.5);
      lastPt.current = { x: nx, y: ny };
      if (!armedRef.current) {
        // two distinct reported coordinates, so a single synthetic (0,0) enter
        // event can never be the reason the real cursor disappears
        if (!changed) return;
        arm(true);
      }
      apply(nx, ny);
      setInside(true);

      // Guard the only remaining failure mode: events arriving, but our writes not
      // sticking (a CSS/containment change, a transform override). Checked on every
      // 6th move so the rect read cannot cost a layout per pixel of pointer travel.
      moves.current += 1;
      if (moves.current % 6 === 0) {
        const el = wrapRef.current;
        if (el) {
          const r = el.getBoundingClientRect();
          if (Math.abs(r.left - nx) > 6 || Math.abs(r.top - ny) > 6) drift.current += 1;
          else drift.current = 0;
          if (drift.current >= 3) {
            gaveUp.current = true; // never re-hide the native cursor in this session
            arm(false); // hand the pointer back to the OS
          }
        }
      }
    };
    const down_ = (e) => {
      // a click is proof the pointer is over the page, wherever we thought it was
      if (e && e.target && e.pointerType !== 'touch') setInside(true);
      setDown(true);
      if (!reduced) setBurstKey((k) => k + 1);
    };
    const up_ = () => setDown(false);
    const leave = (e) => {
      /*
       * `pointerleave` on `document` also fires when the pointer steps out of a big
       * top-level region — out of the header into the page body, for instance — while
       * it is still squarely over content. Parking on that left the sprite invisible
       * with `cursor: none` still granted, which is precisely the "where is my pointer"
       * failure this component exists to avoid. A genuine window exit is the one with
       * nothing under the pointer any more: relatedTarget null (or the root).
       */
      if (e && e.relatedTarget && e.relatedTarget !== document.documentElement) return;
      setInside(false);
    };
    const enter = () => setInside(true);
    /* Any of these means someone else owns the screen for a moment. */
    const syncFocus = () =>
      setPageUp(document.visibilityState === 'visible' && document.hasFocus());
    syncFocus();
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('mousemove', move, { passive: true });
    window.addEventListener('pointerdown', down_, { passive: true });
    window.addEventListener('pointerup', up_, { passive: true });
    window.addEventListener('focus', syncFocus);
    window.addEventListener('blur', syncFocus);
    document.addEventListener('visibilitychange', syncFocus);
    document.addEventListener('pointerleave', leave);
    document.addEventListener('pointerenter', enter);
    document.addEventListener('visibilitychange', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('pointerdown', down_);
      window.removeEventListener('pointerup', up_);
      window.removeEventListener('focus', syncFocus);
      window.removeEventListener('blur', syncFocus);
      document.removeEventListener('visibilitychange', syncFocus);
      document.removeEventListener('pointerleave', leave);
      document.removeEventListener('pointerenter', enter);
      document.removeEventListener('visibilitychange', leave);
    };
  }, [reduced]);

  // never leave `cursor: none` behind if this component goes away
  useEffect(
    () => () => {
      const root = document.documentElement;
      root.classList.remove('has-cursor');
      root.removeAttribute('data-cursor-armed');
    },
    []
  );

  /*
   * Layer swap rules, deliberately written above the return rather than between the JSX
   * children: a block comment in children position is not a comment, it is a text node,
   * and this one would have been painted beside the pointer as a paragraph of grey prose.
   *   - no `mode="wait"`: the incoming layer mounts immediately instead of waiting for the
   *     outgoing one to finish fading, because a handoff that has to complete is a gap with
   *     no pointer in it;
   *   - every layer enters at `opacity: 1` and animates only `scale`, so visibility never
   *     depends on a frame arriving.
   */
  const scale = useTransform(() => (down ? 0.82 : 1));
  const colors = STATE_COLORS[state] ?? STATE_COLORS.default;
  const isArrow = state === 'default' || state === 'link' || state === 'button';

  return (
    <div
      ref={wrapRef}
      className="pxl-cursor pointer-events-none fixed left-0 top-0 z-[9999]"
      data-cursor-state={state}
      data-cursor-tracking={tracking ? '1' : '0'}
      style={{
        /*
         * Parked off-screen until the pointer proves it is being tracked. Visibility is
         * an on/off style write, deliberately NOT a transition: a fade from 0 to 1 is a
         * value that only reaches 1 if the browser keeps handing out frames, and a
         * stalled or occluded frame (OS dialog over the page, background tab, low-power
         * mode) would leave the pointer transparent while `cursor: none` was still
         * granted — an invisible cursor, the one outcome this component may not produce.
         */
        transform: 'translate3d(-200px, -200px, 0)',
        opacity: spriteVisible ? 1 : 0,
        '--cx-fill': colors.fill,
        '--cx-edge': colors.edge,
        willChange: 'transform',
      }}
      aria-hidden="true"
    >
      <motion.div style={{ scale: reduced ? 1 : scale }} className="relative">
        <AnimatePresence initial={false}>
          {isArrow ? (
            <motion.div
              key="arrow"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.08 }}
            >
              <PixelShape />
              {state !== 'default' ? (
                <span
                  className="absolute -left-[3px] -top-[3px] h-[26px] w-[26px]"
                  style={{
                    background: `radial-gradient(circle, ${colors.fill}44 0%, transparent 62%)`,
                  }}
                />
              ) : null}
            </motion.div>
          ) : null}
          {state === 'project' ? (
            <motion.div
              key="reticle"
              className="absolute -left-[14px] -top-[14px]"
              initial={{ opacity: 1, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.14, ease: [0.2, 0.9, 0.1, 1] }}
            >
              <Reticle />
            </motion.div>
          ) : null}
          {state === 'locked' ? (
            <motion.div
              key="lock"
              className="absolute -left-[6px] -top-[6px]"
              initial={{ opacity: 1, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
            >
              <LockMark />
            </motion.div>
          ) : null}
          {state === 'read' ? (
            <motion.div
              key="read"
              className="absolute -left-[6px] -top-[6px]"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <ReadMark />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {label ? (
          <span className="absolute left-[18px] top-[26px] whitespace-nowrap bg-ember px-[5px] py-[3px] font-pixel text-[7px] uppercase leading-none tracking-[0.12em] text-void">
            {label}
          </span>
        ) : null}

        {/* click feedback: 8 pixel shards, one-shot */}
        {!reduced && burstKey > 0 ? (
          <div key={burstKey} className="absolute left-[3px] top-[3px]">
            {BURST.map((b) => (
              <motion.span
                key={`${burstKey}-${b.x}`}
                className="absolute block h-[4px] w-[4px] bg-amber"
                initial={{ x: 0, y: 0, opacity: 0.95 }}
                animate={{ x: b.x, y: b.y, opacity: 0 }}
                transition={{ duration: 0.42, delay: b.d / 1000, ease: 'easeOut' }}
              />
            ))}
          </div>
        ) : null}
      </motion.div>
    </div>
  );
}
