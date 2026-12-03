import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn, nowIST } from '../../utils/helpers.js';
import { profile, heroCommands } from '../../data/profile.js';
import { projects, lockedSlot } from '../../data/projects.js';
import { modules, skillCount } from '../../data/skills.js';
import { timeline } from '../../data/experience.js';
import { useSound } from '../../context/SoundContext.jsx';
import { gameById, resolveGame } from '../arcade/games.js';
import { useCursor } from '../../context/CursorContext.jsx';
import { usePrefersReducedMotion } from '../../hooks/useMediaQuery.js';

const GREETING = [
  { kind: 'sys', text: 'PX-OS 2.6.0 — visitor shell. This terminal is live.' },
  { kind: 'out', text: 'type `help` for commands, or use the suggestion chips below.' },
];

/**
 * A genuinely functional terminal: it reads the same data files the UI renders
 * from, so `ls projects` can never drift out of sync with the inventory.
 */
export default function HeroTerminal({ onOpenProject, className, onInsertCoin = null }) {
  const [lines, setLines] = useState(GREETING);
  const [value, setValue] = useState('');
  const [history, setHistory] = useState([]);
  const [hIdx, setHIdx] = useState(-1);
  const [booted, setBooted] = useState(false);
  const inViewRef = useRef(null);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const { play } = useSound();
  const setCursor = useCursor();
  const reduced = usePrefersReducedMotion();

  const print = useCallback((next) => {
    setLines((prev) => [...prev, ...next].slice(-42));
  }, []);

  /* typed-in greeting for the first command hint */
  const [hint, setHint] = useState('');
  useEffect(() => {
    if (reduced) {
      setHint('help');
      setBooted(true);
      return undefined;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setHint('help'.slice(0, i));
      if (i >= 4) {
        window.clearInterval(id);
        setBooted(true);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [reduced]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const commands = useMemo(
    () => ({
      help: () => [
        { kind: 'out', text: 'AVAILABLE COMMANDS' },
        ...Object.entries({
          help: 'list these commands',
          play: onInsertCoin ? 'slot 09 · play [serp|blockline]' : 'insert a coin (locked cartridge)',
          whoami: 'who this is',
          'ls projects': 'list the inventory',
          [`open 1-${projects.length}`]: 'launch a project window',
          skills: `list skill modules (${skillCount} techs)`,
          log: 'career mission log',
          contact: 'uplink details',
          email: 'copy email address',
          github: 'open github profile',
          linkedin: 'open linkedin profile',
          resume: 'print / save resume as PDF',
          status: 'availability + clock',
          clear: 'wipe the screen',
        }).map(([k, v]) => ({ kind: 'list', text: `  ${k.padEnd(15, ' ')} ${v}` })),
      ],
      /*
       * `play` with no argument feeds the coin and keeps whichever cartridge is in the bay;
       * with a name it loads that one. Aliases live in arcade/games.js, where the two games are
       * declared, so the terminal cannot drift from the cabinet about what a game is called.
       */
      play: (args = []) => {
        if (!onInsertCoin) {
          play('error');
          return [{ kind: 'warn', text: 'no coin slot on this cartridge — the cabinet ships with the build' }];
        }
        const word = (args[0] ?? '').replace(/[^a-z]/gi, '');
        const pick = resolveGame(word);
        if (word && !pick) {
          play('error');
          return [{ kind: 'warn', text: `no cartridge named "${word}" — serp or blockline` }];
        }
        play('insert');
        onInsertCoin(pick ?? undefined);
        const named = pick ? gameById(pick).name : null;
        return [{ kind: 'ok', text: named ? `coin accepted · ${named} loading` : 'coin accepted · 2 cartridges in the bay' }];
      },
      whoami: () => [
        { kind: 'out', text: `${profile.displayName} — ${profile.title}` },
        { kind: 'out', text: profile.summary },
      ],
      ls: () => [
        {
          kind: 'out',
          text: `/inventory — ${projects.length} cartridge${projects.length === 1 ? '' : 's'}`,
        },
        ...projects.map(
          (p, i) => ({
            kind: 'list',
            text: `  [${i + 1}] ${p.shortTitle.padEnd(18, ' ')} ${p.category} · ${p.year}`,
            project: p.id,
          })
        ),
        {
          kind: 'dim',
          text: `  type \`open 1\` through \`open ${projects.length}\` to launch${
            lockedSlot
              ? onInsertCoin
                ? ` · slot ${projects.length + 1} takes a coin`
                : ` · slot ${projects.length + 1} is encrypted`
              : ''
          }`,
        },
      ],
      skills: () => [
        { kind: 'out', text: `${modules.length} modules loaded` },
        ...modules.map((m) => ({
          kind: 'list',
          text: `  ${m.name.padEnd(24, ' ')} ${m.skills.map((s) => s.name).join(', ')}`.slice(0, 96),
        })),
      ],
      log: () => [
        { kind: 'out', text: 'campaign.log — missions complete' },
        ...timeline.map((t) => ({
          kind: 'list',
          text: `  ${t.period}  ${t.role} @ ${t.org.split(' (')[0]}`,
        })),
        { kind: 'dim', text: `  ${profile.educationLabel}` },
      ],
      contact: () => [
        { kind: 'out', text: 'uplink ready' },
        { kind: 'list', text: `  email     ${profile.email}` },
        { kind: 'list', text: `  github    ${profile.links.github}` },
        { kind: 'list', text: `  linkedin  ${profile.links.linkedin}` },
        { kind: 'list', text: `  base      ${profile.location} · ${profile.timezone}` },
      ],
      status: () => [
        { kind: 'ok', text: `SYSTEM ONLINE · ${nowIST()} IST` },
        { kind: 'out', text: profile.availability },
      ],
      email: () => {
        navigator.clipboard?.writeText(profile.email).catch(() => {});
        return [{ kind: 'ok', text: `copied → ${profile.email}` }];
      },
      github: () => {
        window.open(profile.links.github, '_blank', 'noopener');
        return [{ kind: 'out', text: 'opening github profile…' }];
      },
      linkedin: () => {
        window.open(profile.links.linkedin, '_blank', 'noopener');
        return [{ kind: 'out', text: 'opening linkedin profile…' }];
      },
      resume: () => {
        window.setTimeout(() => window.print(), 120);
        return [{ kind: 'ok', text: 'rendering print sheet — choose “Save as PDF”' }];
      },
      date: () => [{ kind: 'out', text: new Date().toString() }],
      sudo: () => [{ kind: 'warn', text: 'nice try. this visitor is read-only.' }],
      clear: () => 'CLEAR',
    }),
    // `play` and `ls` read the coin callback, so the table has to be rebuilt when it changes:
    // it sat on [] for a round, which left `play` answering "no coin slot" while dev mode was
    // on, because the memo kept the closure from the render before the code was typed.
    [onInsertCoin]
  );

  const run = useCallback(
    (raw) => {
      const input = raw.trim();
      if (!input) return;
      setHistory((h) => [input, ...h].slice(0, 20));
      setHIdx(-1);
      const out = [{ kind: 'cmd', text: input }];
      const [head, ...rest] = input.toLowerCase().split(/\s+/);
      const key = head === 'open' || head === 'ls' || head === 'cat' ? (head === 'open' ? 'open' : 'ls') : head;

      if (key === 'open') {
        /* Visitors copy the token from wherever they saw it: the hint used to read
         * `open <n>`, and `ls projects` prints rows like `[8] PIXELFORGE`, so real input
         * arrives as `open <8>`, `open [8]` or `open 8.`. Scrape the digits instead of
         * demanding the exact shape a placeholder taught them to type.
         */
        const typed = rest[0] ?? '';
        const digits = typed.replace(/[^0-9]/g, '');
        const n = parseInt(digits, 10);
        if (lockedSlot && n === projects.length + 1 && onInsertCoin) {
          print([...out, { kind: 'ok', text: `slot ${n} accepts the coin — 2 cartridges in the bay` }]);
          play('insert');
          onInsertCoin();
          return;
        }
        if (lockedSlot && n === projects.length + 1) {
          print([...out, { kind: 'warn', text: `slot ${n} is encrypted — that cartridge ships with the build` }]);
          play('error');
          return;
        }
        const p = projects[n - 1];
        if (!p) {
          print([...out, { kind: 'warn', text: `no cartridge in slot ${digits || typed || '?'} (1-${projects.length})` }]);
          play('error');
          return;
        }
        print([...out, { kind: 'ok', text: `launching ${p.shortTitle}.exe` }]);
        play('open');
        onOpenProject?.(p.id);
        return;
      }

      if (head === 'cat' && rest[0]?.includes('focus')) {
        print([...out, { kind: 'out', text: 'llm agents · rag · machine vision · full-stack' }]);
        return;
      }

      const fn = commands[key];
      if (!fn) {
        print([...out, { kind: 'warn', text: `command not found: ${head} — try \`help\`` }]);
        play('error');
        return;
      }
      const result = fn(rest);
      if (result === 'CLEAR') {
        setLines([]);
        play('click');
        return;
      }
      print([...out, ...result]);
      play('type');
    },
    [commands, onOpenProject, onInsertCoin, play, print]
  );

  const onKeyDown = (e) => {
    if (e.key === 'Enter') {
      run(value);
      setValue('');
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const i = Math.min(history.length - 1, hIdx + 1);
      if (i >= 0) {
        setHIdx(i);
        setValue(history[i]);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const i = hIdx - 1;
      setHIdx(i);
      setValue(i >= 0 ? history[i] : '');
    }
  };

  return (
    <motion.div
      ref={inViewRef}
      className={cn('panel crt-glass relative isolate', className)}
      initial={{ opacity: 0, y: reduced ? 0 : 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* title bar */}
      <div className="flex items-center gap-2 border-b border-line bg-panel2/80 px-3 py-2">
        <span className="flex gap-[5px]" aria-hidden="true">
          {['#E0362B', '#FFB627', '#7ACB4E'].map((c) => (
            <span key={c} className="h-[7px] w-[7px]" style={{ background: c }} />
          ))}
        </span>
        <span className="ml-1 font-pixel text-[8px] uppercase tracking-[0.14em] text-ash">visitor_shell — tty0</span>
        <span className="ml-auto hidden font-mono text-[9px] uppercase tracking-[0.16em] text-smoke sm:inline">
          80×24
        </span>
      </div>

      {/* output */}
      <div
        ref={scrollRef}
        className="no-scrollbar h-[210px] overflow-y-auto px-3 py-2.5 text-left font-mono text-[11px] leading-[1.65] sm:h-[236px] sm:text-[11.5px]"
        aria-live="polite"
        aria-label="Terminal output"
      >
        {lines.map((l, i) => (
          <div
            key={`${i}-${l.text}`}
            className={cn(
              'whitespace-pre-wrap break-words',
              l.kind === 'sys' && 'text-amber',
              l.kind === 'ok' && 'text-phos',
              l.kind === 'warn' && 'text-flare',
              l.kind === 'dim' && 'text-smoke',
              l.kind === 'list' && 'text-bone',
              l.kind === 'out' && 'text-ash',
              l.kind === 'cmd' && 'text-cream'
            )}
          >
            {l.kind === 'cmd' ? <span className="text-phos">sakethram@px:~$ </span> : null}
            {l.kind === 'list' && l.project ? (
              <button
                type="button"
                onClick={() => {
                  onOpenProject?.(l.project);
                  play('open');
                }}
                onMouseEnter={() => setCursor('project')}
                onMouseLeave={() => setCursor('default')}
                className="w-full text-left underline-offset-2 transition-colors hover:text-amber hover:underline"
              >
                {l.text}
              </button>
            ) : (
              l.text
            )}
          </div>
        ))}
        {lines.length === 0 ? <div className="text-smoke">— screen cleared —</div> : null}
      </div>

      {/* input row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(value);
          setValue('');
        }}
        className="flex items-center gap-2 border-t border-line bg-coal/70 px-3 py-2 max-lg:py-1.5"
      >
        <span className="select-none font-mono text-[11px] text-phos" aria-hidden="true">
          $
        </span>
        <label htmlFor="pxl-term" className="sr-only">
          Terminal command
        </label>
        <input
          id="pxl-term"
          ref={inputRef}
          value={value}
          autoComplete="off"
          spellCheck="false"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setCursor('read')}
          onBlur={() => setCursor('default')}
          onMouseEnter={() => setCursor('read')}
          onMouseLeave={() => setCursor('default')}
          placeholder={booted ? hint || 'help' : ''}
          className="min-w-0 flex-1 bg-transparent font-mono text-[11.5px] text-cream caret-phos outline-none placeholder:text-smoke/70 max-lg:min-h-[38px]"
        />
        <button
          type="submit"
          onMouseEnter={() => setCursor('button')}
          onMouseLeave={() => setCursor('default')}
          className="shrink-0 bg-panel2 px-2 py-1 font-pixel text-[7.5px] uppercase tracking-[0.12em] text-ash transition-colors hover:bg-ember hover:text-void max-lg:min-h-[34px] max-lg:px-3"
        >
          RUN
        </button>
      </form>

      {/* suggestion chips */}
      <div className="flex flex-wrap gap-[3px] border-t border-line bg-panel/60 p-2">
        {heroCommands.map((c) => (
          <button
            key={c.cmd}
            type="button"
            onClick={() => {
              run(c.cmd);
              inputRef.current?.focus();
            }}
            onMouseEnter={() => {
              setCursor('button');
              play('hover');
            }}
            onMouseLeave={() => setCursor('default')}
            className="bg-coal px-2 py-[5px] font-mono text-[9.5px] uppercase tracking-[0.1em] text-smoke transition-colors hover:bg-ember hover:text-void max-lg:min-h-[34px] max-lg:px-3"
          >
            {c.cmd}
          </button>
        ))}
      </div>
    </motion.div>
  );
}
