/**
 * Canvas painting for both cartridges. Pure functions on a context and a game state, which
 * keeps the cabinet to layout and input, and keeps the whole visual language in one file where
 * the palette rule is easy to audit: only the site's own roles appear here.
 *
 * `shapeAt` comes from the rules module so the ghost can never disagree with the drop.
 *
 * Integer cell sizes with smoothing off, always — that is what makes a 12px block read as a
 * hard pixel instead of a smear on a 2x display, and why the board is a canvas rather than a
 * grid of divs.
 */

import { shapeAt } from './blockRules.mjs';

const INK = {
  board: '#120F0A',
  grid: '#1A1610',
  frame: '#C24A12',
  head: '#F2D024',
  neck: '#FFB627',
  body: '#FF7A1A',
  tail: '#C24A12',
  bait: '#7ACB4E',
  dead: '#E0362B',
};

/** Per-piece colours, all from the site palette: no blues, no purples, no neon cyan. */
export const PIECE_INK = {
  I: '#7ACB4E',
  O: '#F2D024',
  T: '#FF7A1A',
  S: '#E0362B',
  Z: '#C24A12',
  J: '#FFB627',
  L: '#A9A08F',
};

/** Largest integer cell that fits, centered — the same maths for both boards. */
export function fit(cssW, cssH, cols, rows) {
  const px = Math.max(4, Math.floor(Math.min(cssW / cols, cssH / rows)));
  const w = px * cols;
  const h = px * rows;
  return { px, w, h, ox: Math.floor((cssW - w) / 2), oy: Math.floor((cssH - h) / 2) };
}

function well(ctx, box, cols, rows) {
  const { px, w, h, ox, oy } = box;
  ctx.fillStyle = INK.board;
  ctx.fillRect(ox, oy, w, h);
  ctx.fillStyle = INK.grid;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if ((x + y) % 2 === 0) ctx.fillRect(ox + x * px, oy + y * px, px, px);
    }
  }
  ctx.strokeStyle = INK.frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(ox + 0.5, oy + 0.5, w - 1, h - 1);
}

/** SERP.EXE: the process, its bait, and the tail fading towards the burn. */
export function drawSerp(ctx, game, box) {
  const { px, ox, oy } = box;
  well(ctx, box, game.cols, game.rows);

  const cell = (p, color, inset = 1) => {
    if (!p) return;
    ctx.fillStyle = color;
    ctx.fillRect(ox + p.x * px + inset, oy + p.y * px + inset, px - inset * 2, px - inset * 2);
  };

  cell(game.food, INK.bait, Math.max(2, Math.round(px * 0.28)));
  const n = game.snake.length;
  game.snake.forEach((seg, i) => {
    const color = i === 0 ? INK.head : i === 1 ? INK.neck : i > n - 3 ? INK.tail : INK.body;
    cell(seg, game.status === 'dead' && i === 0 ? INK.dead : color);
  });
}

/**
 * BLOCKLINE: the settled stack, the live piece, and a ghost of where it will land — the ghost
 * is what makes a falling-block game fair on a touch screen, and it is free here because the
 * rules module already computed the landing row for the hard drop.
 */
export function drawBlock(ctx, game, box) {
  const { px, ox, oy } = box;
  well(ctx, box, game.cols, game.rows);

  const block = (x, y, color, inset = 1, alpha = 1) => {
    if (x < 0 || y < 0 || x >= game.cols || y >= game.rows) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(ox + x * px + inset, oy + y * px + inset, px - inset * 2, px - inset * 2);
    ctx.globalAlpha = 1;
  };

  game.board.forEach((row, y) => {
    row.forEach((id, x) => {
      if (id) block(x, y, game.status === 'dead' ? INK.dead : PIECE_INK[id] ?? INK.body);
    });
  });

  const { piece, ghostY } = game;
  if (piece) {
    if (Number.isFinite(ghostY) && ghostY > piece.y) {
      for (const c of cellsOf(piece, ghostY)) block(c.x, c.y, PIECE_INK[piece.id] ?? INK.body, 2, 0.24);
    }
    for (const c of cellsOf(piece, piece.y)) {
      block(c.x, c.y, game.status === 'dead' ? INK.dead : PIECE_INK[piece.id] ?? INK.body, 1, game.status === 'dead' ? 0.5 : 1);
    }
  }

  // the spawn rows, marked: a stack that reaches this line has already lost
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = INK.head;
  ctx.fillRect(ox + 1, oy + 2 * px, box.w - 2, 1);
  ctx.globalAlpha = 1;
}

/**
 * Cells of a piece at a given row. The rules module owns the shape maths; duplicating it here
 * would be the kind of "two sources of truth" that makes the ghost drift away from the drop.
 */
function cellsOf(piece, y) {
  const out = [];
  const rows = shapeAt(piece.id, piece.turns);
  for (let r = 0; r < rows.length; r += 1) {
    for (let c = 0; c < rows[r].length; c += 1) {
      if (rows[r][c] === 'O') out.push({ x: piece.x + c, y: y + r });
    }
  }
  return out;
}
