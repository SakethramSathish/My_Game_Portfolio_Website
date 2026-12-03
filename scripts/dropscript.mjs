/*
 * scripts/dropscript.mjs — generates the scripted key presses `arcade.mjs` uses to clear a real
 * line in BLOCKLINE.
 *
 * A falling-block game deals from a shuffled 7-bag, so a browser test either hopes for a
 * friendly queue or pins it. The game reads the optional `pxl:arcade:seed` entry in localStorage
 * for exactly that: with the same seed the same pieces arrive in the same order, so the harness
 * can press keys and *know* what should happen. This file searches for a seed whose queue can be
 * completed into a row within a handful of pieces, verifies the plan against every amount of
 * gravity a slow machine might have already applied, and prints the plan to paste into arcade.mjs.
 *
 *   node scripts/dropscript.mjs
 */
import {
  COLS,
  ROWS,
  SHAPES,
  bag,
  clearLines,
  dropRow,
  emptyBoard,
  fits,
  merge,
  rng,
  spawnFor,
} from '../pixel-portfolio/src/components/arcade/blockRules.mjs';
import { lock } from '../pixel-portfolio/src/components/arcade/useBlocks.js';

const mk = (rand, piece, board = emptyBoard(), queue = []) => ({
  board,
  piece,
  queue,
  hold: null,
  canHold: true,
  status: 'running',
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
  hi: 0,
  rand,
});

/**
 * The same opening deal the hook makes: fill with whole bags until the preview is deep enough,
 * then take the head. Getting this wrong would plan a game the app never plays, which is why the
 * plan is always verified through the hook's own `lock` below rather than a second copy of it.
 */
function dealFirst(rand) {
  const queue = [];
  while (queue.length <= 3) queue.push(...bag(rand));
  return mk(rand, spawnFor(queue.shift()), emptyBoard(), queue);
}

/** The app's own one-move-ahead valuation: rows first, then low and flat, no holes. */
function bestMove(state) {
  const size = SHAPES[state.piece.id].length;
  let best = null;
  for (let x = 0; x + size <= COLS; x += 1) {
    for (let turns = 0; turns < 4; turns += 1) {
      if (!fits(state.board, state.piece.id, turns, x, 0)) continue;
      const y = dropRow(state.board, state.piece.id, turns, x, state.piece.y);
      const merged = merge(state.board, state.piece.id, turns, x, y);
      const { board, cleared } = clearLines(merged);
      let holes = 0;
      let height = 0;
      for (let ry = 0; ry < ROWS; ry += 1) {
        let seen = false;
        for (let cx = 0; cx < COLS; cx += 1) {
          if (board[ry][cx]) seen = true;
          else if (seen) holes += 1;
        }
        if (seen && !height) height = ROWS - ry;
      }
      const value = cleared * 200 - holes * 12 - height * 6;
      if (!best || value > best.value) best = { value, x, turns, cleared };
    }
  }
  return best;
}

/**
 * Replay the plan with `k` rows of gravity already spent before the sideways move — what a slow
 * frame would do. The slide and the turn must both be legal at that row and the piece then snaps
 * down from there, so the outcome cannot depend on how fast the machine underneath it is.
 */
function runPlan(seed, plan, k) {
  const rand = rng(seed);
  let s = dealFirst(rand);
  const got = [];
  for (const step of plan) {
    if (s.status !== 'running') return { ok: false, why: 'died', got };
    if (s.piece.id !== step.id) return { ok: false, why: `wanted ${step.id} got ${s.piece.id}`, got };
    // where gravity has carried it by the time the keys arrive (0 on a fast machine)
    const rest = Math.min(s.piece.y + k, dropRow(s.board, s.piece.id, s.piece.turns, s.piece.x, s.piece.y));
    if (!fits(s.board, s.piece.id, s.piece.turns, step.x, rest)) return { ok: false, why: 'move blocked', got };
    if (!fits(s.board, s.piece.id, step.turns, step.x, rest)) return { ok: false, why: 'turn blocked', got };
    // and the hard drop snaps it down from there, exactly as the app's `hardDrop` does
    const y = dropRow(s.board, s.piece.id, step.turns, step.x, rest);
    s = lock({ ...s, piece: { ...s.piece, x: step.x, y, turns: step.turns } });
    got.push({ id: s.piece.id, lines: s.lines, score: s.score, cleared: s.cleared });
  }
  return { ok: s.status !== 'dead', lines: s.lines, score: s.score, hi: s.hi, got, status: s.status };
}

function planFor(seed) {
  const rand = rng(seed);
  let s = dealFirst(rand);
  const plan = [];
  for (let i = 0; i < 8 && s.status === 'running'; i += 1) {
    const move = bestMove(s);
    if (!move) break;
    plan.push({ id: s.piece.id, x: move.x, turns: move.turns });
    const y = dropRow(s.board, s.piece.id, move.turns, move.x, s.piece.y);
    s = lock({ ...s, piece: { ...s.piece, x: move.x, y, turns: move.turns } });
    if (s.lines >= 1) break;
  }
  return s.lines >= 1 && s.status !== 'dead' ? plan : null;
}

const found = [];
for (let seed = 1; seed <= 600 && found.length < 8; seed += 1) {
  const plan = planFor(seed);
  if (!plan) continue;
  const base = runPlan(seed, plan, 0);
  const robust = [0, 1, 2, 3, 4].every((k) => {
    const r = runPlan(seed, plan, k);
    return r.ok && r.lines >= 1;
  });
  found.push({ seed, pieces: plan.length, lines: base.lines, score: base.score, robust, plan });
}

for (const f of found.filter((x) => x.robust).sort((a, b) => a.pieces - b.pieces).slice(0, 3)) {
  console.log(`seed ${f.seed}  pieces ${f.pieces}  lines ${f.lines}  score ${f.score}  robust ${f.robust}`);
  console.log(`  ${JSON.stringify(f.plan.map((p) => ({ id: p.id, x: p.x, turns: p.turns })))}`);
}
if (!found.some((f) => f.robust)) {
  console.log('no robust seed found; candidates:', JSON.stringify(found.slice(0, 3), null, 1));
}
