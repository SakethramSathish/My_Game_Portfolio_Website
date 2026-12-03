import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { timeline, education, certifications } from '../../data/experience.js';
import { PixelPanel, Reveal, SectionHeading, Tag } from '../ui/Primitives.jsx';
import { Glyph } from '../ui/PixelArt.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';

function MissionEntry({ item, index, open, onToggle }) {
  const reduce = useReducedMotion();
  const setCursor = useCursor();
  const { play } = useSound();
  const accent = item.accent ?? '#FF7A1A';

  return (
    <div className="relative">
      {/* node */}
      <span
        className="absolute left-0 top-6 grid h-[14px] w-[14px] -translate-x-[6px] place-items-center bg-void sm:left-[18px]"
        style={{ boxShadow: `0 0 0 2px ${accent}, 0 0 20px -2px ${accent}` }}
        aria-hidden="true"
      >
        <span className="block h-[5px] w-[5px]" style={{ background: accent }} />
      </span>

      <PixelPanel
        className={cn('relative transition-[background-color] duration-300', open ? 'bg-panel' : 'bg-panel/70')}
        style={{ '--pxc': open ? accent : '#2E281F', boxShadow: open ? `0 -2px 0 0 ${accent}66, 0 2px 0 0 #2E281F, -2px 0 0 0 #2E281F, 2px 0 0 0 #2E281F` : undefined }}
      >
        <button
          type="button"
          onClick={() => {
            onToggle();
            play('toggle');
          }}
          onMouseEnter={() => setCursor('button')}
          onMouseLeave={() => setCursor('default')}
          aria-expanded={open}
          className="flex w-full items-start gap-4 px-4 py-4 text-left sm:px-5"
        >
          <span className="flex flex-1 flex-col gap-2">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-pixel text-[8px] uppercase tracking-[0.14em]" style={{ color: accent }}>
                {item.code}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">{item.period}</span>
              <span className="hidden h-[1px] w-8 bg-line sm:block" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">{item.location}</span>
            </span>
            <span className="block text-[clamp(1.15rem,2.6vw,1.55rem)] font-bold leading-tight text-cream">
              {item.role}
            </span>
            <span className="block font-display text-[13.5px] leading-tight text-ash">{item.org}</span>
            {!open ? (
              <span className="mt-1 flex flex-wrap gap-1.5">
                {item.takeaways.map((t) => (
                  <Tag key={t} tone="hot" className="!px-1.5 !py-[3px] !text-[9px]">
                    {t}
                  </Tag>
                ))}
              </span>
            ) : null}
          </span>
          <span
            className={cn(
              'mt-1 grid h-[26px] w-[26px] shrink-0 place-items-center bg-coal font-pixel text-[10px] transition-transform duration-300',
              open ? 'rotate-0' : 'rotate-0'
            )}
            style={{ boxShadow: '0 0 0 1px #2E281F', color: accent }}
            aria-hidden="true"
          >
            {open ? '–' : '+'}
          </span>
        </button>

        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={reduce ? { duration: 0 } : { duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="border-t border-line px-4 py-4 sm:px-5">
                <p className="max-w-[74ch] text-[14px] leading-[1.75] text-bone">{item.summary}</p>

                <ul className="mt-5 space-y-3.5">
                  {item.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-3">
                      <span className="mt-[9px] flex shrink-0 gap-[2px]" aria-hidden="true">
                        <span className="block h-[3px] w-[3px]" style={{ background: accent }} />
                        <span className="block h-[3px] w-[3px]" style={{ background: `${accent}88` }} />
                        <span className="block h-[3px] w-[3px]" style={{ background: `${accent}44` }} />
                      </span>
                      <span className="text-[13.5px] leading-[1.7] text-ash">{b}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
                  <span className="label">TECH ▸</span>
                  {item.technologies.map((t) => (
                    <Tag key={t}>{t}</Tag>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </PixelPanel>
    </div>
  );
}

export default function Experience() {
  const [openIds, setOpenIds] = useState(() => timeline.map((t) => t.id));
  const railRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: railRef,
    offset: ['start 70%', 'end 60%'],
  });
  const scaleY = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.4 });
  const allOpen = openIds.length === timeline.length;

  const toggle = (id) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <section id="experience" aria-labelledby="experience-title" className="relative border-t border-line/70 py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <SectionHeading
          id="experience-title"
          index={5}
          code="CH_05 · campaign.log"
          title={
            <>
              Two internships,
              <br className="hidden sm:block" /> written as mission records.
            </>
          }
          lead="Anthem Biosciences and Siemens — what the objective was, what got built, and what it cost in engineering terms."
          right={
            <button
              type="button"
              onClick={() => setOpenIds(allOpen ? [] : timeline.map((t) => t.id))}
              className="mt-6 bg-panel2 px-3 py-2 font-pixel text-[8px] uppercase tracking-[0.12em] text-ash transition-colors hover:bg-ember hover:text-void"
            >
              {allOpen ? 'COLLAPSE ALL' : 'EXPAND ALL'}
            </button>
          }
        />

        <div className="relative mt-12" ref={railRef}>
          {/* progress rail */}
          <div className="absolute bottom-0 left-0 top-0 w-[2px] bg-line/70 sm:left-[18px]" aria-hidden="true">
            <motion.div
              className="h-full w-full origin-top"
              style={{
                scaleY,
                background: 'linear-gradient(180deg, #FF7A1A, #F2D024 55%, #7ACB4E)',
                boxShadow: '0 0 18px -2px rgba(255,182,39,.6)',
              }}
            />
          </div>

          <ul className="space-y-5">
            {timeline.map((item, i) => (
              <Reveal key={item.id} as="li" amount={0.15} delay={0} className="relative list-none pl-7 sm:pl-12">
                <MissionEntry
                  item={item}
                  index={i}
                  open={openIds.includes(item.id)}
                  onToggle={() => toggle(item.id)}
                />
              </Reveal>
            ))}
          </ul>
        </div>

        {/* archive */}
        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Reveal>
            <PixelPanel className="h-full overflow-hidden">
              <div className="flex items-center gap-3 border-b border-line bg-panel2/60 px-4 py-3">
                <Glyph name="folder" size={2} color="#FFB627" />
                <span className="label label-hot">DATA ARCHIVE · EDUCATION</span>
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-smoke">2 records</span>
              </div>
              <ul className="divide-y divide-line/70">
                {education.map((e) => (
                  <li key={e.id} className="group p-4 transition-colors hover:bg-panel2/50">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-[16px] font-bold leading-tight text-cream">{e.school}</h3>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber">{e.period}</span>
                    </div>
                    <p className="mt-1.5 text-[13.5px] leading-snug text-ash">{e.credential}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Tag className="!text-[9.5px]">{e.place}</Tag>
                      <span
                        className={cn(
                          'font-pixel text-[7px] uppercase tracking-[0.14em]',
                          e.status === 'IN PROGRESS' ? 'text-phos' : 'text-smoke'
                        )}
                      >
                        ● {e.status}
                      </span>
                    </div>
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-smoke">{e.note}</p>
                  </li>
                ))}
              </ul>
            </PixelPanel>
          </Reveal>

          <Reveal delay={0.08}>
            <PixelPanel className="h-full overflow-hidden">
              <div className="flex items-center gap-3 border-b border-line bg-panel2/60 px-4 py-3">
                <Glyph name="trophy" size={2} color="#F2D024" />
                <span className="label label-hot">LICENSES · CERTIFICATIONS</span>
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-smoke">3 verified</span>
              </div>
              <ul className="divide-y divide-line/70">
                {certifications.map((c) => (
                  <li key={c.id} className="flex items-start gap-3.5 p-4 transition-colors hover:bg-panel2/50">
                    <span className="mt-[2px] grid h-[30px] w-[30px] shrink-0 place-items-center bg-coal" style={{ boxShadow: '0 0 0 1px #2E281F' }}>
                      <Glyph name={c.glyph} size={2} color="#7ACB4E" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-[14.5px] font-bold leading-tight text-cream">{c.name}</h3>
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-amber">{c.date}</span>
                      </span>
                      <span className="mt-1 block font-mono text-[10.5px] uppercase tracking-[0.16em] text-smoke">
                        {c.issuer}
                      </span>
                      <span className="mt-2 block space-y-1.5">
                        {c.lines.map((l) => (
                          <span key={l} className="block text-[12.5px] leading-[1.6] text-ash">
                            {l}
                          </span>
                        ))}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </PixelPanel>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
