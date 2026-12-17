import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { profile, attributes, vitals } from '../../data/profile.js';
import { achievements, systemLog } from '../../data/experience.js';
import { Meter, PixelPanel, Reveal, SectionHeading, Tag, useHoverFx } from '../ui/Primitives.jsx';
import { Glyph } from '../ui/PixelArt.jsx';
import AvatarPortrait from './AvatarPortrait.jsx';
import { useSound } from '../../context/SoundContext.jsx';

const RARITY_COLOR = { EPIC: '#F2D024', RARE: '#7ACB4E', LEGENDARY: '#FF7A1A' };

function ProfileRow({ k, v, accent }) {
  return (
    <div className="flex items-baseline gap-2 py-[7px]">
      <span className="font-pixel text-[8px] uppercase tracking-[0.14em] text-smoke">{k}</span>
      <span className="h-[1px] flex-1 self-center" style={{ backgroundImage: 'repeating-linear-gradient(90deg, #2E281F 0 2px, transparent 2px 5px)' }} />
      <span className={cn('font-mono text-[12px] tracking-[0.02em] text-bone', accent && 'text-ember')}>{v}</span>
    </div>
  );
}

export default function About() {
  const [hovered, setHovered] = useState(null);
  const reduce = useReducedMotion();
  const { play } = useSound();
  const badgeFx = useHoverFx('read', { hoverSound: 'hover', clickSound: null });

  return (
    <section id="about" aria-labelledby="about-title" className="relative border-t border-line/70 py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <SectionHeading
          id="about-title"
          index={2}
          code="CH_02 · player.sys"
          title={
            <>
              Character sheet,<br className="hidden sm:block" /> not a bio paragraph.
            </>
          }
          lead="Everything a recruiter usually skims for — class, focus, stats, badges — in the format this system already speaks."
        />

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-8">
          {/* ------------------------------------------------- character card */}
          <Reveal>
            <PixelPanel studs className="relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-panel2/70 px-3 py-2">
                <span className="label">CHARACTER SHEET</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-phos">v2.6 · verified</span>
              </div>

              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 p-4 sm:gap-5 sm:p-5">
                <div className="relative">
                  <AvatarPortrait className="w-[112px] sm:w-[140px]" />
                  <span className="absolute -bottom-[6px] -right-[6px] bg-ember px-1.5 py-[3px] font-pixel text-[7px] uppercase tracking-[0.1em] text-void">
                    LVL 22
                  </span>
                </div>

                <div className="min-w-0">
                  <h3 className="text-[clamp(1.35rem,3.4vw,1.9rem)] font-bold leading-tight text-cream">
                    {profile.displayName}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-ember">{profile.title}</p>
                  <div className="mt-3 divide-y divide-line/60">
                    <ProfileRow k="CLASS" v={profile.className} />
                    <ProfileRow k="FOCUS" v={profile.focus} accent />
                    <ProfileRow
                      k="STATUS"
                      v={
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-[6px] w-[6px] animate-blink bg-phos" aria-hidden="true" />
                          {profile.status}
                        </span>
                      }
                    />
                    <ProfileRow k="BASE" v={profile.location} />
                  </div>
                </div>
              </div>

              {/* vitals */}
              <dl className="grid grid-cols-2 gap-[1px] border-t border-line bg-line sm:grid-cols-3">
                {vitals.map((v) => (
                  <div key={v.label} className="bg-panel px-3 py-3 transition-colors hover:bg-panel2">
                    <dt className="font-pixel text-[7px] uppercase tracking-[0.12em] text-smoke">{v.label}</dt>
                    <dd className="mt-1.5 font-mono text-[11.5px] leading-snug text-bone">{v.value}</dd>
                  </div>
                ))}
              </dl>

              {/* summary */}
              <div className="border-t border-line p-4 sm:p-5">
                <span className="label">BIOGRAPHY.LOG</span>
                <p className="mt-3 text-[14.5px] leading-[1.8] text-ash">{profile.summary}</p>
                <p className="mt-3 text-[13.5px] leading-[1.8] text-smoke">{profile.pitch}</p>
              </div>
            </PixelPanel>
          </Reveal>

          {/* ------------------------------------------------------ attributes */}
          <div className="flex flex-col gap-6">
            <Reveal delay={0.08}>
              <PixelPanel className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="label label-hot">ATTRIBUTE MATRIX</span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-smoke">
                    self-assessed · 0–100
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                  {attributes.map((a, i) => (
                    <div key={a.key} className="group">
                      <Meter
                        label={a.label}
                        value={a.value}
                        accent={i % 3 === 0 ? '#FF7A1A' : i % 3 === 1 ? '#F2D024' : '#7ACB4E'}
                        delay={i * 0.07}
                      />
                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-smoke opacity-70 transition-opacity group-hover:opacity-100">
                        {a.note}
                      </p>
                    </div>
                  ))}
                </div>
              </PixelPanel>
            </Reveal>

            {/* achievements */}
            <Reveal delay={0.14}>
              <PixelPanel className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="label label-hot">ACHIEVEMENTS UNLOCKED</span>
                  <div className="flex gap-1.5">
                    {achievements.map((a, i) => (
                      <span
                        key={a.id}
                        className={cn(
                          'h-[7px] w-[7px] transition-transform',
                          i === hovered ? 'scale-[1.7]' : ''
                        )}
                        style={{ background: RARITY_COLOR[a.rarity] ?? '#6E655B' }}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                <ul className="mt-5 grid grid-cols-1 gap-[2px] bg-line sm:grid-cols-2">
                  {achievements.map((a, i) => (
                    <li key={a.id}>
                      <motion.button
                        type="button"
                        onClick={() => {
                          setHovered((h) => (h === i ? null : i));
                          play('click');
                        }}
                        onMouseEnter={() => setHovered(i)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered(i)}
                        onBlur={() => setHovered(null)}
                        whileHover={reduce ? undefined : { y: -2 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        aria-expanded={hovered === i}
                        className={cn(
                          'flex h-full w-full items-start gap-3 bg-panel px-3.5 py-3.5 text-left transition-colors',
                          hovered === i ? 'bg-panel2' : 'hover:bg-panel2'
                        )}
                      >
                        <span
                          className="mt-[2px] grid h-[30px] w-[30px] shrink-0 place-items-center bg-coal"
                          style={{ boxShadow: `0 0 0 1px ${RARITY_COLOR[a.rarity]}44` }}
                        >
                          <Glyph name={a.glyph} size={2} color={RARITY_COLOR[a.rarity]} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2">
                            <span className="font-display text-[13.5px] font-bold leading-tight text-cream">
                              {a.title}
                            </span>
                            <span
                              className="font-pixel text-[6.5px] uppercase tracking-[0.14em]"
                              style={{ color: RARITY_COLOR[a.rarity] }}
                            >
                              {a.rarity}
                            </span>
                          </span>
                          <motion.span
                            className="mt-1 block overflow-hidden text-[12px] leading-[1.6] text-smoke"
                            initial={{ maxHeight: 34, opacity: 0.85 }}
                            style={{ maxHeight: hovered === i ? 200 : 34 }}
                            animate={
                              hovered === i ? { maxHeight: 200, opacity: 1 } : { maxHeight: 34, opacity: 0.85 }
                            }
                            transition={{ duration: reduce ? 0.05 : 0.3, ease: 'easeOut' }}
                          >
                            {a.detail}
                          </motion.span>
                          <span className="mt-2 flex flex-wrap gap-1.5">
                            {a.tags.map((t) => (
                              <Tag key={t} className="!px-1.5 !py-[2px] !text-[9px]">
                                {t}
                              </Tag>
                            ))}
                          </span>
                        </span>
                      </motion.button>
                    </li>
                  ))}
                </ul>
              </PixelPanel>
            </Reveal>

            {/* system log */}
            <Reveal delay={0.18}>
              <PixelPanel soft className="crt-glass p-3.5 font-mono text-[11px] leading-[1.9]">
                <div className="flex items-center justify-between">
                  <span className="label">SYSTEM LOG</span>
                  <span className="font-pixel text-[7px] text-phos">TAIL -F</span>
                </div>
                {systemLog.map((l, i) => (
                  <div key={l} className="mt-1 flex gap-2 text-smoke">
                    <span className="text-smoke">{String(i + 1).padStart(2, '0')}</span>
                    <span className={i === systemLog.length - 1 ? 'caret text-bone' : ''}>{l}</span>
                  </div>
                ))}
              </PixelPanel>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
