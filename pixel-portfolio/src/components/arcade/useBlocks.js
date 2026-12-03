import { useCallback, useEffect, useRef, useState } from 'react';
import {
  COLS,
  ROWS,
  bag,
  clearLines,
  dropRow,
  emptyBoard,
  fits,
  levelFor,
  lineScore,
  merge,
  PREVIEW,
  rng,
  spawnFor,
  tryRotate,
} from './blockRules.mjs';

/**
 * The second cartridge in the cabinet: a falling-block debug process, `BLOCKLINE`.
 *
 * Same framing as SERP.EXE — you are babysitting something that runs in a kernel, and the
 * stack overflowing is what ends the run.
 *
 * The rules live in `blockRules.mjs` (pure, node-testable); this file owns only the clock,
 * the record, the cues and the input contract, which is the part that has to be exercised in
 * a browser. Like `useSnake`, nothing here runs unless the cabinet is open and a run is in
 * progress: no interval, no rAF, no listener.
 *
 * A tick moves a piece one row or locks it, which is exactly reproducible — and it needs one
 * concession to be playable: `MAX_GROUND_TICKS` of grace, so sliding a piece under a ledge
 * still works. Without it a piece that touches down mid-slide vanishes on the spot, which is
 * the difference between a retro mode and a coin-op rug pull.
 */

const START_MS = 600;
const MIN_MS = 190;
const MS_PER_LEVEL = 42;
const SOFT_MS = 46;
const MAX_GROUND_TICKS = 3;
export const SEED_KEY = 'pxl:arcade:seed'; // optional replay/QA switch, documented in the README

function makeRand() {
  let seed = null;
  try {
    const raw = localStorage.getItem(SEED_KEY);
    if (raw !== null) {
      const n = Number.parseInt(raw, 10);
      if (Number.isFinite(n)) seed = n;
    }
  } catch {
    /* storage blocked — a random run is still a run */
  }
  return rng(seed === null ? (Date.now() ^ (Math.random() * 0xffffff)) >>> 0 : seed);
}

/**
 * Take the head of the queue and keep the preview full. Bags are added whole, so a piece can
 * never be dealt twice out of one bag and a drought is impossible.
 */
function consume(rand, queue = [], want = PREVIEW) {
  const q = queue.slice();
  // fill before the shift: a fresh board has an empty queue, and taking its head first
  // handed `undefined` to spawnFor — the very first tick of the very first run threw
  while (q.length <= want) q.push(...bag(rand));
  const id = q.shift();
  return { id, queue: q };
}

function blankBoard(rand = makeRand()) {
  const { id, queue } = consume(rand);
  return {
    board: emptyBoard(),
    piece: spawnFor(id),
    queue,
    hold: null,
    canHold: true,
    status: 'ready',
    score: 0,
    lines: 0,
    level: 1,
    pieces: 0,
    cleared: 0,
    soft: false,
    dropped: 0,
    ground: 0,
    cause: null,
    at: null,
    rand,
  };
}

function readHi(key) {
  try {
    const raw = localStorage.getItem(key);
    const n = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeHi(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* ignore */
  }
}

/**
 * Set the piece down, score the rows it completed, deal the next one. `lock` and `advance` are
 * the two pure reducers of this game and both are exported for `scripts/blockrules.mjs`, which
 * drives thousands of pieces through them in node; neither is part of what the cabinet calls. `hi` is folded in here
 * as well as in `edit`, because a line cleared by plain gravity never passes through an input
 * handler and the record would otherwise only move on key presses.
 */
export function lock(state) {
  const merged = merge(state.board, state.piece.id, state.piece.turns, state.piece.x, state.piece.y);
  const { board, cleared } = clearLines(merged);
  const lines = state.lines + cleared;
  const score = state.score + lineScore(cleared, state.level) + (state.dropped ?? 0);
  const { id, queue } = consume(state.rand, state.queue);
  const piece = spawnFor(id);
  const dead = !fits(board, piece.id, piece.turns, piece.x, piece.y);
  return {
    ...state,
    board,
    piece,
    queue,
    canHold: true,
    soft: false,
    dropped: 0,
    ground: 0,
    score,
    hi: Math.max(state.hi, score),
    lines,
    level: levelFor(lines),
    pieces: state.pieces + 1,
    cleared,
    status: dead ? 'dead' : 'running',
    cause: dead ? 'stack' : null,
    at: dead ? { x: piece.x, y: piece.y } : null,
  };
}

/** One tick of gravity: fall a row, spend a unit of grace, or lock. */
export function advance(state) {
  if (state.status !== 'running') return state;
  const { piece } = state;
  if (fits(state.board, piece.id, piece.turns, piece.x, piece.y + 1)) {
    return {
      ...state,
      piece: { ...piece, y: piece.y + 1 },
      ground: 0,
      dropped: state.soft ? (state.dropped ?? 0) + 1 : state.dropped ?? 0,
    };
  }
  const ground = (state.ground ?? 0) + 1;
  if (ground < MAX_GROUND_TICKS) return { ...state, ground, dropped: state.dropped ?? 0 };
  return lock(state);
}

export function useBlocks({ open, play, hiKey = 'pxl:arcade:hi:blocks' }) {
  const [state, setState] = useState(() => ({ ...blankBoard(), hi: readHi(hiKey) }));
  const playRef = useRef(play);
  playRef.current = play;

  const fall = Math.max(MIN_MS, START_MS - (state.level - 1) * MS_PER_LEVEL);
  const tickMs = state.soft && state.status === 'running' ? Math.min(fall, SOFT_MS) : fall;

  /* the tick exists only while a run is in progress */
  useEffect(() => {
    if (!open || state.status !== 'running') return undefined;
    const id = window.setInterval(() => setState((s) => advance(s)), tickMs);
    return () => window.clearInterval(id);
  }, [open, state.status, tickMs]);

  /* an open cabinet that loses the tab stops, so nobody tops out in the background */
  useEffect(() => {
    if (!open) return undefined;
    const park = () => setState((s) => (s.status === 'running' ? { ...s, status: 'paused', soft: false } : s));
    const onVis = () => {
      if (document.hidden) park();
    };
    window.addEventListener('blur', park);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', park);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [open]);

  /*
   * Cues follow the transitions, never a flag read by an effect that fires on every render —
   * useSnake documents the bug that cost a run's worth of noise.
   */
  const prevHi = useRef(state.hi);
  useEffect(() => {
    if (state.hi > prevHi.current) playRef.current?.('success');
    prevHi.current = state.hi;
  }, [state.hi]);

  useEffect(() => {
    if (state.hi > readHi(hiKey)) writeHi(hiKey, state.hi);
  }, [state.hi, hiKey]);

  const prevStatus = useRef(state.status);
  useEffect(() => {
    if (prevStatus.current === state.status) return;
    const was = prevStatus.current;
    prevStatus.current = state.status;
    if (state.status === 'dead') playRef.current?.('die');
    if (was === 'ready' && state.status === 'running') playRef.current?.('insert');
  }, [state.status]);

  const prevLines = useRef(0);
  useEffect(() => {
    if (state.lines > prevLines.current) playRef.current?.(state.cleared >= 4 ? 'fanfare' : 'blip');
    prevLines.current = state.lines;
  }, [state.lines, state.cleared]);

  /*
   * Every input starts a `ready` or `paused` run, so the board never swallows a key that
   * meant "let me play". Returning the same object means "nothing moved", and then the status
   * stays exactly where it was — a blocked move should not cost you the run you have not started.
   */
  const edit = useCallback((fn) => {
    setState((s) => {
      if (s.status === 'dead') return s;
      const running = s.status === 'running' ? s : { ...s, status: 'running' };
      const next = fn(running);
      if (next === running) return s;
      return { ...next, hi: Math.max(next.hi, next.score) };
    });
  }, []);

  const move = useCallback(
    (dx) => {
      edit((s) => {
        if (!fits(s.board, s.piece.id, s.piece.turns, s.piece.x + dx, s.piece.y)) return s;
        // sliding while grounded spends the grace again, which is what makes it usable
        return { ...s, piece: { ...s.piece, x: s.piece.x + dx }, ground: 0 };
      });
    },
    [edit]
  );

  const rotate = useCallback(
    (dir) => {
      edit((s) => {
        const kicked = tryRotate(s.board, s.piece, dir);
        return kicked ? { ...s, piece: kicked, ground: 0 } : s;
      });
    },
    [edit]
  );

  const hardDrop = useCallback(() => {
    edit((s) => {
      const y = dropRow(s.board, s.piece.id, s.piece.turns, s.piece.x, s.piece.y);
      const cost = (y - s.piece.y) * 2;
      return lock({ ...s, piece: { ...s.piece, y }, score: s.score + cost, dropped: s.dropped ?? 0 });
    });
    playRef.current?.('click');
  }, [edit]);

  /* one row at a time, for the pad on a phone: a tap is a step, holding ArrowDown is a drop */
  const stepDown = useCallback(() => {
    edit((s) =>
      fits(s.board, s.piece.id, s.piece.turns, s.piece.x, s.piece.y + 1)
        ? { ...s, piece: { ...s.piece, y: s.piece.y + 1 }, dropped: (s.dropped ?? 0) + 1, ground: 0 }
        : lock(s)
    );
  }, [edit]);

  const setSoft = useCallback((on) => {
    setState((s) => (s.status === 'running' && s.soft !== Boolean(on) ? { ...s, soft: Boolean(on) } : s));
  }, []);

  const holdSwap = useCallback(() => {
    edit((s) => {
      if (!s.canHold) return s;
      const store = s.hold ?? s.piece.id;
      if (!s.hold) {
        const { id, queue } = consume(s.rand, s.queue);
        return { ...s, hold: store, piece: spawnFor(id), queue, canHold: false };
      }
      return { ...s, hold: store, piece: spawnFor(s.hold), canHold: false };
    });
    playRef.current?.('toggle');
  }, [edit]);

  const start = useCallback(() => {
    setState((s) => {
      if (s.status === 'ready' || s.status === 'paused') return { ...s, status: 'running' };
      if (s.status === 'running') return { ...s, status: 'paused', soft: false };
      return { ...blankBoard(), status: 'running', hi: s.hi };
    });
  }, []);

  const restart = useCallback(() => {
    setState((s) => ({ ...blankBoard(), status: 'running', hi: s.hi }));
  }, []);

  const pause = useCallback(() => {
    setState((s) => (s.status === 'running' ? { ...s, status: 'paused', soft: false } : s));
  }, []);

  return {
    ...state,
    cols: COLS,
    rows: ROWS,
    speed: tickMs,
    next: state.queue.slice(0, PREVIEW),
    ghostY: dropRow(state.board, state.piece.id, state.piece.turns, state.piece.x, state.piece.y),
    move,
    rotate,
    hardDrop,
    stepDown,
    setSoft,
    holdSwap,
    start,
    restart,
    pause,
  };
}
