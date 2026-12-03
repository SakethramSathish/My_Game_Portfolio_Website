import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The game inside the cabinet — see ArcadeCabinet.jsx for what it looks like and how it
 * is reached.
 *
 * Deliberately a grid and a tick rather than a physics loop: one cell per tick is exactly
 * reproducible, so the QA harness can read the head and the bait out of the DOM, steer with
 * real key presses, and assert that eating grew the snake. Anything smoother (sub-cell
 * interpolation, float velocity) could only be checked by eye.
 *
 * Nothing here runs until the cabinet is open: no interval, no rAF, no listener. A
 * background animation on a portfolio page is how an easter egg becomes a liability.
 */

export const COLS = 21;
export const ROWS = 15;

const START_MS = 152;
const MIN_MS = 96;
const RAMP_PER_BUG = 4; // every N bugs cleared the clock tightens once
const MAX_QUEUED_TURNS = 2;

const HI_KEY = 'pxl:arcade:hi';

const CENTER = { x: (COLS - 1) / 2, y: (ROWS - 1) / 2 };

function blankBoard(hiKey = HI_KEY) {
  const snake = [
    // three cells, heading right, so the first move is never a collision
    { x: CENTER.x - 1, y: CENTER.y },
    { x: CENTER.x - 2, y: CENTER.y },
    { x: CENTER.x - 3, y: CENTER.y },
  ];
  /*
   * The bait goes on the board with the snake. It used to appear only after the first
   * `advance`, which meant a fresh run had nothing to eat: `grows` was comparing against a
   * null food, so the process could never get longer than three cells. A harness that plays
   * the game — rather than opening it — found it in one run.
   */
  const cursor = Math.floor(Math.random() * COLS * ROWS);
  const placed = freeCell(snake, cursor);
  return {
    snake,
    dir: { x: 1, y: 0 },
    turns: [],
    status: 'ready',
    score: 0,
    bugs: 0,
    hi: readHi(hiKey),
    food: placed ? { x: placed.x, y: placed.y } : null,
    cursor: placed ? placed.next : cursor,
    cause: null,
    at: null,
  };
}

function readHi(key = HI_KEY) {
  try {
    const raw = localStorage.getItem(key);
    const n = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0; // storage blocked: the record is per-visit, which is fine
  }
}

function writeHi(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* ignore */
  }
}

/** First free cell after a cursor, advanced by a stride co-prime with the cell count. */
function freeCell(snake, from) {
  const taken = new Set(snake.map((s) => `${s.x},${s.y}`));
  let i = from;
  for (let n = 0; n < COLS * ROWS; n += 1) {
    i = (i + 7) % (COLS * ROWS);
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    if (!taken.has(`${x},${y}`)) return { x, y, next: i };
  }
  return null; // board full: the run is won
}

function advance(state) {
  if (state.status !== 'running') return state;
  const turns = state.turns ?? [];
  const dir = turns[0] ?? state.dir;
  const head = state.snake[0];
  const next = { x: head.x + dir.x, y: head.y + dir.y };

  const offBoard = next.x < 0 || next.y < 0 || next.x >= COLS || next.y >= ROWS;
  const grows = state.food && next.x === state.food.x && next.y === state.food.y;
  // the vacating tail cell is free on this same tick, so it only counts as a
  // collision on the tick where the snake is about to grow into it
  const body = grows ? state.snake : state.snake.slice(0, -1);
  const selfHit = body.some((s) => s.x === next.x && s.y === next.y);

  if (offBoard || selfHit) {
    return { ...state, dir, turns: [], status: 'dead', cause: offBoard ? 'wall' : 'self', at: next };
  }

  const snake = [next, ...body];
  if (!grows) return { ...state, dir, turns: turns.slice(1), snake };

  const score = state.score + 10;
  const bugs = state.bugs + 1;
  const placed = freeCell(snake, (state.cursor ?? 0) + 7);
  return {
    ...state,
    dir,
    turns: turns.slice(1),
    snake,
    score,
    bugs,
    hi: Math.max(state.hi, score),
    food: placed ? { x: placed.x, y: placed.y } : null,
    cursor: placed ? placed.next : state.cursor,
    status: placed ? 'running' : 'won',
  };
}

export function useSnake({ open, play, hiKey = HI_KEY }) {
  /* the record is per cartridge: the cabinet passes a key so SERP.EXE's high score and
   * BLOCKLINE's cannot overwrite each other */
  const [state, setState] = useState(() => blankBoard(hiKey));
  const playRef = useRef(play);
  playRef.current = play;

  const speed = Math.max(MIN_MS, START_MS - Math.floor(state.bugs / RAMP_PER_BUG) * 12);

  /* the tick exists only while a run is in progress */
  useEffect(() => {
    if (!open || state.status !== 'running') return undefined;
    const id = window.setInterval(() => setState((s) => advance(s)), speed);
    return () => window.clearInterval(id);
  }, [open, state.status, speed]);

  /* an open cabinet that loses the tab or the window stops, so nobody dies in the background */
  useEffect(() => {
    if (!open) return undefined;
    const park = () => setState((s) => (s.status === 'running' ? { ...s, status: 'paused', turns: [] } : s));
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

  /* a new record is announced from the hi value itself, once. It used to ride on a flag in
   * the state object read by an effect on every change, which re-fired the cue all run. */
  const prevHi = useRef(state.hi);
  useEffect(() => {
    if (state.hi > prevHi.current) playRef.current?.('success');
    prevHi.current = state.hi;
  }, [state.hi]);

  useEffect(() => {
    if (state.hi > readHi(hiKey)) writeHi(hiKey, state.hi);
  }, [state.hi, hiKey]);

  /* cues follow the transitions, not the state object */
  const prevStatus = useRef(state.status);
  useEffect(() => {
    if (prevStatus.current === state.status) return;
    const was = prevStatus.current;
    prevStatus.current = state.status;
    if (state.status === 'dead') playRef.current?.('die');
    if (state.status === 'won') playRef.current?.('fanfare');
    if (was === 'ready' && state.status === 'running') playRef.current?.('insert');
  }, [state.status]);

  const lastBugs = useRef(0);
  useEffect(() => {
    if (state.bugs > lastBugs.current) playRef.current?.('blip');
    lastBugs.current = state.bugs;
  }, [state.bugs]);

  /*
   * Turns are queued, not applied on the key press. Applying them immediately looked fine
   * until you tapped a corner twice inside one tick — up, then left, while heading right —
   * and the process reversed straight into its own neck. Two queued turns is enough to
   * follow a corner cleanly and still refuses a 180°.
   */
  const steer = useCallback((dx, dy) => {
    setState((s) => {
      if (s.status === 'dead' || s.status === 'won') return s;
      const turns = s.turns ?? [];
      const last = turns.length ? turns[turns.length - 1] : s.dir;
      if (last.x === -dx && last.y === -dy) return s;
      if (last.x === dx && last.y === dy) return s;
      if (turns.length >= MAX_QUEUED_TURNS) return s;
      const next = { ...s, turns: [...turns, { x: dx, y: dy }] };
      if (s.status === 'ready' || s.status === 'paused') return { ...next, status: 'running' };
      return next;
    });
  }, []);

  const start = useCallback(() => {
    setState((s) => {
      if (s.status === 'ready' || s.status === 'paused') return { ...s, status: 'running' };
      if (s.status === 'running') return { ...s, status: 'paused' };
      return { ...blankBoard(hiKey), status: 'running' };
    });
  }, [hiKey]);

  const restart = useCallback(() => {
    setState((s) => ({ ...blankBoard(hiKey), status: 'running', hi: Math.max(s.hi, readHi(hiKey)) }));
  }, [hiKey]);

  const pause = useCallback(() => {
    setState((s) => (s.status === 'running' ? { ...s, status: 'paused', turns: [] } : s));
  }, []);

  return {
    ...state,
    speed,
    cols: COLS,
    rows: ROWS,
    steer,
    start,
    restart,
    pause,
  };
}
