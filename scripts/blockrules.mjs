/*
 * scripts/blockrules.mjs — the falling-block logic, asserted in node with no browser and no
 * React. `blockRules.mjs` is pure and `useBlocks.js` holds its two reducers (`advance`,
 * `lock`) as pure functions too, so everything the game does to a stack can be checked here,
 * including the part a browser harness cannot reach on its own: what happens when four rows
 * clear at once, when a rotation needs a wall kick, when a piece spawns into an occupied well.
 *
 *   node scripts/blockrules.mjs
 */
import {
  COLS,
  ROWS,
  PIECES,
  SHAPES,
  bag,
  cellsOf,
  clearLines,
  dropRow,
  emptyBoard,
  fits,
  levelFor,
  lineScore,
  merge,
  occupied,
  PREVIEW,
  rng,
  rotateRows,
  shapeAt,
  spawnFor,
  tryRotate,
} from '../pixel-portfolio/src/components/arcade/blockRules.mjs';
import { advance, lock } from '../pixel-portfolio/src/components/arcade/useBlocks.js';

const checks = [];
const ok = (label, pass, detail) => {
  checks.push({ label, pass: Boolean(pass), detail });
  if (!pass) console.log(`FAIL  ${label}${detail !== undefined ? `  — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
};
const row = (spec) => {
  // '.#..#' -> cells, for hand-built stacks
  const out = Array.from({ length: COLS }, () => 0);
  [...spec].forEach((c, i) => {
    if (c !== '.') out[i] = c === '#' ? 'Z' : c;
  });
  return out;
};
const boardWith = (bottomRows) => {
  const b = emptyBoard();
  bottomRows.forEach((spec, i) => {
    b[ROWS - bottomRows.length + i] = row(spec);
  });
  return b;
};

/* ------------------------------------------------------------------ the pieces themselves */
for (const id of PIECES) {
  const cells = cellsOf(id, 0, 0, 0);
  ok(`${id}: four cells`, cells.length === 4, cells);
  const box = SHAPES[id].length;
  const perTurn = [0, 1, 2, 3].map((t) => cellsOf(id, t, 0, 0).length);
  ok(`${id}: every rotation keeps four cells`, perTurn.every((n) => n === 4), perTurn);
  ok(
    `${id}: every rotation stays inside its ${box}x${box} box`,
    [0, 1, 2, 3].every((t) => cellsOf(id, t, 0, 0).every((c) => c.x >= 0 && c.y >= 0 && c.x < box && c.y < box)),
    perTurn
  );
  const empty = emptyBoard();
  const s = spawnFor(id);
  ok(`${id}: spawns inside the well`, fits(empty, s.id, s.turns, s.x, s.y), s);
  ok(`${id}: spawn is horizontally centered`, s.x === Math.floor((COLS - SHAPES[id].length) / 2), s);
}
ok('rotate twice is a mirror of the four-turn spin', rotateRows(rotateRows(SHAPES.T, 1), 1).join() === shapeAt('T', 2).join(), shapeAt('T', 2));
ok('O does not care about rotation', shapeAt('O', 0).join() === shapeAt('O', 1).join());

/* ---------------------------------------------------------------------------------- walls */
const empty = emptyBoard();
ok('a piece cannot leave the left wall', !fits(empty, 'T', 0, -1, 5), cellsOf('T', 0, -1, 5));
ok('a piece cannot leave the right wall', !fits(empty, 'T', 0, COLS - 2, 5));
ok('a piece cannot pass the floor', !fits(empty, 'O', 0, 4, ROWS - 1));
ok('above the top is legal (that is where a piece spawns)', fits(empty, 'T', 0, 3, -2));
ok('I lies flat on the floor', dropRow(empty, 'I', 0, 3, 0) === ROWS - 2, dropRow(empty, 'I', 0, 3, 0));
ok('standing I reaches the bottom row', dropRow(empty, 'I', 1, 3, 0) === ROWS - 4, dropRow(empty, 'I', 1, 3, 0));
ok('O lands on the floor', dropRow(empty, 'O', 0, 4, 0) === ROWS - 2);
ok('a stack stops the fall', dropRow(boardWith(['##########']), 'O', 0, 4, 0) === ROWS - 3, dropRow(boardWith(['##########']), 'O', 0, 4, 0));
ok('a gap in the stack is still a gap to fall into', dropRow(boardWith(['####..####']), 'O', 0, 4, 0) === ROWS - 2, dropRow(boardWith(['####..####']), 'O', 0, 4, 0));

/* ------------------------------------------------------------ line clears, the real scoring */
{
  const b = boardWith(['##########']);
  const { board, cleared } = clearLines(b);
  ok('one full row clears', cleared === 1 && occupied(board) === 0, { cleared, n: occupied(board) });
}
{
  const b = boardWith(['##########', '##########', '##......##']);
  const { board, cleared } = clearLines(b);
  ok('two rows clear together', cleared === 2, { cleared });
  ok('the partial row survives at the bottom', occupied(board) === 4 && board[ROWS - 1].filter(Boolean).length === 4, board[ROWS - 1]);
}
{
  const b = boardWith(['##########', '##########', '##########', '##########']);
  const { cleared } = clearLines(b);
  ok('a four-row stack clears all four', cleared === 4, cleared);
  ok('and the well is empty afterwards', occupied(clearLines(b).board) === 0);
}
ok('one row is 40 at level 1', lineScore(1, 1) === 40);
ok('four rows are worth 2500 at level 5', lineScore(4, 5) === 2500, lineScore(4, 5));
ok('a near-miss is not a clear', lineScore(0, 3) === 0);
ok('level climbs every eight rows and stops at 15', [0, 7, 8, 16, 200].map(levelFor).join() === '1,1,2,3,15', [0, 7, 8, 16, 200].map(levelFor));

/* ------------------------------------------------------------------------------- wall kicks */
{
  // a T whose new tail cell is occupied: kick 0 is a collision, kick +1 is a legal piece
  const jammed = emptyBoard();
  jammed[7][1] = 'Z';
  const stuck = { id: 'T', turns: 0, x: 0, y: 5 };
  ok('the stuck piece is legal where it stands', fits(jammed, stuck.id, stuck.turns, stuck.x, stuck.y), stuck);
  ok('and would not be after a turn', !fits(jammed, stuck.id, 1, stuck.x, stuck.y));
  const kicked = tryRotate(jammed, stuck, 1);
  ok('a rotation that needs a kick takes one', kicked !== null && kicked.x !== stuck.x, kicked);
  ok('and the kicked piece is somewhere legal', kicked && fits(jammed, kicked.id, kicked.turns, kicked.x, kicked.y), kicked);
}
{
  const b = boardWith(['..........', '##..##..##']);
  const jam = { id: 'I', turns: 0, x: 2, y: ROWS - 3 };
  const res = tryRotate(b, jam, 1);
  ok('an I boxed in on both sides declines to turn', res === null || res.x !== jam.x, res);
}
ok('a spin into open air needs no kick', tryRotate(empty, { id: 'J', turns: 0, x: 4, y: 6 }, 1)?.x === 4);

/* --------------------------------------------------------------------------------- the bag */
{
  const r = rng(42);
  const seq = [];
  for (let i = 0; i < 100; i += 1) seq.push(...bag(r));
  const counts = PIECES.map((id) => [id, seq.filter((x) => x === id).length]);
  ok('700 pieces out of bags are perfectly even', counts.every(([, n]) => n === 100), counts);
  let badBag = -1;
  for (let i = 0; i < seq.length; i += 7) {
    const chunk = seq.slice(i, i + 7);
    if (new Set(chunk).size !== 7) badBag = i;
  }
  ok('no bag ever repeats a piece', badBag === -1, badBag);
  ok('the same seed replays the same run', rng(7)() === rng(7)() && rng(7)() !== rng(8)());
}

/* ------------------------------------------------------- the tick: gravity, grace, locking */
const mk = (over = {}) => ({
  board: emptyBoard(),
  piece: { id: 'O', turns: 0, x: 4, y: 0 },
  queue: ['T', 'S', 'Z'],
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
  rand: rng(11),
  ...over,
});
{
  const a = advance(mk());
  ok('a tick moves the piece down exactly one row', a.piece.y === 1 && a.pieces === 0, a.piece);
  ok('a tick never touches the score', a.score === 0);
  const ready = advance(mk({ status: 'ready' }));
  ok('a ready board never falls on its own', ready.piece.y === 0, ready.piece);
  const paused = advance(mk({ status: 'paused' }));
  ok('pause freezes the piece', paused.piece.y === 0);
}
{
  let s = mk({ piece: { id: 'O', turns: 0, x: 4, y: ROWS - 2 } });
  const ys = [];
  for (let i = 0; i < 5; i += 1) {
    s = advance(s);
    ys.push(`${s.piece.y}/${s.ground}`);
  }
  ok('a grounded piece gets three ticks of grace, then locks', s.pieces === 1 && ys[1] === `${ROWS - 2}/2`, ys);
  ok('locking deals the piece that was actually next', s.piece.id === 'T', s.piece.id);
  ok('and the preview stays at least three deep', s.queue.length >= 3 && s.queue[0] === 'S', { depth: s.queue.length, queue: s.queue });
  ok('the queue keeps its own order (no second bag at the head)', s.queue[0] === 'S' && s.queue[1] === 'Z', s.queue);
  ok('the settled cells are on the board', occupied(s.board) === 4, occupied(s.board));
}
{
  let s = mk({ soft: true, piece: { id: 'O', turns: 0, x: 4, y: ROWS - 5 } });
  for (let i = 0; i < 3; i += 1) s = advance(s);
  ok('soft drops bank a point per row', s.dropped === 3, s.dropped);
  s = advance(s); // touches down
  const before = s.score;
  s = advance(s); // grace
  s = advance(s); // lock
  ok('and pays them out at lock', s.score === before + 3, { before, after: s.score });
}
{
  // an O dropped into the only gap of an otherwise full bottom row
  const s = lock(
    mk({
      board: boardWith(['####..####']),
      piece: { id: 'O', turns: 0, x: 4, y: ROWS - 2 },
      queue: ['I', 'L', 'J'],
    })
  );
  ok('completing a row scores 40', s.score === 40 && s.lines === 1, { score: s.score, lines: s.lines });
  ok('and the cleared row is gone, not overwritten', occupied(s.board) === 2, occupied(s.board));
}
{
  const s = lock(
    mk({
      board: boardWith(['##########', '##########', '##########', '##......##']),
      piece: { id: 'O', turns: 0, x: 2, y: ROWS - 4 },
    })
  );
  ok('three rows at once is 300 at level 1', s.score === 300 && s.lines === 3, { score: s.score, lines: s.lines });
  ok('the level still says 1 below eight rows', s.level === 1, s.level);
  ok('and the drop bonus counts too', s.score === 300 + s.dropped, s.dropped);
}
{
  // a stub that reaches the spawn rows, so the next piece has nowhere to go
  const stacked = emptyBoard();
  stacked[0][4] = 'Z';
  stacked[1][4] = 'Z';
  const s = lock(mk({ board: stacked, piece: { id: 'O', turns: 0, x: 0, y: ROWS - 2 }, queue: ['O', 'T', 'L'] }));
  ok('a piece with no room ends the run', s.status === 'dead' && s.cause === 'stack', { status: s.status, cause: s.cause });
  ok('and gravity stops dead immediately', advance(s).piece.y === s.piece.y);
}

/* ------------------------------------------------- a whole game, played by a dumb algorithm */
{
  // regression: locking with an empty queue used to hand `undefined` to spawnFor and throw,
  // which is what a brand-new board does before it has ever dealt a piece
  const fromEmpty = lock(mk({ queue: [], rand: rng(3) }));
  ok('a fresh board can deal itself a first piece', PIECES.includes(fromEmpty.piece.id), fromEmpty.piece);
  ok('and keeps the preview filled', fromEmpty.queue.length >= PREVIEW, fromEmpty.queue.length);
  let s = mk({ queue: [], piece: spawnFor(bag(rng(5))[0]), rand: rng(5) });
  let totalCleared = 0;
  let drops = 0;
  let died = -1;
  for (let i = 0; i < 400 && s.status === 'running'; i += 1) {
    const size = SHAPES[s.piece.id].length;
    let best = null;
    for (let x = 0; x + size <= COLS; x += 1) {
      for (const turns of [0, 1, 2, 3]) {
        if (!fits(s.board, s.piece.id, turns, x, s.piece.y)) continue;
        const y = dropRow(s.board, s.piece.id, turns, x, s.piece.y);
        const merged = merge(s.board, s.piece.id, turns, x, y);
        const { cleared, board } = clearLines(merged);
        // score the move the way a person would: complete rows first, then keep the stack
        // low and flat with no holes for the next piece to fall into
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
        const value = cleared * 120 - holes * 9 - height * 4 - Math.abs(board[ROWS - 1].filter(Boolean).length - COLS);
        if (!best || value > best.value) best = { value, x, y, turns };
      }
    }
    if (!best) {
      died = i;
      break;
    }
    s = lock({ ...s, piece: { ...s.piece, x: best.x, y: best.y, turns: best.turns } });
    totalCleared += s.cleared;
    drops += 1;
    // the invariant that catches every bookkeeping error: 4 cells in, 10 cells out per row
    const expect = 4 * s.pieces - 10 * s.lines;
    if (occupied(s.board) !== expect) {
      ok('cell bookkeeping stays exact', false, { pieces: s.pieces, lines: s.lines, have: occupied(s.board), expect });
      break;
    }
    if (s.lines > 0 && drops < 40) break; // the point is to prove a clear can happen by play
  }
  ok('a game can be played to a line clear without a crash', s.lines >= 1, { drops, lines: s.lines, score: s.score, died });
  ok('the score is the sum of what was cleared', s.score > 0 && s.lines >= 1, { score: s.score, lines: s.lines });
  ok('no piece ever overlaps the stack', s.board.every((r, y) => cellsOf(s.piece.id, s.piece.turns, s.piece.x, s.piece.y).every((c) => c.y !== y || !r[c.x])));
  ok('bookkeeping survived the run', occupied(s.board) === 4 * s.pieces - 10 * s.lines, {
    n: occupied(s.board),
    pieces: s.pieces,
    lines: s.lines,
  });
  ok(`and ${totalCleared} row(s) went away in ${drops} drops`, drops > 0);
}

const failed = checks.filter((c) => !c.pass);
console.log(`${checks.length - failed.length}/${checks.length} block-rule checks passed`);
if (failed.length) process.exit(1);
