import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { useLockBodyScroll } from '../../hooks/useLockBodyScroll.js';
import { useSound } from '../../context/SoundContext.jsx';
import { useCursor } from '../../context/CursorContext.jsx';
import { PixelButton, useHoverFx } from '../ui/Primitives.jsx';
import { TRACKS } from '../../utils/music.js';
import { shapeAt, PIECES } from './blockRules.mjs';
import { PIECE_INK, fit } from './boards.js';
import { GAMES, gameById } from './games.js';
import { useSnake } from './useSnake.js';
import { useBlocks } from './useBlocks.js';

/**
 * PX-ARCADE — the cabinet that lives in the encrypted slot, and the two cartridges it holds.
 *
 * Reaching it is the payoff for the setup the rest of the site makes: `SLOT 09` is presented
 * as a cartridge that "ships with the build", and typing ↑↑↓↓←→←→BA is what finally inserts
 * it. From there three controls say the same thing in three vocabularies — the hero's
 * `INSERT COIN`, the locked cartridge itself, and `play` in the visitor shell — because an
 * unlock nobody can find is just a config flag. The bay under the title bar switches between
 * SERP.EXE and BLOCKLINE, and either one can be asked for by name from the terminal.
 *
 * Both boards are canvas rather than grids of divs: integer cell sizes with smoothing off keep
 * the blocks hard-edged at any width, and a few hundred nodes re-rendering every tick is the
 * kind of cost that only shows up on the machines this site has to survive.
 *
 * Nothing animates and nothing makes a sound unless the cabinet is open: the ticks live in the
 * two game hooks and are tied to `open`, the loop lives in the audio engine, and a dismissed
 * game leaves no interval and no scheduled note behind.
 */

const FOCUSABLE = 'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])';
const STARTED = ['ready', 'running']; // statuses the music is willing to play under

export default function ArcadeCabinet({ open, onClose, wantGame = null }) {
  /*
   * Mount/exit on a timer, exactly like ProjectModal: AnimatePresence's completion callback can
   * take a very long time when the main thread is starved, and a fixed overlay that lingers
   * swallows every click on the page underneath it.
   */
  const [shown, setShown] = useState(Boolean(open));
  const [leaving, setLeaving] = useState(false);
  const [active, setActive] = useState(GAMES[0].id);
  const [musicOn, setMusicOn] = useState(false);
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const boardRef = useRef(null);
  const restoreRef = useRef(null);
  const { play, music, enabled, toggle } = useSound();
  const setCursor = useCursor();

  const def = gameById(active);

  /*
   * Both games are always mounted, each gated on whether it is the loaded cartridge. That is
   * what makes swapping a cartridge free rather than destructive: the parked run keeps its
   * board, its score and its record, and the hook that is not loaded owns no timer, no
   * listener and no interval because `open` is false for it.
   */
  const live = Boolean(open);
  const serp = useSnake({ open: live && active === 'serp', play, hiKey: GAMES[0].hiKey });
  const blocks = useBlocks({ open: live && active === 'block', play, hiKey: GAMES[1].hiKey });
  const game = active === 'serp' ? serp : blocks;

  useEffect(() => {
    if (open) {
      setShown(true);
      setLeaving(false);
      if (wantGame) setActive(wantGame);
      return undefined;
    }
    if (!shown) return undefined;
    setLeaving(true);
    const t = window.setTimeout(() => {
      setShown(false);
      setLeaving(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [open, shown, wantGame]);

  useLockBodyScroll(Boolean(open));

  /*
   * Closing mid-run parks it rather than ending it, so re-inserting the coin resumes the same
   * process. Through a ref on purpose: `game` changes every tick, and if it were a dependency
   * of `close` the keydown effect below would tear down and re-add its document listeners
   * several times a second.
   */
  const pauseRef = useRef(null);
  pauseRef.current = game.pause;
  const close = useCallback(() => {
    play('close');
    pauseRef.current?.();
    onClose?.();
  }, [onClose, play]);

  /*
   * Focus belongs to the board while the cabinet is up, and to nothing else: keys are read from
   * a ref so the listener is registered once per open rather than once per tick. Both of those
   * were wrong together before — the effect depended on `game`, so every tick re-ran its
   * cleanup, which called `restoreRef.current.focus()` and yanked focus back to the hero button,
   * and Space was then answered by that button instead of the game.
   */
  const gameRef = useRef(game);
  gameRef.current = game;
  const defRef = useRef(def);
  defRef.current = def;

  /*
   * After any control inside the dialog is used, focus goes back to the board. Without this the
   * Space bar belongs to whichever button you last pressed — so `space hard-drops` became
   * "press the pause button again", and a run paused itself into a stall two keys in. The board
   * is where the game is played, so it keeps the keyboard; the buttons still answer Enter.
   */
  const focusBoard = useCallback(() => {
    boardRef.current?.focus({ preventScroll: true });
  }, []);
  const grab = useCallback(
    (fn) => (e) => {
      fn?.(e);
      focusBoard();
    },
    [focusBoard]
  );

  useEffect(() => {
    if (!open) return undefined;
    restoreRef.current = document.activeElement;
    const t = window.setTimeout(() => boardRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(t);
      restoreRef.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      const panel = panelRef.current;
      const inside = panel?.contains(document.activeElement) ?? false;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === '1' || e.key === '2') {
        // the bay is a keyboard control too: swapping cartridges must not need a mouse
        e.preventDefault();
        setActive(GAMES[Number(e.key) - 1]?.id ?? GAMES[0].id);
        play('toggle');
        return;
      }
      const g = gameRef.current;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
        // Space is the activation key of any focused control *in this dialog*; it belongs to the
        // game everywhere else, including while focus is still on the button that opened it
        if (inside && document.activeElement?.tagName === 'BUTTON' && e.key !== 'Enter') return;
        e.preventDefault();
        // running: Space is the game's own key (snake pauses, blocks drop). Anywhere else it
        // feeds a coin in, which is also how a dead run is restarted and a paused one resumed.
        if (g.status === 'running') defRef.current.space(g);
        else g.start();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        g.start();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        g.restart();
        return;
      }
      const action = defRef.current.keys[key];
      if (action) {
        // the page behind is scroll-locked, but the caret would still wander
        e.preventDefault();
        defRef.current.act(action, g);
      }

      if (e.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter(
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

    const onKeyUp = (e) => {
      const g = gameRef.current;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const action = defRef.current.keyup[key];
      if (action) defRef.current.act(action, g);
    };

    document.addEventListener('keydown', onKey);
    // the soft drop is a hold, so it needs a keyup as well as a keydown
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, [open, close, play]);

  /* ------------------------------------------------------------------ music, on the game's cue
   *
   * A loop is asked for by status, never by a timer: while a run is live (`ready` invites you
   * in, `running` plays) the track runs; pausing, dying, swapping cartridges, closing the
   * cabinet or switching SND off each take it away between one eighth note and the next. The
   * engine also refuses when there has been no gesture yet, so this can never be autoplay.
   */
  const wanted = live && STARTED.includes(game.status) ? def.track : null;
  useEffect(() => {
    const on = music(wanted);
    setMusicOn(Boolean(on));
    return () => music(null);
  }, [music, wanted]);

  /* one retry if the first attempt was refused for want of a gesture, then it is on its own */
  useEffect(() => {
    if (!open || !wanted || musicOn || !enabled) return undefined;
    const t = window.setTimeout(() => setMusicOn(music(wanted)), 1200);
    return () => window.clearTimeout(t);
  }, [open, wanted, musicOn, enabled, music]);

  useEffect(() => {
    const canvas = boardRef.current;
    if (!canvas || !shown) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const draw = () => {
      const cssW = canvas.clientWidth || 1;
      const cssH = canvas.clientHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const needW = Math.max(1, Math.round(cssW * dpr));
      const needH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== needW || canvas.height !== needH) {
        canvas.width = needW;
        canvas.height = needH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cssW, cssH);
      def.draw(ctx, game, fit(cssW, cssH, def.cols, def.rows));
    };

    draw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro && panelRef.current) ro.observe(panelRef.current);
    window.addEventListener('resize', draw);
    return () => {
      ro?.disconnect?.();
      window.removeEventListener('resize', draw);
    };
  }, [game, shown, def]);

  if (!shown) return null;

  const headline = def.headline(game);
  const plate = def.plate(game);
  const track = TRACKS[def.track] ?? { label: 'no track', credit: '' };

  return (
    <motion.div
      className={`fixed inset-0 z-[120] flex items-end justify-center pt-[62px] sm:items-center sm:p-6${
        leaving ? ' pointer-events-none' : ''
      }`}
      initial={{ opacity: 0 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="absolute inset-0 bg-void/92"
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
        aria-label={`PX-ARCADE — ${def.name}, ${def.blurb}`}
        data-arcade=""
        data-game={def.id}
        data-status={game.status}
        data-score={game.score}
        data-hi={game.hi}
        data-music={musicOn ? 'playing' : 'off'}
        data-track={def.track}
        {...def.attrs(game)}
        className={cn(
          'relative flex max-h-[calc(100dvh_-_70px)] w-[min(96vw,760px)] flex-col overflow-x-hidden overflow-y-auto border-2 border-ember/60 bg-panel sm:max-h-[94vh] shadow-[0_0_0_1px_rgba(10,9,8,1),0_26px_0_-6px_rgba(194,74,18,.28)]'
        )}
        initial={{ y: 18, scale: 0.985 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.2, 0.9, 0.2, 1] }}
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-line bg-panel2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-[7px] w-[7px] shrink-0 bg-crimson" aria-hidden="true" />
            <span className="font-pixel text-[9px] uppercase tracking-[0.14em] text-cream">{def.name}</span>
            <span className="hidden font-mono text-[10px] text-smoke sm:inline">{def.path}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-gold">
              SCORE {String(game.score).padStart(4, '0')}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-smoke">
              HI {String(game.hi).padStart(4, '0')}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              onMouseEnter={() => setCursor('button')}
              onMouseLeave={() => setCursor('default')}
              aria-label="Close the arcade cabinet"
              className="grid h-6 w-6 place-items-center border border-line bg-panel font-mono text-[11px] text-ash transition-colors hover:border-ember hover:text-cream"
            >
              ✕
            </button>
          </div>
        </div>

        {/* the cartridge bay: one row, both slots, the loaded one lit. `1` and `2` do the same */}
        <div
          className="flex items-center gap-2 border-b border-line bg-coal px-3 py-1.5"
          role="group"
          aria-label="Cartridges"
        >
          {GAMES.map((c, i) => {
            const loaded = c.id === def.id;
            return (
              <SlotButton
                key={c.id}
                index={i}
                slotId={c.id}
                label={c.name}
                loaded={loaded}
                focusBoard={focusBoard}
                onPick={() => {
                  setActive(c.id);
                  play(loaded ? 'toggle' : 'insert');
                }}
              />
            );
          })}
          <span className="ml-auto hidden font-mono text-[9.5px] uppercase tracking-[0.14em] text-ash/70 sm:inline">
            {def.chip}
          </span>
        </div>

        <div className="relative flex items-center justify-center gap-0 bg-coal">
          <div className={def.boardClass}>
            <canvas
              ref={boardRef}
              tabIndex={0}
              /*
               * One source of truth for the shape: the well's aspect comes from the grid the rules
               * use, so the height cap and the width can never disagree, and `fit()` has nothing
               * left to letterbox. Both games' boards now fill the frame they are drawn in, at any
               * viewport — and when a short screen clamps the height, the width follows instead of
               * leaving a board floating in dead bezel.
               */
              style={{ aspectRatio: `${def.cols} / ${def.rows}` }}
              className={cn('block outline-none focus-visible:ring-2 focus-visible:ring-gold/70', def.canvasClass)}
              role="img"
              aria-label={def.boardLabel(game)}
            />
            {plate ? (
              /*
               * The overlay plate is a desktop thing, and there are two reasons it stops at `sm`.
               * Its width can only be a fraction of the canvas *box*, but `fit()` centres integer
               * cells inside that box, so on a narrow screen the box is wider than the well and a
               * plate that measures 95% of it spills past the drawn border on both sides. And the
               * status line under the board already carries `READY`/`insert coin — …`, so a phone
               * was showing the same sentence twice, one of them wrapped into a three-line stub.
               * Below `sm` the status line gets the gold treatment instead: one card, one sentence.
               */
              <div className="pointer-events-none absolute inset-0 hidden place-items-center px-4 sm:grid">
                <div data-plate="" className={cn('border-2 border-gold/70 bg-void/92 px-5 py-4 text-center', def.plateClass)}>
                  <p className="font-pixel text-[clamp(13px,2.6vw,20px)] uppercase tracking-[0.22em] text-gold">
                    {plate}
                  </p>
                  <p className="mt-2 font-mono text-[11px] leading-relaxed text-ash">
                    {game.status === 'ready' ? def.plateCopy : headline}
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {def.rail ? (
            <aside className="hidden w-[112px] shrink-0 flex-col gap-2 border-l-2 border-line bg-panel2/50 px-3 py-2 sm:flex">
              <RailTitle>next</RailTitle>
              <div className="flex flex-col gap-1.5">
                {game.next.map((id, i) => (
                  <Tetro key={`${id}${i}`} id={id} dim={i > 0} />
                ))}
              </div>
              <RailTitle>hold</RailTitle>
              {game.hold ? <Tetro id={game.hold} /> : <span className="font-mono text-[9px] text-smoke">empty</span>}
              <div className="mt-1 flex flex-col gap-1 border-t border-line pt-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-smoke">
                <span>
                  rows <b className="text-gold">{String(game.lines).padStart(2, '0')}</b>
                </span>
                <span>
                  level <b className="text-amber">{game.level}</b>
                </span>
                <span>
                  placed <b className="text-ash">{game.pieces}</b>
                </span>
              </div>
            </aside>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-line bg-panel2 px-3 py-3">
          <div
            data-plate=""
            className={cn(
              // the card ends where the card's own border does, and `sm:` hands the job back to
              // the overlay, so exactly one of the two is ever painted
              'min-w-0 flex-1 border-2 border-gold/60 bg-void/70 px-3 py-2 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0',
              plate ? '' : 'border-line/60 bg-panel/40'
            )}
          >
            <p role="status" aria-live="polite" className="min-w-0 font-mono text-[10.5px] text-smoke">
              {headline}
            </p>
            {def.rail ? (
              /* the rail is a desktop luxury, so on a phone its numbers move down here */
              <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-ash/70 sm:hidden">
                next {game.next.join(' ')} · hold {game.hold ?? '—'} · rows {game.lines} · lvl {game.level}
              </p>
            ) : null}
          </div>

          {/* nowrap on the primary label: two words breaking over two lines used to push the
              * pad onto its own row at 390px */}
          <div className="flex flex-wrap items-center justify-end gap-3">
            {/* touch controls — the board is playable with no keyboard at all */}
            <div className="grid grid-cols-3 grid-rows-2 gap-[3px]" role="group" aria-label={`Controls for ${def.name}`}>
              {def.pad.map((b) => (
                <PadButton key={b.label} def={def} spec={b} game={game} focusBoard={focusBoard} />
              ))}
            </div>

            {/*
             * One row, not a column with a tag under it: the stacked version put `RESET` and the
             * scoring chip underneath the primary button, where they collided at every width the
             * dialog can reach. The rule it now shares goes into the status line.
             */}
            <PixelButton
              variant={game.status === 'running' ? 'ghost' : 'primary'}
              onClick={grab(game.start)}
              cursor="button"
              className="!text-[10px] whitespace-nowrap"
            >
              {game.status === 'running' ? '▮▮ PAUSE' : game.status === 'paused' ? '▸ RESUME' : '▸ INSERT COIN'}
            </PixelButton>
            <button
              type="button"
              onClick={grab(game.restart)}
              onMouseEnter={() => setCursor('button')}
              onMouseLeave={() => setCursor('default')}
              aria-label="Reset the run"
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-smoke underline decoration-line underline-offset-4 transition-colors hover:text-amber"
            >
              reset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-coal px-3 py-2 font-mono text-[10px] text-smoke">
          <span>{def.footer}</span>
          {/*
           * A volume knob, on the cabinet, for the same reason real ones have one: the header's
           * SND chip is behind this dialog, and clicking through the backdrop ejects the cartridge.
           * Flipping it here is one click, and the loop starts on the gesture it arrives on.
           */}
          <button
            type="button"
            data-sound-cabinet=""
            onClick={toggle}
            onMouseEnter={() => setCursor('button')}
            onMouseLeave={() => setCursor('default')}
            aria-label={enabled ? 'Turn the cabinet sound off' : 'Turn the cabinet sound on'}
            aria-pressed={enabled}
            className={cn(
              'py-0.5 uppercase tracking-[0.1em] transition-colors',
              musicOn ? 'text-ash/70 hover:text-cream' : 'text-amber/90 underline decoration-line underline-offset-4 hover:text-gold'
            )}
          >
            {musicOn
              ? `♪ ${track.label} · ${track.credit}`
              : enabled
                ? '♪ silent — start a run'
                : '♪ sound off — click for music'}
          </button>
          <span className="text-ash/70">high scores stay on this device</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

function RailTitle({ children }) {
  return (
    <p className="font-pixel text-[7px] uppercase tracking-[0.18em] text-ash/70" aria-hidden="true">
      {children}
    </p>
  );
}

/** A tetromino drawn from the same shape table the rules use, so it cannot disagree. */
function Tetro({ id, cell = 8, dim = false }) {
  if (!PIECES.includes(id)) return null;
  const rows = shapeAt(id, 0);
  return (
    <div
      className="grid"
      style={{ gridTemplateColumns: `repeat(${rows.length}, ${cell}px)`, opacity: dim ? 0.62 : 1 }}
      aria-hidden="true"
    >
      {rows.flatMap((line, y) =>
        [...line].map((c, x) => (
          <span
            key={`${x}-${y}`}
            style={{
              width: cell,
              height: cell,
              background: c === 'O' ? PIECE_INK[id] : 'transparent',
              boxShadow: c === 'O' ? 'inset 0 0 0 1px rgba(10,9,8,0.75)' : 'none',
            }}
          />
        ))
      )}
    </div>
  );
}

function SlotButton({ index, slotId, label, loaded, onPick, focusBoard }) {
  const fx = useHoverFx('button', {
    clickSound: null,
    onClick: (e) => {
      onPick?.(e);
      focusBoard?.();
    },
  });
  return (
    <button
      type="button"
      data-slot={slotId}
      aria-pressed={loaded}
      aria-label={`${loaded ? 'Loaded' : 'Load'} cartridge ${index + 1}: ${label}`}
      {...fx}
      className={cn(
        'flex items-center gap-1.5 border px-2 py-1 font-pixel text-[7.5px] uppercase tracking-[0.14em] transition-colors',
        loaded
          ? 'border-gold/80 bg-gold/12 text-gold'
          : 'border-line bg-panel text-smoke hover:border-ember hover:text-cream'
      )}
    >
      <span aria-hidden="true">{loaded ? '▣' : '▢'}</span>
      {label}
    </button>
  );
}

function PadButton({ def, spec, game, focusBoard }) {
  /*
   * `useHoverFx` owns both the cue and the click, so the pad behaves like every other control
   * here — and keeps its handler, since that merge is a fix from an earlier round rather than a
   * style preference.
   */
  const fx = useHoverFx('button', {
    clickSound: 'toggle',
    onClick: () => {
      def.act(spec.action, game);
      focusBoard?.();
    },
  });
  return (
    <button
      type="button"
      aria-label={`${def.name}: ${spec.label}`}
      data-pad={spec.label}
      {...fx}
      className={cn(
        'grid h-[26px] min-h-[30px] min-w-[34px] place-items-center border border-line bg-panel font-mono text-[11px] text-ash transition-colors hover:border-ember hover:text-cream active:bg-ember/20',
        spec.className
      )}
    >
      {spec.glyph}
    </button>
  );
}
