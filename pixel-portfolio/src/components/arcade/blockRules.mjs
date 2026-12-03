/**
 * The falling-block logic for `BLOCKLINE`, kept in a plain .mjs module with no React and no
 * DOM so that `scripts/blockrules.mjs` can exercise it directly — line clears, wall kicks,
 * top-outs — while the browser harness only has to prove that key presses move the piece.
 *
 * The rules are the familiar ones, deliberately simplified where "fun" and "reproducible"
 * disagree: a 7-bag randomizer (so a drought cannot strand you), integer grid, no lock-delay
 * dance, and gravity that only ever moves one row per tick. Rotation uses transpose-then-
 * reverse on the shape matrix plus a five-offset wall kick, which is enough to turn I next to
 * a wall without the farcical kicks a real guideline needs.
 */

export const COLS = 10;
export const ROWS = 18;

/** `O` is a filled cell, `.` empty. The box size also decides the spawn offset. */
export const SHAPES = {
  I: ['....', 'OOOO', '....', '....'],
  O: ['OO', 'OO'],
  T: ['.O.', 'OOO', '...'],
  S: ['.OO', 'OO.', '...'],
  Z: ['OO.', '.OO', '...'],
  J: ['O..', 'OOO', '...'],
  L: ['..O', 'OOO', '...'],
};

export const PIECES = Object.keys(SHAPES);

/** How many upcoming pieces the cabinet shows. Part of the rules because the queue keeps this many. */
export const PREVIEW = 3;

/** Rotate a square matrix of rows. `dir` -1 counter-clockwise, +1 clockwise. */
export function rotateRows(rows, dir = 1) {
  const n = rows.length;
  const out = [];
  for (let y = 0; y < n; y += 1) {
    let line = '';
    for (let x = 0; x < n; x += 1) {
      line += dir > 0 ? rows[n - 1 - x][y] : rows[x][n - 1 - y];
    }
    out.push(line);
  }
  return out;
}

const spinCache = new Map();
/** `rows` of a piece after `turns` quarter-turns, memoized: there are only 28 of them. */
export function shapeAt(id, turns = 0) {
  const t = ((turns % 4) + 4) % 4;
  const key = `${id}${t}`;
  if (!spinCache.has(key)) {
    let rows = SHAPES[id];
    for (let i = 0; i < t; i += 1) rows = rotateRows(rows, 1);
    spinCache.set(key, rows);
  }
  return spinCache.get(key);
}

/** Filled cells of a piece in its box, as { x, y } in board space. */
export function cellsOf(id, turns, x, y) {
  const out = [];
  const rows = shapeAt(id, turns);
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < rows[r].length; c += 1) {
      if (rows[r][c] === 'O') out.push({ x: x + c, y: y + r });
    }
  }
  return out;
}

export function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 0));
}

/** Cells above the well are legal (that is where a piece spawns); walls and floor are not. */
export function fits(board, id, turns, x, y) {
  for (const c of cellsOf(id, turns, x, y)) {
    if (c.x < 0 || c.x >= COLS || c.y >= ROWS) return false;
    if (c.y >= 0 && board[c.y][c.x]) return false;
  }
  return true;
}

/** Lowest legal row for a straight fall — the ghost piece and the hard drop share this. */
export function dropRow(board, id, turns, x, y) {
  let yy = y;
  while (fits(board, id, turns, x, yy + 1)) yy += 1;
  return yy;
}

const KICKS = [0, -1, 1, -2, 2];

/**
 * Rotate with the cheapest wall kick that works. Returns { id, turns, x, y } unchanged if
 * nothing fits, which the caller can read as "that wall said no".
 */
export function tryRotate(board, piece, dir) {
  const turns = piece.turns + dir;
  for (const kick of KICKS) {
    if (fits(board, piece.id, turns, piece.x + kick, piece.y)) {
      return { ...piece, turns, x: piece.x + kick };
    }
  }
  for (const kick of KICKS) {
    // one row up is legal here and is what makes an I-piece stand up in a slot
    if (fits(board, piece.id, turns, piece.x + kick, piece.y - 1)) {
      return { ...piece, turns, x: piece.x + kick, y: piece.y - 1 };
    }
  }
  return null;
}

export function merge(board, id, turns, x, y) {
  const next = board.map((row) => row.slice());
  for (const c of cellsOf(id, turns, x, y)) {
    if (c.y >= 0 && c.y < ROWS && c.x >= 0 && c.x < COLS) next[c.y][c.x] = id;
  }
  return next;
}

/** Drop every full row and pull the rest down, so `rows` counts what actually vanished. */
export function clearLines(board) {
  const kept = board.filter((row) => row.some((cell) => !cell));
  const cleared = ROWS - kept.length;
  while (kept.length < ROWS) kept.unshift(Array.from({ length: COLS }, () => 0));
  return { board: kept, cleared };
}

export const LINE_SCORE = [0, 40, 100, 300, 500];

export function lineScore(cleared, level) {
  return (LINE_SCORE[cleared] ?? 0) * level;
}

export function levelFor(lines) {
  return Math.min(15, 1 + Math.floor(lines / 8));
}

export function occupied(board) {
  let n = 0;
  for (const row of board) for (const cell of row) if (cell) n += 1;
  return n;
}

/** mulberry32: 12 lines, and enough that a seed replays a whole run exactly. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled 7-bag, so every piece shows up before any piece shows up twice. */
export function bag(rand) {
  const ids = PIECES.slice();
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function makeQueue(rand, count = 4) {
  const out = [];
  while (out.length < count) out.push(...bag(rand));
  return out.slice(0, count);
}

/**
 * Where a piece sits when it spawns: centered, top of its box on row 0, so a T's nub is
 * already on the board and an I lands in the classic row.
 */
export function spawnFor(id) {
  const size = SHAPES[id].length;
  return { id, turns: 0, x: Math.floor((COLS - size) / 2), y: 0 };
}
