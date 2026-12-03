import { forwardRef, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { countWord, cn } from '../../utils/helpers.js';
import { projects, categories, lockedSlot } from '../../data/projects.js';
import { GAMES } from '../arcade/games.js';

/* Read off the cartridge list itself, so the copy on the slot can never promise a game the
 * cabinet does not have. */
const CARTRIDGES = GAMES.map((g) => g.name).join(' + ');
import { PixelPanel, Reveal, SectionHeading, Tag } from '../ui/Primitives.jsx';
import { PixelArt } from '../ui/PixelArt.jsx';
import ProjectModal from './ProjectModal.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';

/**
 * A cartridge, not a card: label strip, slot LEDs, hover tilt in real CSS 3D,
 * and a locked slot for the build that isn't public yet.
 */
const Cartridge = forwardRef(function Cartridge(
  { project, index, onOpen, locked = false, arcade = false, onInsertCoin = null },
  ref
) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const setCursor = useCursor();
  const { play } = useSound();
  const accent = project.cartridgeColor ?? '#FF7A1A';
  const featured = index === 0 && !locked;

  return (
    <motion.li
      ref={ref}
      data-cartridge={project.id}
      layout
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 14, transition: { duration: 0.18 } }}
      transition={{ duration: 0.45, delay: 0.04 * index, ease: [0.16, 1, 0.3, 1] }}
      style={{ perspective: 1000 }}
      className="group relative list-none"
    >
      <motion.button
        type="button"
        onClick={() => {
          if (locked) {
            /*
             * The encrypted slot is the one cartridge the Konami code actually installs. The
             * copy has promised a build that "ships with the site" for eight rounds, and an
             * unlock nobody can reach is only a config flag. Without dev mode this still
             * refuses, so the page a recruiter sees is unchanged.
             */
            if (arcade) {
              play('insert');
              onInsertCoin?.();
              return;
            }
            play('error');
            return;
          }
          play('open');
          onOpen(project.id);
        }}
        onMouseEnter={() => {
          setHover(true);
          setCursor(locked && !arcade ? 'locked' : 'project');
          if (!locked || arcade) play('hover');
        }}
        onMouseLeave={() => {
          setHover(false);
          setCursor('default');
        }}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
        animate={reduce ? {} : hover ? { y: -7, rotateY: -8, rotateX: 4 } : { y: 0, rotateY: 0, rotateX: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 22 }}
        aria-label={
          locked && !arcade
            ? `${project.title} — locked`
            : locked
              ? `${project.title} — insert a coin to play SERP.EXE`
              : `Open project window: ${project.title}`
        }
        className="relative block w-full text-left"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="relative overflow-hidden bg-panel"
          style={{
            '--pxc': hover && !locked ? accent : '#2E281F',
            boxShadow:
              hover && !locked
                ? `0 -2px 0 0 ${accent}, 0 2px 0 0 ${accent}, -2px 0 0 0 ${accent}, 2px 0 0 0 ${accent}, 0 30px 60px -36px ${accent}bb`
                : '0 -2px 0 0 #2E281F, 0 2px 0 0 #2E281F, -2px 0 0 0 #2E281F, 2px 0 0 0 #2E281F',
            transition: 'box-shadow .25s ease-out',
          }}
        >
          {/* slot rail */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-coal px-3 py-2">
            <span className="flex items-center gap-2">
              <span
                className="h-[8px] w-[8px]"
                style={{
                  background: hover && !locked ? accent : '#2E281F',
                  boxShadow: hover && !locked ? `0 0 10px 1px ${accent}` : 'none',
                  transition: 'all .2s',
                }}
                aria-hidden="true"
              />
              <span className="font-pixel text-[8px] uppercase tracking-[0.14em] text-smoke">
                SLOT {String(index + 1).padStart(2, '0')}
              </span>
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-smoke">
              {project.year || 'YEAR TBC'}
            </span>
          </div>

          {/* cover art */}
          <div className="relative">
            <PixelArt
              art={project.art}
              palette={project.palette}
              seed={project.id}
              cell={7}
              className="aspect-[16/10] w-full"
            />
            {locked && arcade ? (
              <div className="absolute inset-0 grid place-items-center bg-void/78 px-3 text-center">
                <div>
                  <span className="bg-gold px-2 py-1 font-pixel text-[9px] uppercase tracking-[0.2em] text-void">
                    ▸ INSERT COIN ◂
                  </span>
                  <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-gold/90">
                    {CARTRIDGES}
                  </p>
                </div>
              </div>
            ) : locked ? (
              <div className="absolute inset-0 grid place-items-center bg-void/75">
                <span className="font-pixel text-[9px] uppercase tracking-[0.2em] text-smoke">▨ LOCKED ▨</span>
              </div>
            ) : (
              <>
                <div
                  className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background: 'linear-gradient(105deg, transparent 32%, rgba(255,246,230,0.14) 46%, transparent 62%)',
                  }}
                />
                <span className="absolute bottom-2 right-2 bg-void/85 px-2 py-1 font-pixel text-[7px] uppercase tracking-[0.16em] text-amber opacity-0 transition-all duration-200 group-hover:translate-x-[-2px] group-hover:opacity-100">
                  ▸ INSPECT
                </span>
              </>
            )}
            {featured ? (
              <span className="absolute left-2 top-2 bg-gold px-1.5 py-[3px] font-pixel text-[6.5px] uppercase tracking-[0.14em] text-void">
                ★ FEATURED
              </span>
            ) : null}
          </div>

          {/* face */}
          <div className="p-4">
            <span className="font-pixel text-[7.5px] uppercase leading-[1.6] tracking-[0.16em] text-ember">
              {project.category}
            </span>
            <h3 className="mt-2 text-[clamp(1.05rem,2vw,1.28rem)] font-bold leading-[1.15] text-cream">
              {project.title}
            </h3>
            <p className="mt-2 text-[13px] leading-[1.6] text-ash">{project.tagline}</p>
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {(project.technologies ?? []).slice(0, 4).map((t) => (
                <Tag key={t} className="!px-1.5 !py-[3px] !text-[9px]">
                  {t}
                </Tag>
              ))}
              {(project.technologies?.length ?? 0) > 4 ? (
                <Tag className="!px-1.5 !py-[3px] !text-[9px]">+{project.technologies.length - 4}</Tag>
              ) : null}
              {locked && !arcade ? <Tag className="!px-1.5 !py-[3px] !text-[9px]">PRIVATE REPO</Tag> : null}
              {locked && arcade ? (
                <Tag className="!px-1.5 !py-[3px] !text-[9px] !border-gold/70 !text-gold">2 CARTRIDGES</Tag>
              ) : null}
            </div>
          </div>

          {/* contact rail */}
          <div className="flex items-center justify-between gap-2 border-t border-line bg-coal px-3 py-2">
            <span className="flex gap-[3px]" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <span
                  key={i}
                  className="block h-[6px] w-[6px]"
                  style={{
                    background: hover && !locked && i % 2 === 0 ? accent : '#2E281F',
                    transition: `background .3s ${i * 0.05}s`,
                  }}
                />
              ))}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-smoke">
              {project.status || 'BUILD LOG'}
            </span>
          </div>
        </div>
      </motion.button>
    </motion.li>
  );
});

export default function Projects({ openId, onOpen, onClose, arcadeUnlocked = false, onInsertCoin = null }) {
  const [filter, setFilter] = useState('ALL');
  const { play } = useSound();
  const setCursor = useCursor();

  const visible = useMemo(
    () => (filter === 'ALL' ? projects : projects.filter((p) => p.category === filter)),
    [filter]
  );
  const grid = filter === 'ALL' ? [...visible, lockedSlot] : visible;

  return (
    <section id="projects" aria-labelledby="projects-title" className="relative border-t border-line/70 py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <SectionHeading
          id="projects-title"
          index={3}
          code="CH_03 · inventory.dat"
          title={
            <>
              {countWord(projects.length)} cartridges.
              <br className="hidden sm:block" /> Each one shipped end-to-end.
            </>
          }
          lead="Agent orchestration, retrieval engines, production microservices and a GPU-free vision model. Pull a cartridge and its window opens."
        />

        <div className="mt-10 flex flex-wrap items-center gap-2">
          <span className="label mr-1 hidden sm:inline">FILTER ▸</span>
          {categories.map((c) => {
            const isActive = filter === c;
            const n = c === 'ALL' ? projects.length : projects.filter((p) => p.category === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setFilter(c);
                  play('click');
                }}
                onMouseEnter={() => setCursor('button')}
                onMouseLeave={() => setCursor('default')}
                aria-pressed={isActive}
                className={cn(
                  'px-3 py-2 font-pixel text-[8px] uppercase tracking-[0.14em] transition-colors',
                  isActive ? 'bg-ember text-void' : 'bg-panel text-ash hover:bg-panel2 hover:text-cream'
                )}
              >
                {c}
                <span className="ml-2 opacity-70">{n}</span>
              </button>
            );
          })}
          <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-[0.16em] text-smoke lg:inline">
            {visible.length} / {projects.length} loaded
          </span>
        </div>

        <motion.ul layout className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {grid.map((p, i) => (
              <Cartridge
                key={p.id}
                project={p}
                index={i}
                onOpen={onOpen}
                locked={p.status === 'LOCKED'}
                arcade={arcadeUnlocked && p.status === 'LOCKED'}
                onInsertCoin={onInsertCoin}
              />
            ))}
          </AnimatePresence>
        </motion.ul>

        <Reveal delay={0.08}>
          <PixelPanel soft className="mt-6 flex flex-wrap items-center justify-between gap-4 p-4">
            <p className="max-w-[64ch] text-[13px] leading-relaxed text-smoke">
              Source for the open builds lives on GitHub — every window links straight to its repository. The
              locked slot is the next build, not a missing one.
            </p>
            <span className="font-pixel text-[8px] uppercase tracking-[0.14em] text-amber">ESC closes windows</span>
          </PixelPanel>
        </Reveal>
      </div>

      <ProjectModal project={projects.find((p) => p.id === openId) ?? null} onClose={onClose} />
    </section>
  );
}
