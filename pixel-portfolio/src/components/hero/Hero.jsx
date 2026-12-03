import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useInView } from 'framer-motion';
import { cn, scrollToId } from '../../utils/helpers.js';
import { profile, statBadges } from '../../data/profile.js';
import { projects, featuredProjectId } from '../../data/projects.js';
import { ticker } from '../../data/skills.js';
import { Marquee, PixelButton, PixelPanel, Reveal, Tag, GlitchText, useHoverFx } from '../ui/Primitives.jsx';
import { PixelArt } from '../ui/PixelArt.jsx';
import HeroTerminal from './HeroTerminal.jsx';
import { useCursor } from '../../context/CursorContext.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useIsTouch, useSupportsWebGL } from '../../hooks/useSystemCompat.js';
import CanvasGuard from '../three/CanvasGuard.jsx';

const HeroScene = lazy(() => import('../three/HeroScene.jsx'));

const HERO_FEATURED = projects.find((p) => p.id === featuredProjectId) ?? projects[0];

/** Shown when WebGL is missing, blocked, or crashes — same message, drawn not rendered. */
function CanvasFallback({ project, onOpen }) {
  return (
    <div className="grid h-full w-full place-items-center p-2">
      <div className="relative w-full">
        <PixelArt
          art={project.art}
          palette={project.palette}
          seed={project.id}
          cell={7}
          glow
          className="w-full"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">
            static render · {project.title}
          </span>
          <button
            type="button"
            onClick={() => onOpen(project.id)}
            className="bg-ember px-2.5 py-2 font-pixel text-[7.5px] uppercase tracking-[0.14em] text-void transition-colors hover:bg-gold"
          >
            INSPECT ▸
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The hero is the system's front panel: identity + pitch on the left, a
 * clickable 3D cartridge on the right, and the CRT terminal underneath. On
 * laptops it is composed as a 2x2 grid so the terminal stays above the fold.
 */
export default function Hero({ onOpenProject, ready = true, onInsertCoin = null }) {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const setCursor = useCursor();
  const { play } = useSound();
  const reduce = useReducedMotion();
  const isTouch = useIsTouch();
  const webgl = useSupportsWebGL();

  const [allow3D, setAllow3D] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [warp, setWarp] = useState(false);
  const heroInView = useInView(sectionRef, { margin: '-20% 0px -20% 0px' });
  const inView = allow3D && heroInView && !hidden;
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });

  // The hero is the heaviest thing on the page: only mount the WebGL scene
  // once the boot sequence is done and the main thread is idle.
  useEffect(() => {
    if (!ready || allow3D || !webgl) return undefined;
    let cancelled = false;
    const go = () => {
      if (!cancelled) setAllow3D(true);
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(go, { timeout: 1400 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(id);
      };
    }
    const id = window.setTimeout(go, 420);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [ready, allow3D, webgl]);

  // Stop rendering when the hero scrolls away or the tab is hidden.
  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState === 'hidden');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // The hero box changes size right as the WebGL layer mounts (boot overlay
  // clears, strip re-anchors). Nudge three.js to re-measure so the drawing
  // buffer always matches its container.
  useEffect(() => {
    if (!allow3D) return undefined;
    const kick = () => window.dispatchEvent(new Event('resize'));
    const raf = requestAnimationFrame(kick);
    const t = window.setTimeout(kick, 700);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [allow3D]);

  // A brief "power on" pulse whenever the boot screen hands over.
  useEffect(() => {
    if (!ready || reduce) return undefined;
    setWarp(true);
    const id = window.setTimeout(() => setWarp(false), 640);
    return () => window.clearTimeout(id);
  }, [ready, reduce]);

  const open = useCallback(
    (id = HERO_FEATURED.id) => {
      if (!id) return;
      play('open');
      onOpenProject?.(id);
    },
    [onOpenProject, play]
  );

  /* Each control below keeps its own cursor state and cue, and now passes its action
   * through the same hook, so a spread can no longer swallow the click it belongs to.
   */
  const fxPrint = useHoverFx('button', {
    clickSound: 'click',
    onClick: () => window.print(),
  });

  return (
    <section
      id="boot-home"
      ref={sectionRef}
      aria-labelledby="hero-title"
      className={cn(
        'relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-[58px]',
        warp && 'motion-safe:animate-[warp_.6s_cubic-bezier(.2,.9,.1,1)]'
      )}
    >
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center gap-6 px-4 pb-5 pt-6 sm:px-6 lg:grid lg:grid-cols-[1.05fr_0.95fr] lg:grid-rows-[auto_auto] lg:items-center lg:gap-x-12 lg:gap-y-9 lg:pb-7 lg:pt-8">
        {/* ------------------------------------------------- identity + pitch */}
        <div className="relative z-10 lg:col-start-1 lg:row-start-1 lg:pr-6">
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="flex items-center gap-2 bg-panel px-2 py-1.5 font-pixel text-[8px] uppercase tracking-[0.14em] text-phos">
              <span className="h-[6px] w-[6px] animate-blink bg-phos" aria-hidden="true" />
              player 1 · ready
            </span>
            <Tag>{profile.className}</Tag>
            <Tag tone="hot">{profile.focus}</Tag>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="mt-5 font-pixel text-[10px] uppercase leading-[1.8] tracking-[0.2em] text-ember sm:text-[11px]"
          >
            {profile.displayName}
          </motion.p>

          <h1
            id="hero-title"
            className="mt-3 text-[clamp(2.25rem,6vw,4rem)] font-bold uppercase leading-[0.88] tracking-[-0.035em] text-cream"
          >
            {profile.headline.map((line, i) => (
              <motion.span
                key={line}
                className={cn('block', i === 1 && 'text-ember')}
                initial={{ opacity: 0, y: reduce ? 0 : 30, filter: reduce ? undefined : 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: reduce ? undefined : 'blur(0px)' }}
                transition={{ duration: 0.7, delay: 0.12 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
              >
                {i === 1 ? <GlitchText text={line} /> : line}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-4 max-w-[52ch] text-[14px] leading-[1.65] text-ash sm:text-[15px]"
          >
            {profile.pitch}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            <PixelButton
              as="button"
              onClick={() => scrollToId('projects')}
              cursor="project"
              sound="open"
              className="!px-6"
            >
              ▸ OPEN INVENTORY
            </PixelButton>
            <PixelButton variant="ghost" href={`mailto:${profile.email}`} cursor="link">
              ✉ ESTABLISH UPLINK
            </PixelButton>
            {/*
             * Secondary actions share a line of their own: with the coin unlocked, four
             * controls in one row wrapped into a primary pair plus two orphans, which reads
             * as a mistake rather than a layout. Grouping them keeps the eye on the two real
             * buttons and puts the easter egg where the résumé link already lives.
             */}
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                {...fxPrint}
                className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-smoke underline decoration-line underline-offset-[6px] transition-colors hover:text-amber max-lg:inline-flex max-lg:min-h-[36px] max-lg:items-center"
              >
                save résumé (pdf)
              </button>
              {onInsertCoin ? (
                <>
                  <span className="h-4 w-px bg-line" aria-hidden="true" />
                  <PixelButton
                    variant="ghost"
                    sound="insert"
                    onClick={onInsertCoin}
                    className="!border-gold/70 !px-3 !text-[10px] !text-gold hover:!text-void"
                  >
                    ▸ INSERT COIN
                  </PixelButton>
                </>
              ) : null}
            </div>
          </motion.div>
        </div>

        {/* ------------------------------------ 3D cartridge + featured strip */}
        <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center lg:pl-4">
          <div
            id="hero-canvas"
            ref={canvasRef}
            className="relative h-[38vh] max-h-[400px] min-h-[260px] w-full overflow-hidden lg:h-[clamp(320px,52vh,560px)] lg:max-h-none"
            onMouseLeave={() => setCursor('default')}
          >
            {webgl === null ? (
              /* probe still running — hold the frame instead of flashing the
                 static fallback and then swapping to 3D */
              <div className="grid h-full place-items-center">
                <span className="label">CHECKING GPU…</span>
              </div>
            ) : webgl && allow3D ? (
              <CanvasGuard fallback={<CanvasFallback project={HERO_FEATURED} onOpen={open} />}>
                <Suspense
                  fallback={
                    <div className="grid h-full place-items-center">
                      <span className="label">RENDERING CRT…</span>
                    </div>
                  }
                >
                  <HeroScene
                    project={HERO_FEATURED}
                    onOpen={open}
                    scrollProgress={scrollYProgress}
                    reduced={!!reduce}
                    quality={isTouch ? 'low' : 'high'}
                    inView={inView}
                  />
                </Suspense>
              </CanvasGuard>
            ) : (
              <CanvasFallback project={HERO_FEATURED} onOpen={open} />
            )}
          </div>

          {/* HUD brackets — scoped to the canvas box, never the strip below it */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[67px] lg:bottom-0" aria-hidden="true">
            {[
              'left-0 top-0 border-l-2 border-t-2',
              'right-0 top-0 border-r-2 border-t-2',
              'left-0 bottom-0 border-l-2 border-b-2',
              'right-0 bottom-0 border-r-2 border-b-2',
            ].map((c) => (
              <span key={c} className={cn('absolute h-5 w-5 border-ember/60', c)} />
            ))}
            <span className="absolute left-2 top-2 hidden font-pixel text-[7px] uppercase tracking-[0.16em] text-smoke sm:block">
              {isTouch ? 'tap cartridge' : 'click cartridge to inspect'}
            </span>
            <span className="absolute bottom-2 right-2 hidden font-pixel text-[7px] uppercase tracking-[0.16em] text-smoke sm:block">
              CRT-1988 / 34mm fov
            </span>
          </div>

          {/* featured-cartridge strip: a "now playing" bar that opens the same
              window as the 3D cartridge, and is reachable by keyboard */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.7 }}
            className="relative mt-3 lg:absolute lg:inset-x-0 lg:top-full lg:mt-3"
          >
            <PixelPanel
              soft
              className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-panel2/80"
            >
              <span className="hidden shrink-0 font-pixel text-[7px] uppercase leading-[1.5] tracking-[0.14em] text-ember sm:block">
                FEATURED<br />CARTRIDGE
              </span>
              <span className="min-w-0 flex-1">
                {/* the title is the payload of this strip — it wraps on a phone
                    (286px of text in a 224px column truncated to "Agentic AI Softwar…");
                    the meta line below it stays single-line, it repeats the card */}
                <span className="block line-clamp-2 font-display text-[13.5px] font-bold leading-tight text-cream">
                  {HERO_FEATURED.title}
                </span>
                {(() => {
                  const meta = `${HERO_FEATURED.category} · ${HERO_FEATURED.year} · ${HERO_FEATURED.technologies
                    .slice(0, 3)
                    .join(' / ')}`;
                  return (
                    <span
                      // the strip is a summary of the card below; one line, with the whole
                      // string on the title and the mark that lets scripts/sweep.mjs tell
                      // deliberate truncation from text that merely does not fit
                      data-truncate="allowed"
                      title={meta}
                      className="mt-1 block truncate font-mono text-[9.5px] uppercase tracking-[0.14em] text-smoke"
                    >
                      {meta}
                    </span>
                  );
                })()}
              </span>
              <button
                type="button"
                onClick={() => open(HERO_FEATURED.id)}
                onMouseEnter={() => setCursor('project')}
                onMouseLeave={() => setCursor('default')}
                className="shrink-0 bg-ember px-2.5 py-2 font-pixel text-[7.5px] uppercase tracking-[0.14em] text-void transition-colors hover:bg-gold"
              >
                INSPECT ▸
              </button>
            </PixelPanel>
          </motion.div>
        </div>

        {/* ------------------------------------------------------ CRT terminal */}
        <div className="lg:col-start-1 lg:row-start-2 lg:max-w-[680px] lg:pr-6">
          <HeroTerminal onOpenProject={open} onInsertCoin={onInsertCoin} />
        </div>
      </div>

      {/*
       * The cue used to be absolutely positioned over this bar, which put `SCROLL` on top of
       * the travelling ticker text — no overflow check catches two elements sharing a
       * rectangle, and the screenshot did. They are siblings in one flex row now, so the
       * marquee gives up its right edge instead of being read through.
       */}
      <div className="relative z-10 flex items-center gap-4 border-t border-line/70 bg-coal/40 py-2.5">
        <Marquee items={ticker} className="mask-fade-r min-w-0 flex-1" speed={40} />

        <button
          type="button"
          onClick={() => scrollToId('about')}
          onMouseEnter={() => setCursor('link')}
          onMouseLeave={() => setCursor('default')}
          aria-label="Scroll to the about section"
          className="group mr-4 hidden shrink-0 items-center gap-2 font-pixel text-[8px] uppercase tracking-[0.16em] text-smoke transition-colors hover:text-amber lg:flex"
        >
          scroll
          <motion.span
            className="block h-[14px] w-[8px]"
            animate={reduce ? undefined : { y: [0, 6, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          >
            <svg viewBox="0 0 8 14" className="h-full w-full" aria-hidden="true">
              <path d="M0 0h8v8H5v3H3V8H0z" fill="currentColor" />
            </svg>
          </motion.span>
        </button>
      </div>
    </section>
  );
}

/** Post-hero stat band — keeps the hero itself to a single screen on laptops. */
export function HeroStats() {
  return (
    <div className="relative border-y border-line/70 bg-coal/50">
      <dl className="mx-auto grid w-full max-w-[1400px] grid-cols-2 gap-[1px] bg-line/70 sm:px-6 lg:grid-cols-4">
        {statBadges.map((b) => (
          <Reveal key={b.label} className="group bg-void/70 px-3 py-4 transition-colors hover:bg-panel sm:px-4">
            <dt className="sr-only">{b.label}</dt>
            <dd>
              <span className="block font-display text-[clamp(1.45rem,3vw,1.85rem)] font-bold leading-none text-cream">
                {b.value}
                <span className="ml-1 font-pixel text-[7px] text-ember">{b.unit}</span>
              </span>
              <span className="mt-2 block max-w-[32ch] text-[11.5px] leading-snug text-smoke transition-colors group-hover:text-ash">
                {b.label}
              </span>
            </dd>
          </Reveal>
        ))}
      </dl>
    </div>
  );
}
