import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { cn, nowIST, scrollToId } from '../../utils/helpers.js';
import { profile } from '../../data/profile.js';
import { PixelPanel, Reveal, SectionHeading, Tag, useHoverFx } from '../ui/Primitives.jsx';
import { Glyph } from '../ui/PixelArt.jsx';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';
import { useIsTouch, useSupportsWebGL } from '../../hooks/useSystemCompat.js';

const ContactCore = lazy(() => import('../three/ContactCore.jsx'));
import CanvasGuard from '../three/CanvasGuard.jsx';

const CHANNELS = [
  {
    id: 'email',
    label: 'EMAIL',
    value: profile.email,
    href: `mailto:${profile.email}`,
    glyph: 'mail',
    copyable: true,
    note: 'best for roles, freelance, or anything urgent',
  },
  {
    id: 'github',
    label: 'GITHUB',
    value: profile.links.github.replace('https://', ''),
    href: profile.links.github,
    glyph: 'folder',
    note: 'source for every cartridge in the inventory',
  },
  {
    id: 'linkedin',
    label: 'LINKEDIN',
    value: profile.links.linkedin.replace('https://', ''),
    href: profile.links.linkedin,
    glyph: 'chip',
    note: 'work history, recommendations, networking',
  },
];

function StaticCore() {
  return (
    <div className="grid h-full place-items-center bg-coal">
      <Glyph name="star" size={6} color="#FF7A1A" title="Pixel star" />
    </div>
  );
}

function ChannelRow({ ch, index, onCopy, copied }) {
  const setCursor = useCursor();
  const { play } = useSound();
  const fx = useHoverFx('link', { clickSound: 'click' });

  return (
    <motion.li
      initial={{ opacity: 0, x: -10 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.4, delay: index * 0.07 }}
      className={cn(
        'group border-b border-line/70 px-3 py-3 transition-colors hover:bg-panel2/60 sm:px-4',
        /*
         * Grid rather than flex, because the value needs to escape the narrow text column
         * on a phone: at 390px that column was ~126px wide and cut the address to
         * "ssakethram@gma…" while hiding over half of the LinkedIn path — the two strings
         * a visitor actually came here for. Mobile puts index, icon and the actions on the
         * first line with the text block full-width underneath; from sm: up it is a single
         * row of four columns (index | icon | text | actions), the desktop layout as before.
         */
        'grid grid-cols-[auto_auto_1fr] items-center gap-x-3 gap-y-1.5',
        'sm:grid-cols-[auto_auto_1fr_auto] sm:gap-y-0'
      )}
    >
      <span className="col-start-1 row-start-1 font-pixel text-[8px] text-smoke">{String(index + 1).padStart(2, '0')}</span>
      <span
        className="col-start-2 row-start-1 grid h-[28px] w-[28px] shrink-0 place-items-center bg-coal"
        style={{ boxShadow: '0 0 0 1px #2E281F' }}
      >
        <Glyph name={ch.glyph} size={1.9} color="#FFB627" />
      </span>
      <span className="col-span-3 col-start-1 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-start-1">
        <span className="block font-pixel text-[8px] uppercase tracking-[0.16em] text-ash">{ch.label}</span>
        {/*
         * The value is the one string here a visitor actually needs — an address, a
         * handle. Truncating it on a phone left "ssakethram@gma…" and cut more than half
         * of the LinkedIn path, so narrow layouts wrap instead of clipping; single-line
         * ellipsis stays at >=sm where the column is wide enough for all of it.
         */}
        <span
          className="mt-1 block truncate font-mono text-[11.5px] text-cream sm:text-[12.5px]"
          title={ch.value}
        >
          {ch.value}
        </span>
        <span className="mt-1 block text-[11.5px] leading-snug text-smoke">{ch.note}</span>
      </span>
      <div className="col-start-3 row-start-1 flex shrink-0 items-center justify-end gap-1.5 sm:col-start-4 sm:justify-start">
        {ch.copyable ? (
          <button
            type="button"
            onClick={() => {
              onCopy();
              play('click');
            }}
            onMouseEnter={() => setCursor('button')}
            onMouseLeave={() => setCursor('default')}
            aria-label={`Copy ${ch.label} address`}
            className={cn(
              'px-2 py-2 font-pixel text-[7.5px] uppercase tracking-[0.12em] transition-colors',
              copied ? 'bg-phos text-void' : 'bg-panel2 text-ash hover:bg-amber hover:text-void'
            )}
          >
            {copied ? '✓ COPIED' : 'COPY'}
          </button>
        ) : null}
        <a
          href={ch.href}
          {...(ch.href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noreferrer noopener' })}
          onClick={() => play('click')}
          onMouseEnter={() => setCursor('link')}
          onMouseLeave={() => setCursor('default')}
          className="bg-ember px-2.5 py-2 font-pixel text-[7.5px] uppercase tracking-[0.12em] text-void transition-colors hover:bg-gold"
          aria-label={`Open ${ch.label}`}
          {...(ch.copyable ? {} : fx)}
        >
          OPEN ▸
        </a>
      </div>
    </motion.li>
  );
}

export default function Contact() {
  const [copied, setCopied] = useState(false);
  const [clock, setClock] = useState(() => nowIST());
  const [toast, setToast] = useState('');
  const coreRef = useRef(null);
  const inView = useInView(coreRef, { margin: '-10% 0px -10% 0px' });
  const reduce = useReducedMotion();
  const webgl = useSupportsWebGL();
  const isTouch = useIsTouch();
  const { play } = useSound();
  const setCursor = useCursor();

  useEffect(() => {
    const id = window.setInterval(() => setClock(nowIST()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!copied) return undefined;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copyEmail = useCallback(async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(profile.email);
      ok = true;
    } catch {
      ok = false;
    }
    if (ok) {
      setCopied(true);
      setToast('ADDRESS COPIED TO CLIPBOARD');
    } else {
      // Permission denied / insecure context: reveal the address instead of
      // yanking the visitor into a mail-client prompt.
      setToast(`COPY BLOCKED — ${profile.email.toUpperCase()}`);
    }
    window.setTimeout(() => setToast(''), 3000);
  }, []);

  return (
    <section id="contact" aria-labelledby="contact-title" className="relative border-t border-line/70 py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6">
        <SectionHeading
          id="contact-title"
          index={6}
          code="CH_06 · uplink.term"
          title={
            <>
              Establish
              <br className="hidden sm:block" /> connection?
            </>
          }
          lead="Hiring, integrating an AI feature, or pressure-testing an architecture — the uplink is open and I answer within a day."
        />

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-8">
          {/* terminal */}
          <Reveal>
            <PixelPanel studs className="relative crt-glass overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line bg-panel2/70 px-3 py-2.5">
                <span className="flex gap-[5px]" aria-hidden="true">
                  {['#E0362B', '#FFB627', '#7ACB4E'].map((c) => (
                    <span key={c} className="h-[7px] w-[7px]" style={{ background: c }} />
                  ))}
                </span>
                <span className="ml-1 font-pixel text-[8px] uppercase tracking-[0.14em] text-ash">
                  connection_terminal
                </span>
                <span className="ml-auto flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-phos">
                  <span className="h-[6px] w-[6px] animate-blink bg-phos" aria-hidden="true" />
                  ONLINE
                </span>
              </div>

              <div className="px-4 py-4 font-mono text-[12px] leading-[1.9] sm:px-5">
                <p className="text-smoke">
                  <span className="text-phos">sakethram@px:~$</span> ./uplink --open
                </p>
                <p className="mt-1 text-bone">
                  Handshake accepted. Three channels available
                  <motion.span
                    className="ml-1 inline-block h-[3px] w-[8px] translate-y-[-3px] bg-phos"
                    animate={reduce ? undefined : { opacity: [1, 0, 1] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                  />
                </p>
                <p className="mt-3 text-amber">
                  &gt; Establish connection? <span className="text-smoke">[Y/n]</span>
                </p>
                <p className="mt-4 max-w-[70ch] text-[12.5px] leading-relaxed text-ash">
                  {profile.availability}. Based in {profile.location} ({profile.timezone}), currently reading{' '}
                  <span className="text-cream">B.Tech CSE</span> at VIT Vellore.
                </p>
              </div>

              <ul className="border-t border-line">
                {CHANNELS.map((ch, i) => (
                  <ChannelRow
                    key={ch.id}
                    ch={ch}
                    index={i}
                    copied={ch.copyable && copied}
                    onCopy={copyEmail}
                  />
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 border-t border-line bg-coal/60 px-3 py-3 sm:px-4">
                <button
                  type="button"
                  onClick={() => {
                    play('success');
                    window.print();
                  }}
                  onMouseEnter={() => setCursor('button')}
                  onMouseLeave={() => setCursor('default')}
                  className="bg-panel2 px-3 py-2.5 font-pixel text-[8px] uppercase tracking-[0.12em] text-bone transition-colors hover:bg-phos hover:text-void"
                >
                  ⎙ PRINT RÉSUMÉ
                </button>
                <a
                  href={`tel:${profile.phone.replace(/\s/g, '')}`}
                  onClick={() => play('click')}
                  onMouseEnter={() => setCursor('link')}
                  onMouseLeave={() => setCursor('default')}
                  className="bg-panel2 px-3 py-2.5 font-pixel text-[8px] uppercase tracking-[0.12em] text-bone transition-colors hover:bg-amber hover:text-void"
                >
                  ☎ {profile.phone}
                </a>
                {/* separate polite region: the sibling clock ticks every second and
                    must never be announced */}
                <span className="sr-only" role="status" aria-live="polite">
                  {toast}
                </span>
                <span className="ml-auto flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-smoke">
                  {toast ? (
                    <span className="max-w-[220px] bg-phos px-2 py-1 text-right leading-snug text-void">{toast}</span>
                  ) : (
                    <>
                      SYS CLOCK <span className="tabular-nums text-bone">{clock}</span> IST
                    </>
                  )}
                </span>
              </div>
            </PixelPanel>
          </Reveal>

          {/* core + diagnostics */}
          <div className="flex flex-col gap-6">
            <Reveal delay={0.06}>
              <PixelPanel className="relative overflow-hidden">
                <div className="flex items-center justify-between border-b border-line bg-panel2/60 px-3 py-2">
                  <span className="label label-hot">REACTOR CORE</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-smoke">
                    click → top
                  </span>
                </div>
                <div ref={coreRef} className="h-[240px] w-full sm:h-[280px]">
                  {webgl ? (
                    <CanvasGuard fallback={<StaticCore />}>
                      <Suspense
                        fallback={
                          <div className="grid h-full place-items-center">
                            <span className="label">SPINNING UP…</span>
                          </div>
                        }
                      >
                        <ContactCore reduced={!!reduce} inView={inView} quality={isTouch ? 'low' : 'high'} />
                      </Suspense>
                    </CanvasGuard>
                  ) : (
                    <StaticCore />
                  )}
                </div>
              </PixelPanel>
            </Reveal>

            <Reveal delay={0.1}>
              <PixelPanel soft className="p-4">
                <span className="label">TRANSMISSION DIAGNOSTICS</span>
                <dl className="mt-3 space-y-2.5">
                  {[
                    ['STATUS', 'ONLINE', 'text-phos'],
                    ['RESPONSE', profile.availability.includes('Open') ? '< 24 HOURS' : 'WHEN FREE', 'text-amber'],
                    ['LOCATION', profile.location.toUpperCase(), 'text-bone'],
                    ['EDUCATION', profile.educationLabel.toUpperCase(), 'text-bone'],
                    ['PREFERRED', 'EMAIL · LINKEDIN', 'text-bone'],
                  ].map(([k, v, tone]) => (
                    <div key={k} className="flex items-baseline gap-3">
                      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">{k}</dt>
                      <span className="h-[1px] flex-1 bg-line" aria-hidden="true" />
                      <dd className={cn('font-mono text-[11px] uppercase tracking-[0.08em]', tone)}>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Tag tone="hot">AVAILABLE FOR HIRE</Tag>
                  <Tag>RELOC: BANGALORE / REMOTE</Tag>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    play('click');
                    scrollToId('boot-home');
                  }}
                  onMouseEnter={() => setCursor('button')}
                  onMouseLeave={() => setCursor('default')}
                  className="mt-4 w-full bg-panel2 py-2.5 font-pixel text-[8px] uppercase tracking-[0.12em] text-ash transition-colors hover:bg-ember hover:text-void"
                >
                  ↑ REBOOT TO TOP
                </button>
              </PixelPanel>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
