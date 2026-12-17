import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn, nowIST, scrollToId } from '../../utils/helpers.js';
import { useCursor } from '../../context/CursorContext.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { profile } from '../../data/profile.js';

export const SECTIONS = [
  { id: 'boot-home', code: '01', label: 'HOME', sub: 'index.html' },
  { id: 'about', code: '02', label: 'PROFILE', sub: 'player.sys' },
  { id: 'projects', code: '03', label: 'PROJECTS', sub: 'inventory.dat' },
  { id: 'skills', code: '04', label: 'SKILLS', sub: 'modules.cfg' },
  { id: 'experience', code: '05', label: 'LOG', sub: 'campaign.log' },
  { id: 'contact', code: '06', label: 'CONNECT', sub: 'uplink.term' },
];

/* ----------------------------------------------------------------- sound ui */

export function SoundToggle({ className }) {
  const { enabled, toggle, play, volume, setVolume } = useSound();
  const setCursor = useCursor();
  const pct = Math.round(volume * 100);
  /*
   * One tick per gesture, not one per input event: a range fires `input` for every pixel of a drag,
   * and a 660Hz square on each would be a rattle, not feedback. Keyboard gets it on keyup so repeating
   * an arrow key still clicks once per press the user made.
   */
  const tick = () => {
    if (enabled) play('hover');
  };

  return (
    <span className={cn('group relative inline-flex', className)} data-volume-wrap="">
      <button
        type="button"
        onClick={() => {
          toggle();
        }}
        onMouseEnter={() => setCursor('button')}
        onMouseLeave={() => setCursor('default')}
        aria-pressed={enabled}
        aria-label={`Interface sound ${enabled ? 'on' : 'off'} — volume ${pct} percent`}
        data-sound-toggle=""
        className={cn(
          // colour must not cross-fade on the ON state: `void` text over a half-painted
          // ember chip is briefly unreadable, so only the OFF state transitions (hover).
          'flex items-center gap-1.5 px-1.5 py-[7px] font-pixel text-[8px] uppercase tracking-[0.12em] sm:gap-2 sm:px-2',
          enabled ? 'bg-ember text-void' : 'bg-panel2 text-smoke transition-colors hover:text-amber'
        )}
        title="Synthesized UI blips — never auto-plays. Hover for the level."
      >
        <span className="flex h-[10px] items-end gap-[2px]" aria-hidden="true">
          {[3, 6, 10].map((h, i) => (
            <motion.span
              key={h}
              className="block w-[2px] bg-current"
              style={{ height: enabled ? undefined : h }}
              animate={enabled ? { height: [h * 0.5, h, h * 0.4, h] } : { height: h * 0.5 }}
              transition={enabled ? { duration: 0.9, repeat: Infinity, delay: i * 0.12 } : { duration: 0.2 }}
            />
          ))}
        </span>
        SND·{enabled ? 'ON' : 'OFF'}
      </button>

      {/*
       * The fader. Revealed on hover AND on focus-within, because a disclosure that only answers the
       * pointer is a control a keyboard visitor cannot reach — and once focused, the chip keeps the
       * panel open on its own, so Tab lands on the slider instead of walking past an invisible field.
       * The panel is `invisible` rather than `hidden` when closed so it takes no space and holds no
       * tab stop; there is no gap to cross, because the 6px of breathing room belongs to the panel,
       * so moving the pointer down never leaves the wrapper and snaps it shut.
       */}
      <span
        className="pointer-events-none absolute right-0 top-full z-40 block w-[156px] pt-1.5 opacity-0 invisible transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 motion-reduce:transition-none"
        data-volume-panel=""
      >
        <span
          role="group"
          aria-label="Interface sound volume"
          className="pointer-events-auto block border border-line bg-panel2 p-2 shadow-[0_8px_22px_rgba(0,0,0,0.55)]"
        >
          <span className="mb-2 flex items-baseline justify-between font-pixel text-[7px] uppercase tracking-[0.14em]">
            <span className="text-smoke">Volume</span>
            <span className={enabled ? 'text-amber' : 'text-smoke'} data-volume-readout="">
              {pct}%
            </span>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={pct}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            onPointerUp={tick}
            onKeyUp={tick}
            aria-label="Interface sound volume"
            aria-valuetext={`${pct} percent`}
            data-volume="range"
            data-muted={enabled ? undefined : "true"}
            style={{ '--vol': pct + '%' }}
            className="pxl-fader block w-full"
          />
          <span className="mt-1 flex justify-between font-mono text-[8px] text-smoke/80" aria-hidden="true">
            <span>0</span>
            <span>mute — full</span>
            <span>100</span>
          </span>
          <span className="mt-2 block border-t border-line pt-1.5 font-mono text-[8.5px] leading-snug text-smoke">
            {enabled ? 'Applies to cues + music.' : 'Saved until sound is on.'}
          </span>
        </span>
      </span>
    </span>
  );
}

/* -------------------------------------------------------------------- logo */

function LogoMark() {
  const rows = ['.#########..', '#...........#', '#..######...#', '#..#....#...#', '#..######..##', '#.......#.##.', '##########...'];
  return (
    <svg viewBox="0 0 12 7" className="h-[14px] w-[24px]" aria-hidden="true" shapeRendering="crispEdges">
      {rows.flatMap((r, y) =>
        r.split('').map((c, x) =>
          c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === '#' ? '#FF7A1A' : '#0A0908'} />
        )
      )}
    </svg>
  );
}

/* ----------------------------------------------------------------- hud nav */

export default function HudNav({ active, devMode, inspect }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [clock, setClock] = useState(() => nowIST());
  /*
   * Dev mode's arcade readout: the score is how far through the page you are, so it
   * moves as you browse rather than as a loop. Nothing is attached at all until the
   * code has been typed, which keeps the ordinary visitor's scroll path free of a
   * listener, and the high score is per-visit on purpose — there is no storage here.
   */
  const [arcade, setArcade] = useState({ score: 0, hi: 0 });
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (!devMode) return undefined;
    /*
     * The star winks for a few seconds after the unlock so the eye is drawn to the new
     * readout, then holds. Gating it on the score instead (a top-of-page test) left it
     * blinking for as long as a visitor sat reading the hero, which is an animation with
     * no purpose and no end — exactly what the brief rules out.
     */
    setBlink(true);
    const wink = window.setTimeout(() => setBlink(false), 4500);
    let raf = 0;
    const read = () => {
      raf = 0;
      const doc = document.documentElement;
      const span = doc.scrollHeight - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, window.scrollY / span)) : 0;
      const score = 100 + Math.round(p * 9900);
      setArcade((a) => ({ score, hi: Math.max(a.hi, score) }));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
      window.clearTimeout(wink);
    };
  }, [devMode]);
  const reduce = useReducedMotion();
  const setCursor = useCursor();
  const { play } = useSound();

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const onScroll = () => {
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const id = window.setInterval(() => setClock(nowIST()), 1000);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('is-locked', open);
    return () => document.body.classList.remove('is-locked');
  }, [open]);

  const go = useCallback(
    (id) => {
      play('click');
      setOpen(false);
      scrollToId(id);
    },
    [play]
  );

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-[80] transition-[background-color,box-shadow,border-color] duration-300',
          scrolled ? 'border-b border-line bg-void/88 backdrop-blur-[6px]' : 'border-b border-transparent'
        )}
      >
        <div className="mx-auto flex h-[58px] w-full max-w-[1400px] items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => go('boot-home')}
            onMouseEnter={() => setCursor('button')}
            onMouseLeave={() => setCursor('default')}
            className="group flex items-center gap-1.5 sm:gap-2.5 sm:pr-1"
            aria-label="Sakethram Sathish — go to top"
          >
            <span className="grid h-[30px] w-[34px] place-items-center bg-panel2 pxb-1 transition-colors group-hover:bg-ember/20 sm:w-[38px]">
              <LogoMark />
            </span>
            <span className="flex flex-col items-start leading-none">
              <span className="font-pixel text-[8px] tracking-[0.08em] text-cream sm:text-[9px] sm:tracking-[0.1em]">
                {devMode ? 'SAKETHRAM.DEV' : profile.firstName.toUpperCase()}
                <span className="hidden sm:inline">.{devMode ? '' : 'SYS'}</span>
              </span>
              <span className="mt-1 hidden font-mono text-[9px] uppercase tracking-[0.18em] text-smoke sm:block">
                {devMode ? 'DEV MODE · UNLOCKED' : 'AI SYSTEMS · FULL-STACK'}
              </span>
            </span>
          </button>

          {/* desktop HUD tabs */}
          <nav aria-label="Section navigation" className="ml-auto hidden lg:block">
            <ul className="flex items-center gap-[2px]">
              {SECTIONS.map((s) => {
                const isActive = active === s.id;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => go(s.id)}
                      onMouseEnter={() => {
                        setCursor('link');
                        play('hover');
                      }}
                      onMouseLeave={() => setCursor('default')}
                      aria-current={isActive ? 'true' : undefined}
                      className={cn(
                        // no colour transition here on purpose: the fill and the label
                        // must swap in the SAME frame, otherwise for ~150ms the label is
                        // mid-fade over a half-painted ember chip (measured 1.0:1).
                        'relative flex items-baseline gap-1.5 px-3 py-2 font-pixel text-[8.5px] uppercase tracking-[0.12em]',
                        // The fill lives on the item itself: a shared-layout rect
                        // (layoutId) slides across *other* items and briefly left
                        // their ash label sitting on ember — 1.01:1, unreadable.
                        isActive
                          ? 'bg-ember text-void'
                          : 'text-ash hover:bg-ember/15 hover:text-cream'
                      )}
                      style={
                        isActive
                          ? {
                              boxShadow:
                                '0 -1px 0 0 #FFD8AE, 0 1px 0 0 #C24A12, -1px 0 0 0 #FFD8AE, 1px 0 0 0 #C24A12',
                            }
                          : undefined
                      }
                    >
                      <span className="relative">
                        <span className={cn('mr-1', isActive ? 'text-void/80' : 'text-smoke')}>{s.code}</span>
                        {s.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-2 lg:ml-3">
            {/*
              * One slot, two occupants. The arcade readout replaces the status chip rather
              * than joining it: a second chip here pushed the fixed bar to 1494px inside a
              * 1440px viewport, and the header is the one element that must never be wider
              * than the page. A block comment written among JSX children is not a comment
              * at all — it is a text node, and it renders, which is how the prose above was
              * caught sitting in the bar at 428px on a 390px screen.
              */}
            {devMode ? (
              <span
                className="hidden items-center gap-2 bg-panel px-2 py-[7px] font-pixel text-[8px] uppercase tracking-[0.12em] text-amber xl:flex"
                title={
                  inspect
                    ? 'score = how far through the site you are; layout inspector is on'
                    : 'score = how far through the site you are; layout inspector is off'
                }
              >
                <span className={cn('text-gold', blink && 'animate-blink')} aria-hidden="true">
                  ★
                </span>
                <span className="text-cream">SCORE {String(arcade.score).padStart(5, '0')}</span>
                <span className="text-line">|</span>
                <span className="text-smoke">HI {String(arcade.hi).padStart(5, '0')}</span>
              </span>
            ) : (
              <span className="hidden items-center gap-2 bg-panel px-2 py-[7px] font-mono text-[9.5px] uppercase tracking-[0.14em] text-smoke xl:flex">
                <span className="h-[6px] w-[6px] bg-phos animate-blink" aria-hidden="true" />
                SYS·ONLINE
                <span className="text-line">|</span>
                <span className="tabular-nums text-ash">{clock}</span> IST
              </span>
            )}
            <SoundToggle />
            <button
              type="button"
              onClick={() => go('contact')}
              onMouseEnter={() => setCursor('button')}
              onMouseLeave={() => setCursor('default')}
              className="hidden bg-amber px-3 py-[9px] font-pixel text-[8.5px] uppercase tracking-[0.12em] text-void transition-transform hover:-translate-y-[2px] md:block"
              style={{ boxShadow: '0 -1px 0 0 #FFE6A3, 0 1px 0 0 #C24A12, -1px 0 0 0 #FFE6A3, 1px 0 0 0 #C24A12' }}
            >
              CONTACT →
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen((v) => !v);
                play('click');
              }}
              onMouseEnter={() => setCursor('button')}
              onMouseLeave={() => setCursor('default')}
              aria-expanded={open}
              aria-controls={open ? 'mobile-menu' : undefined}
              aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
              className="grid h-[32px] w-[36px] place-items-center bg-panel2 pxb-1 lg:hidden"
            >
              <span className="flex h-[12px] w-[16px] flex-col justify-between" aria-hidden="true">
                <motion.span
                  className="block h-[3px] w-full bg-cream"
                  animate={open ? { rotate: 45, y: 4.5 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.22 }}
                />
                <motion.span
                  className="block h-[3px] w-full bg-cream"
                  animate={open ? { opacity: 0 } : { opacity: 1 }}
                  transition={{ duration: 0.15 }}
                />
                <motion.span
                  className="block h-[3px] w-full bg-cream"
                  animate={open ? { rotate: -45, y: -4.5 } : { rotate: 0, y: 0 }}
                  transition={{ duration: 0.22 }}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* mobile menu */}
      <AnimatePresence>
        {open ? (
          <motion.nav
            id="mobile-menu"
            key="mobile-menu"
            className="fixed inset-0 z-[79] flex flex-col bg-void/97 backdrop-blur-[2px] lg:hidden"
            initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.36, ease: [0.2, 0.9, 0.1, 1] }}
            aria-label="Mobile navigation"
          >
            <div className="mt-[58px] flex items-center justify-between border-b border-line px-4 py-3">
              <span className="label">SYSTEM MENU</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="font-pixel text-[9px] text-flare"
                aria-label="Close menu"
              >
                ESC ✕
              </button>
            </div>
            <ul className="flex-1 divide-y divide-line/70 overflow-y-auto">
              {SECTIONS.map((s, i) => (
                <motion.li
                  key={s.id}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.05, duration: 0.3 }}
                >
                  <button
                    type="button"
                    onClick={() => go(s.id)}
                    className={cn(
                      'flex w-full items-center gap-4 px-5 py-[18px] text-left transition-colors',
                      active === s.id ? 'bg-ember/10 text-ember' : 'text-cream active:bg-panel'
                    )}
                  >
                    <span className="font-pixel text-[10px] text-smoke">{s.code}</span>
                    <span className="flex-1">
                      <span className="block font-display text-[20px] font-bold leading-none">{s.label}</span>
                      <span className="mt-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">
                        /{s.sub}
                      </span>
                    </span>
                    <span className="font-pixel text-[10px] text-burnt">›</span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <div className="grid grid-cols-3 gap-[2px] border-t border-line bg-line p-[2px]">
              {[
                { label: 'GITHUB', href: profile.links.github },
                { label: 'LINKEDIN', href: profile.links.linkedin },
                { label: 'EMAIL', href: `mailto:${profile.email}` },
              ].map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target={l.href.startsWith('mailto') ? undefined : '_blank'}
                  rel="noreferrer noopener"
                  onClick={() => play('click')}
                  className="grid place-items-center bg-void py-4 font-pixel text-[8px] uppercase tracking-[0.1em] text-ash transition-colors hover:bg-panel2 hover:text-amber"
                >
                  {l.label}
                </a>
              ))}
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </>
  );
}

/* ---------------------------------------------------------------- mini map */

export function MiniMap({ active, onGo }) {
  const setCursor = useCursor();
  const reduce = useReducedMotion();
  /*
   * Six dots say "you are here" but not *where*. On arrival at a new section its label
   * reveals itself for a beat and fades back out, which answers the question without
   * the rail permanently taking width from the page — the labels stay absolutely
   * positioned inside the w-6 gutter. Hover and keyboard focus still pin a label open.
   *
   * Under prefers-reduced-motion the transition is zero-length, so a timed reveal would
   * read as a label blinking on and off — motion with no information in it. There the
   * active label simply stays put for as long as that section is active: same answer,
   * nothing moving.
   */
  const [revealed, setRevealed] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    setRevealed(active);
    if (reduce) return undefined;
    const id = window.setTimeout(
      () => setRevealed((cur) => (cur === active ? null : cur)),
      2600
    );
    return () => window.clearTimeout(id);
  }, [active, reduce]);

  return (
    <nav
      aria-label="Quick section map"
      /* w-6 is deliberate: the rail's footprint must never exceed the gutter.
       * Labels used to sit in flow, which widened the strip and dropped the active
       * section's name straight on top of the project cover art at ~1440px. They are
       * absolutely positioned now, so they overlay the gutter on hover instead. */
      /* Not decoration: the label's own opacity is a CSS transition, so a test that read
       * it could be measuring a frame that never arrived. This attribute is the state. */
      data-reveal={revealed ?? 'none'}
      className="fixed right-4 top-1/2 z-[75] hidden w-6 -translate-y-1/2 xl:block"
    >
      <ul className="flex flex-col items-end gap-3">
        {SECTIONS.map((s) => {
          const isActive = active === s.id;
          return (
            <li key={s.id} className="group relative flex items-center justify-end">
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute right-[calc(100%+10px)] top-1/2 -translate-y-1/2 whitespace-nowrap border border-line bg-void/95 px-2 py-1 font-pixel text-[7.5px] uppercase tracking-[0.14em] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100',
                  isActive ? 'text-ember' : 'text-ash',
                  revealed === s.id && 'opacity-100'
                )}
              >
                {s.code} {s.sub}
              </span>
              <button
                type="button"
                onClick={() => {
                  onGo(s.id);
                }}
                onMouseEnter={() => setCursor('link')}
                onMouseLeave={() => setCursor('default')}
                aria-label={`Jump to ${s.label}`}
                aria-current={isActive ? 'true' : undefined}
                className="grid h-6 w-6 place-items-center"
              >
                <span
                  className={cn(
                    'block transition-all duration-200',
                    isActive ? 'h-[10px] w-[10px] bg-ember' : 'h-[6px] w-[6px] bg-line group-hover:bg-ash'
                  )}
                  style={isActive ? { boxShadow: '0 0 12px 1px rgba(255,122,26,.7)' } : undefined}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
