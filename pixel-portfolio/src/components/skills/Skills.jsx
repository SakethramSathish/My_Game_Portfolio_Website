import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { modules, skillCount } from '../../data/skills.js';
import { Meter, PixelPanel, Reveal, SectionHeading, Tag } from '../ui/Primitives.jsx';
import { Glyph } from '../ui/PixelArt.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';

const avg = (arr) => Math.round(arr.reduce((n, s) => n + s.level, 0) / arr.length);

/** deterministic node placement on an ellipse */
function positions(count) {
  return Array.from({ length: count }, (_, i) => {
    const a = (-Math.PI / 2) + (i / count) * Math.PI * 2;
    const jitter = ((i * 37) % 7) * 0.6;
    return {
      x: 50 + Math.cos(a) * (35 + jitter * 0.4),
      y: 50 + Math.sin(a) * (33 + jitter * 0.3),
    };
  });
}

function Constellation({ module, active, onPick, pinned, onPin }) {
  const pts = useMemo(() => positions(module.skills.length), [module]);
  return (
    <div className="relative hidden h-[330px] shrink-0 lg:block xl:h-[380px]">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {pts.map((p, i) => (
          <line
            key={i}
            x1="50"
            y1="50"
            x2={p.x}
            y2={p.y}
            stroke={active === i ? module.accent : '#2E281F'}
            strokeWidth={active === i ? 1.6 : 1}
            vectorEffect="non-scaling-stroke"
            strokeDasharray={active === i ? '0' : '3 4'}
            style={{ transition: 'stroke .25s' }}
          />
        ))}
        {pts.map((p, i) =>
          i < pts.length - 1 ? (
            <line
              key={`r${i}`}
              x1={p.x}
              y1={p.y}
              x2={pts[i + 1].x}
              y2={pts[i + 1].y}
              stroke="#221D17"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ) : null
        )}
        <circle cx="50" cy="50" r="2.4" fill={module.accent} opacity="0.9" />
      </svg>

      {/* core */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
        <span
          className="mx-auto grid h-[46px] w-[46px] place-items-center"
          style={{ background: '#100E0B', boxShadow: `0 0 0 2px ${module.accent}, 0 0 30px -4px ${module.accent}` }}
        >
          <Glyph name={module.glyph} size={2.6} color={module.accent} />
        </span>
        <span className="mt-2 block font-pixel text-[7px] uppercase tracking-[0.14em] text-smoke">
          PWR {avg(module.skills)}
        </span>
      </div>

      {module.skills.map((s, i) => (
        <button
          key={s.name}
          type="button"
          data-skill-node={s.name}
          onClick={() => onPin(i)}
          onMouseEnter={() => onPick(i)}
          onMouseLeave={() => (pinned !== i ? onPick(null) : undefined)}
          onFocus={() => onPick(i)}
          onBlur={() => (pinned !== i ? onPick(null) : undefined)}
          aria-label={`${s.name}, proficiency ${s.level} of 100`}
          aria-pressed={active === i}
          className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 transition-colors"
          style={{
            left: `${pts[i].x}%`,
            top: `${pts[i].y}%`,
            background: active === i ? module.accent : '#171410',
            color: active === i ? '#0A0908' : '#9A9186',
            boxShadow:
              active === i
                ? `0 0 0 2px #0A0908, 0 0 26px -4px ${module.accent}`
                : '0 0 0 1px #2E281F',
          }}
        >
          <span className="block whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.08em]">
            {s.name}
          </span>
        </button>
      ))}
    </div>
  );
}

export default function Skills() {
  const [moduleId, setModuleId] = useState(modules[0].id);
  const [active, setActive] = useState(null);
  const [pinned, setPinned] = useState(null);
  const [query, setQuery] = useState('');
  const reduce = useReducedMotion();
  const { play } = useSound();
  const setCursor = useCursor();

  /*
   * Below lg the module rail is a horizontal scroller with its scrollbar hidden, and it
   * is a `role="tablist"` — which promises arrow-key movement (APG) on top of a strip that
   * looks merely clipped at the panel edge. So: a fade that means "more tabs this way", and
   * selection that keeps the active tab centred in view. Up/Down work as well as Left/Right
   * because the rail becomes a vertical column at lg, where the horizontal keys would be odd.
   */
  const railRef = useRef(null);
  const [railFade, setRailFade] = useState(false);

  const measureRail = () => {
    const strip = railRef.current;
    if (!strip) return;
    const room = strip.scrollWidth - strip.clientWidth;
    setRailFade(room > 4 && strip.scrollLeft < room - 4);
  };

  useEffect(() => {
    measureRail();
    window.addEventListener('resize', measureRail);
    return () => window.removeEventListener('resize', measureRail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const strip = railRef.current;
    if (!strip || strip.scrollWidth - strip.clientWidth <= 4) return;
    const tab = strip.querySelector(`#tab-${moduleId}`);
    if (!tab) return;
    const want = tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, want), behavior: reduce ? 'auto' : 'smooth' });
    measureRail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, reduce]);

  const moveTab = (from, delta) => {
    const n = (from + delta + modules.length) % modules.length;
    setModuleId(modules[n].id);
    setActive(null);
    setPinned(null);
    play('toggle');
    requestAnimationFrame(() => document.getElementById(`tab-${modules[n].id}`)?.focus());
  };

  const module = modules.find((m) => m.id === moduleId) ?? modules[0];
  const reading = module.skills[active] ?? null;

  /** click / tap: preview + pin, so the entry stays on screen without a hover */
  const pin = (i) => {
    setActive(i);
    setPinned((v) => (v === i ? null : i));
    play('toggle');
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return null;
    return modules
      .flatMap((m) => m.skills.map((s) => ({ ...s, module: m })))
      .filter((s) => s.name.toLowerCase().includes(q) || s.note.toLowerCase().includes(q))
      .slice(0, 12);
  }, [query]);

  return (
    <section id="skills" aria-labelledby="skills-title" className="relative border-t border-line/70 py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <SectionHeading
          id="skills-title"
          index={4}
          code="CH_04 · modules.cfg"
          title={
            <>
              Six modules.
              <br className="hidden sm:block" /> {skillCount} technologies wired in.
            </>
          }
          lead="Pick a module to inspect it. Hover or focus any node to read what I actually use it for."
        />

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          {/* module rail */}
          <Reveal>
            <div
              ref={railRef}
              onScroll={measureRail}
              className="flex gap-[2px] overflow-x-auto pb-1 no-scrollbar lg:flex-col lg:overflow-visible lg:pb-0"
              role="tablist"
              aria-label="Skill modules"
              style={
                railFade
                  ? {
                      maskImage: 'linear-gradient(90deg, #000 0 calc(100% - 34px), transparent 100%)',
                      WebkitMaskImage: 'linear-gradient(90deg, #000 0 calc(100% - 34px), transparent 100%)',
                    }
                  : undefined
              }
            >
              {modules.map((m, i) => {
                const isActive = m.id === moduleId;
                return (
                  <button
                    key={m.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    aria-controls="module-panel"
                    id={`tab-${m.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => {
                      setModuleId(m.id);
                      setActive(null);
                      setPinned(null);
                      play('toggle');
                    }}
                    onKeyDown={(e) => {
                      const k = e.key;
                      if (k === 'ArrowRight' || k === 'ArrowDown') {
                        e.preventDefault();
                        moveTab(i, 1);
                      } else if (k === 'ArrowLeft' || k === 'ArrowUp') {
                        e.preventDefault();
                        moveTab(i, -1);
                      } else if (k === 'Home') {
                        e.preventDefault();
                        moveTab(i, -i);
                      } else if (k === 'End') {
                        e.preventDefault();
                        moveTab(i, modules.length - 1 - i);
                      }
                    }}
                    onMouseEnter={() => setCursor('button')}
                    onMouseLeave={() => setCursor('default')}
                    className={cn(
                      'relative flex min-w-[172px] shrink-0 items-center gap-3 px-3 py-3 text-left transition-colors lg:min-w-0 lg:w-full',
                      isActive ? 'bg-panel2' : 'bg-panel hover:bg-panel2/70'
                    )}
                  >
                    {isActive ? (
                      <motion.span
                        layoutId="module-active"
                        className="absolute inset-y-0 left-0 w-[3px]"
                        style={{ background: m.accent }}
                        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    <span
                      className="grid h-[26px] w-[26px] shrink-0 place-items-center bg-coal"
                      style={{ boxShadow: `0 0 0 1px ${isActive ? m.accent : '#2E281F'}` }}
                    >
                      <Glyph name={m.glyph} size={1.8} color={isActive ? m.accent : '#6E655B'} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block font-pixel text-[8px] uppercase tracking-[0.12em]', isActive ? 'text-cream' : 'text-smoke')}>
                        {m.name}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-smoke">{m.code}</span>
                        <span className="h-[3px] flex-1 bg-line">
                          <span className="block h-full" style={{ width: `${avg(m.skills)}%`, background: m.accent }} />
                        </span>
                        <span className="font-mono text-[9.5px] text-ash">{avg(m.skills)}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Reveal>

          {/* module panel */}
          <Reveal delay={0.08}>
            <PixelPanel id="module-panel" role="tabpanel" aria-labelledby={`tab-${module.id}`} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-line bg-panel2/60 px-4 py-3">
                <span className="font-pixel text-[9px] uppercase tracking-[0.14em]" style={{ color: module.accent }}>
                  {module.code}
                </span>
                <h3 className="text-[17px] font-bold leading-none text-cream">{module.name}</h3>
                <Tag className="ml-auto">{module.skills.length} loaded</Tag>
                <label className="flex items-center gap-2 bg-coal px-2 py-1.5">
                  <span className="font-pixel text-[7px] uppercase tracking-[0.12em] text-smoke">grep</span>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onMouseEnter={() => setCursor('read')}
                    onMouseLeave={() => setCursor('default')}
                    placeholder="python, faiss…"
                    aria-label="Search all technologies"
                    className="w-[110px] bg-transparent font-mono text-[11px] text-cream outline-none placeholder:text-smoke max-lg:min-h-[34px]"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="font-pixel text-[8px] text-flare max-lg:min-h-[32px] max-lg:px-1.5"
                      aria-label="Clear search"
                    >
                      ✕
                    </button>
                  ) : null}
                </label>
              </div>

              <div className="grid grid-cols-1 gap-0 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
                <div className="p-4 sm:p-5">
                  <p className="max-w-[62ch] text-[13.5px] leading-relaxed text-ash">{module.blurb}</p>

                  {results ? (
                    <div className="mt-5">
                      <span className="label">
                        {results.length} MATCH{results.length === 1 ? '' : 'ES'}
                      </span>
                      <ul className="mt-3 grid grid-cols-1 gap-[2px] bg-line sm:grid-cols-2">
                        {results.map((r) => (
                          <li key={`${r.module.id}-${r.name}`} className="bg-panel2/60 p-3">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-display text-[13.5px] font-bold text-cream">{r.name}</span>
                              <span className="font-pixel text-[7px]" style={{ color: r.module.accent }}>
                                {r.level}
                              </span>
                            </div>
                            <span className="mt-1 block font-mono text-[9.5px] uppercase tracking-[0.14em] text-smoke">
                              {r.module.name}
                            </span>
                            <span className="mt-2 block text-[12px] leading-[1.55] text-smoke">{r.note}</span>
                          </li>
                        ))}
                        {results.length === 0 ? (
                          <li className="bg-panel2/60 p-3 text-[12.5px] text-smoke">
                            no module entry matches “{query}”.
                          </li>
                        ) : null}
                      </ul>
                    </div>
                  ) : (
                    <>
                      <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                        <AnimatePresence initial={false} mode="popLayout">
                          {module.skills.map((s, i) => (
                            <motion.li
                              key={`${module.id}-${s.name}`}
                              data-skill-index={i}
                              layout
                              initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -8 }}
                              transition={{ duration: 0.28, delay: Math.min(i, 8) * 0.03 }}
                              data-skill-row={s.name}
                              onClick={() => pin(i)}
                              onMouseEnter={() => setActive(i)}
                              onMouseLeave={() => (pinned !== i ? setActive(null) : undefined)}
                              className={cn(
                              'cursor-pointer border-l-2 pl-3 transition-colors',
                                active === i ? 'border-l' : ''
                              )}
                              style={active === i ? { borderColor: module.accent } : { borderColor: '#221D17' }}
                            >
                              <Meter
                                label={s.name}
                                value={s.level}
                                accent={module.accent}
                                size="sm"
                                delay={0.05}
                              />
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>

                      {/* inspector */}
                      <div
                        data-inspector={active ?? ''}
                        className="mt-5 min-h-[76px] bg-coal p-3.5"
                        style={{ boxShadow: `inset 2px 0 0 0 ${reading ? module.accent : '#2E281F'}` }}
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {reading ? (
                            <motion.div
                              key={reading.name}
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.18 }}
                            >
                              <span className="font-mono text-[10px] uppercase tracking-[0.16em]" style={{ color: module.accent }}>
                                {reading.name} · LVL {reading.level}
                              </span>
                              <p className="mt-1.5 text-[13px] leading-[1.6] text-bone">{reading.note}</p>
                            </motion.div>
                          ) : (
                            <motion.p
                              key="idle"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="font-mono text-[11px] uppercase tracking-[0.14em] text-smoke"
                            >
                              ▸ hover a technology to read its inspector entry
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    </>
                  )}
                </div>

                <div className="relative border-t border-line bg-void/40 xl:border-l xl:border-t-0">
                  <Constellation
                    module={module}
                    active={active}
                    pinned={pinned}
                    onPick={setActive}
                    onPin={pin}
                  />
                  <div className="p-4 lg:hidden">
                    <div className="flex flex-wrap gap-1.5">
                      {module.skills.map((s, i) => (
                        <button
                          key={s.name}
                          type="button"
                          data-skill-chip={s.name}
                          onClick={() => pin(i)}
                          aria-pressed={active === i}
                          className={cn(
                            'px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors',
                            active === i ? 'text-void' : 'bg-panel2 text-ash'
                          )}
                          style={active === i ? { background: module.accent } : undefined}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                    {reading ? (
                      <p className="mt-3 text-[12.5px] leading-relaxed text-bone">
                        <span className="font-bold" style={{ color: module.accent }}>
                          {reading.name}
                        </span>{' '}
                        — {reading.note}
                      </p>
                    ) : (
                      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-smoke">
                        tap a tag for its entry
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </PixelPanel>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
