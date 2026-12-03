import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll.js';
import { PixelArt } from '../ui/PixelArt.jsx';
import { Tag, useHoverFx } from '../ui/Primitives.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';

const FOCUSABLE =
  'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';

/**
 * Project window. Styled like an actual application window: title bar with
 * filename, window controls, a scrollable body and a pinned action footer.
 * Focus is trapped, Escape (or backdrop) closes, scroll behind is frozen.
 */
export default function ProjectModal({ project, onClose }) {
  /*
   * Mount/exit is driven by a timer, not by AnimatePresence's completion
   * callback. If the main thread is starved (software WebGL, a busy first
   * paint) an exit animation can take a long time to report done — and a
   * lingering fixed overlay would silently swallow every click on the page.
   */
  const [shown, setShown] = useState(Boolean(project));
  const [leaving, setLeaving] = useState(false);
  const lastRef = useRef(project || null);
  const open = Boolean(project);

  useEffect(() => {
    if (project) {
      lastRef.current = project;
      setShown(true);
      setLeaving(false);
      return undefined;
    }
    if (!shown) return undefined;
    setLeaving(true);
    const t = window.setTimeout(() => {
      setShown(false);
      setLeaving(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [project, shown]);
  const reduce = useReducedMotion();
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const restoreRef = useRef(null);
  const { play } = useSound();
  const setCursor = useCursor();

  useLockBodyScroll(open);

  const close = useCallback(() => {
    play('close');
    onClose?.();
  }, [onClose, play]);

  // focus management + keyboard trap
  useEffect(() => {
    if (!open) return undefined;
    restoreRef.current = document.activeElement;
    const t = window.setTimeout(() => closeRef.current?.focus(), 40);

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const items = [...root.querySelectorAll(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      restoreRef.current?.focus?.();
    };
  }, [open, close]);

  const ghFx = useHoverFx('link', { clickSound: 'click' });
  const demoFx = useHoverFx('link', { clickSound: 'click' });

  const data = open ? project : lastRef.current;
  if (!shown || !data) return null;

  return (
        <motion.div
          className={`fixed inset-0 z-[95] flex items-end justify-center sm:items-center sm:p-6${
            leaving ? ' pointer-events-none' : ''
          }`}
          initial={{ opacity: 0 }}
          animate={{ opacity: leaving ? 0 : 1 }}
          transition={{ duration: 0.2 }}
        >
          {/* backdrop */}
          <motion.div
            className="absolute inset-0 bg-void/88"
            onClick={leaving ? undefined : close}
            initial={{ opacity: 0 }}
            animate={{ opacity: leaving ? 0 : 1 }}
            transition={{ duration: 0.2 }}
            aria-hidden="true"
          />

          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pxl-modal-title"
            className={cn(
              'relative flex max-h-[94svh] w-full flex-col overflow-hidden bg-panel sm:max-h-[88svh] sm:max-w-[1000px]',
              'pxl-cut'
            )}
            style={{ boxShadow: `0 -2px 0 0 ${data.cartridgeColor}, 0 2px 0 0 #2E281F, -2px 0 0 0 #2E281F, 2px 0 0 0 #2E281F, 0 40px 120px -40px rgba(0,0,0,.9)` }}
            initial={false}
            animate={
              reduce
                ? { opacity: leaving ? 0 : 1 }
                : leaving
                  ? { opacity: 0, y: 22, scale: 0.985, filter: 'blur(3px)' }
                  : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
            }
            transition={{ duration: reduce ? 0.12 : leaving ? 0.2 : 0.34, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* ---------------- title bar ---------------- */}
            <div className="flex shrink-0 items-center gap-3 border-b border-line bg-panel2 px-3 py-2.5">
              <span className="flex gap-[5px]" aria-hidden="true">
                {['#E0362B', '#FFB627', '#7ACB4E'].map((c) => (
                  <span key={c} className="h-[8px] w-[8px]" style={{ background: c }} />
                ))}
              </span>
              <span className="min-w-0 flex-1 truncate font-pixel text-[8.5px] uppercase tracking-[0.12em] text-ash">
                {data.shortTitle}.exe — READ-ONLY
              </span>
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-smoke sm:inline">
                {[data.year || 'YEAR TBC', data.category].filter(Boolean).join(' · ')}
              </span>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                onMouseEnter={() => setCursor('button')}
                onMouseLeave={() => setCursor('default')}
                aria-label="Close project window"
                className="grid h-9 w-9 shrink-0 place-items-center bg-crimson/90 font-pixel text-[11px] leading-none text-cream transition-colors hover:bg-crimson" 
              >
                ✕
              </button>
            </div>

            {/* ---------------- body ---------------- */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {/* banner */}
              <div className="relative grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
                <div className="relative">
                  <PixelArt
                    art={data.art}
                    palette={data.palette}
                    seed={data.id}
                    cell={9}
                    className="aspect-[16/10] w-full lg:h-full"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-panel via-panel/70 to-transparent" />
                  <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
                    {data.status ? <Tag tone="hot">{data.status}</Tag> : null}
                    {data.role ? <Tag>{data.role}</Tag> : null}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 border-t border-line p-4 sm:p-5 lg:border-l lg:border-t-0">
                  <div>
                    <h2
                      id="pxl-modal-title"
                      className="text-[clamp(1.35rem,3.4vw,2rem)] font-bold leading-[1.05] text-cream"
                    >
                      {data.title}
                    </h2>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-ember">{data.tagline}</p>
                  </div>
                  <dl className="grid grid-cols-3 gap-[1px] bg-line">
                    {data.metrics.map((m) => (
                      <div key={m.label} className="bg-panel px-2 py-2.5">
                        <dt className="font-pixel text-[6.5px] uppercase tracking-[0.12em] text-smoke">
                          {m.label}
                        </dt>
                        <dd className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-gold">
                          {m.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 border-t border-line p-4 sm:p-5 lg:grid-cols-[1.15fr_1fr] lg:gap-8">
                {/* left column */}
                <div>
                  <span className="label label-hot">README · OVERVIEW</span>
                  <p className="mt-3 text-[14.5px] leading-[1.8] text-ash">{data.longDescription}</p>

                  <span className="label label-hot mt-7 block">KEY FEATURES</span>
                  <ul className="mt-3 grid grid-cols-1 gap-[2px] bg-line sm:grid-cols-2">
                    {data.features.map((f) => (
                      <li key={f.name} className="bg-panel2/60 p-3.5">
                        <div className="flex items-start gap-2">
                          <span className="mt-[5px] h-[7px] w-[7px] shrink-0" style={{ background: data.cartridgeColor }} />
                          <span>
                            <span className="block font-display text-[13.5px] font-bold text-cream">{f.name}</span>
                            <span className="mt-1 block text-[12.5px] leading-[1.6] text-smoke">{f.detail}</span>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* right column */}
                <div className="flex flex-col gap-6">
                  <div>
                    <span className="label label-hot">HIGHLIGHTS</span>
                    <ul className="mt-3 space-y-2">
                      {data.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2.5 text-[13px] leading-[1.65] text-bone">
                          <span className="mt-[7px] h-[3px] w-[8px] shrink-0 bg-ember" aria-hidden="true" />
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <span className="label label-hot">TECH STACK</span>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {data.technologies.map((t) => (
                        <Tag key={t}>{t}</Tag>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="label label-hot">BUILD DATA</span>
                    <dl className="mt-3 divide-y divide-line/70 border-y border-line/70">
                      {[
                        ['CATEGORY', data.category],
                        ['YEAR', data.year],
                        ['ROLE', data.role],
                        ['STATUS', data.status],
                      ]
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                        <div key={k} className="flex items-baseline justify-between gap-3 py-2">
                          <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">{k}</dt>
                          <dd className="text-right font-mono text-[11.5px] uppercase tracking-[0.06em] text-bone">
                            {v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- footer ---------------- */}
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-coal/80 p-3">
              {data.github ? (
                <a
                  href={data.github}
                  target="_blank"
                  rel="noreferrer noopener"
                  {...ghFx}
                  className="btn btn-primary !px-4 !py-3 text-[9.5px]"
                >
                  ▸ VIEW SOURCE
                </a>
              ) : null}
              {data.demo ? (
                <a
                  href={data.demo}
                  target="_blank"
                  rel="noreferrer noopener"
                  {...demoFx}
                  className="btn btn-ghost !px-4 !py-3 text-[9.5px]"
                >
                  ⧉ {data.demoLabel || 'LIVE DEMO'}
                </a>
              ) : (
                <span className="bg-panel px-3 py-3 font-pixel text-[8px] uppercase tracking-[0.14em] text-smoke">
                  {data.github ? 'NO PUBLIC DEMO · SOURCE ONLY' : 'NO PUBLIC LINKS LISTED'}
                </span>
              )}
              <span className="ml-auto flex items-center gap-3">
                <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.16em] text-smoke sm:inline">
                  esc / ✕ to close
                </span>
                <button
                  type="button"
                  onClick={close}
                  onMouseEnter={() => setCursor('button')}
                  onMouseLeave={() => setCursor('default')}
                  className="bg-panel2 px-4 py-3 font-pixel text-[8.5px] uppercase tracking-[0.12em] text-ash transition-colors hover:bg-crimson hover:text-cream"
                >
                  CLOSE
                </button>
              </span>
            </div>
          </motion.div>
        </motion.div>
  );
}
