import { motion, useReducedMotion } from 'framer-motion';
import { scrollToId, nowIST } from '../../utils/helpers.js';
import { profile } from '../../data/profile.js';
import { projects } from '../../data/projects.js';
import { modules, skillCount } from '../../data/skills.js';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';
import { SoundToggle, SECTIONS } from '../navigation/HudNav.jsx';

/** Identity stamp in the site's pixel type. */
function Wordmark({ text }) {
  return (
    <p className="font-pixel text-[clamp(0.8rem,2.3vw,1.05rem)] leading-[1.6] text-cream">{text}</p>
  );
}

export default function Footer({ devMode, inspect }) {
  const reduce = useReducedMotion();
  const setCursor = useCursor();
  const { play } = useSound();
  const year = new Date().getFullYear();

  return (
    <footer className="relative border-t border-line bg-coal/60">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <Wordmark text={profile.displayName} />
            <p className="mt-5 max-w-[46ch] text-[13.5px] leading-relaxed text-ash">
              Built from scratch with React, Vite, Tailwind, Framer Motion and Three.js. The cartridge art,
              the CRT and the reactor are drawn procedurally at runtime; the portrait is a pixel-art
              rendering of my own photo, committed to the repo so it ships inside the bundle. No CDN, no
              remote assets — nothing here can 404 behind you.
            </p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              <span className="chip">{projects.length} CARTRIDGES</span>
              <span className="chip">{modules.length} MODULES</span>
              <span className="chip">{skillCount} TECHS</span>
              {devMode ? <span className="chip chip-hot">★ DEV MODE · {inspect ? 'INSPECT ON' : 'INSPECT OFF'}</span> : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <div>
              <span className="label">NAVIGATE</span>
              <ul className="mt-3 space-y-2">
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        play('click');
                        scrollToId(s.id);
                      }}
                      onMouseEnter={() => setCursor('link')}
                      onMouseLeave={() => setCursor('default')}
                      className="group flex items-baseline gap-2 font-mono text-[11.5px] uppercase tracking-[0.1em] text-smoke transition-colors hover:text-amber max-lg:min-h-[38px]"
                    >
                      <span className="text-smoke transition-colors group-hover:text-ember">{s.code}</span>
                      {s.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="label">CHANNELS</span>
              <ul className="mt-3 space-y-2">
                {[
                  ['GITHUB', profile.links.github],
                  ['LINKEDIN', profile.links.linkedin],
                  ['EMAIL', `mailto:${profile.email}`],
                  ['PHONE', `tel:${profile.phone.replace(/\s/g, '')}`],
                ].map(([l, href]) => (
                  <li key={l}>
                    <a
                      href={href}
                      {...(href.startsWith('mailto') || href.startsWith('tel')
                        ? {}
                        : { target: '_blank', rel: 'noreferrer noopener' })}
                      onClick={() => play('click')}
                      onMouseEnter={() => setCursor('link')}
                      onMouseLeave={() => setCursor('default')}
                      className="font-mono text-[11.5px] uppercase tracking-[0.1em] text-smoke transition-colors hover:text-amber max-lg:inline-flex max-lg:min-h-[38px] max-lg:items-center"
                    >
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="label">SYSTEM</span>
              <dl className="mt-3 space-y-2 font-mono text-[11px] uppercase tracking-[0.08em] text-smoke">
                <div className="flex items-center gap-2">
                  <motion.span
                    className="block h-[6px] w-[6px] bg-phos"
                    animate={reduce ? undefined : { opacity: [1, 0.25, 1] }}
                    transition={{ duration: 2.4, repeat: Infinity }}
                  />
                  <dd>STATUS: ONLINE</dd>
                </div>
                <dd>UPTIME: {year}</dd>
                <dd className="tabular-nums">LOCAL: {nowIST()} IST</dd>
              </dl>
              <div className="mt-3">
                <SoundToggle />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-9 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-smoke">
            © {year} {profile.displayName} · designed &amp; engineered by me
          </p>
          <button
            type="button"
            onClick={() => {
              play('click');
              scrollToId('boot-home');
            }}
            onMouseEnter={() => setCursor('button')}
            onMouseLeave={() => setCursor('default')}
            className="self-start bg-panel px-3 py-2 font-pixel text-[8px] uppercase tracking-[0.12em] text-ash transition-colors hover:bg-ember hover:text-void sm:self-auto"
          >
            ↑ BACK TO BOOT
          </button>
        </div>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-smoke">
          {devMode
            ? 'dev mode active · ↑↑↓↓←→←→ba again toggles the layout inspector'
            : 'hint · there is a konami-code easter egg somewhere on this page'}
        </p>
      </div>
    </footer>
  );
}
