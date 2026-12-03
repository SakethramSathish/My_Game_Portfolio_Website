import { COLS as SERP_COLS, ROWS as SERP_ROWS } from './useSnake.js';
import { COLS as BLOCK_COLS, PREVIEW, ROWS as BLOCK_ROWS } from './blockRules.mjs';
import { drawBlock, drawSerp, PIECE_INK } from './boards.js';

/**
 * The cabinet's cartridge list. Both games are declared here — name, board size, palette,
 * key map, pad layout, status copy, QA read-outs — so `ArcadeCabinet.jsx` can host a second
 * game without knowing anything about falling blocks, and so adding a third is a data change.
 *
 * Two rules this file exists to keep:
 *   - every colour is a role from the site palette (`PIECE_INK` is the one place they live);
 *   - every `data-*` here is read by `scripts/arcade.mjs`, which plays the games instead of
 *     looking at them, so an attribute is a contract rather than a comment.
 */

export const GAMES = [
  {
    id: 'serp',
    name: 'SERP.EXE',
    path: '/usr/arcade/debug-process',
    blurb: 'one runaway process · eat the bugs · do not hit the wall',
    track: 'serp',
    hiKey: 'pxl:arcade:hi',
    draw: drawSerp,
    cols: SERP_COLS,
    rows: SERP_ROWS,
    rail: false,
    // the wide board wants the whole dialog; the tall one must hug its own cell size or the
    // canvas ring floats around two hundred pixels of empty bezel
    boardClass: 'relative w-max max-w-full',
    canvasClass: 'h-[min(52vw,414px)] max-h-[46vh] w-auto',
    plateCopy: 'arrows / WASD steer the process',
    plateClass: 'w-max max-w-[min(520px,88vw)]',
    chip: '+10 per bug',
    footer: 'arrows / wasd steer · space starts · p pauses · r resets · esc leaves',
    keys: {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    },
    keyup: {},
    act(name, g) {
      const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const d = DIR[name];
      if (d) g.steer(d[0], d[1]);
    },
    space(g) {
      g.start();
    },
    pad: [
      { label: 'up', glyph: '▲', action: 'up', className: 'col-start-2 row-start-1' },
      { label: 'left', glyph: '◀', action: 'left', className: 'col-start-1 row-start-2' },
      { label: 'down', glyph: '▼', action: 'down', className: 'col-start-2 row-start-2' },
      { label: 'right', glyph: '▶', action: 'right', className: 'col-start-3 row-start-2' },
    ],
    headline(g) {
      return {
        ready: 'insert coin — arrows or WASD to move · +10 per bug',
        running: `process alive · ${g.snake.length} cells · ${g.bugs} bugs cleared`,
        paused: 'paused — press space to resume',
        dead:
          g.cause === 'wall'
            ? `kernel panic — the process hit the wall at [${g.at?.x},${g.at?.y}]`
            : 'kernel panic — the process ate itself',
        won: 'board cleared. genuinely. go outside',
      }[g.status];
    },
    plate(g) {
      return { dead: 'panic', won: 'cleared', paused: 'paused', ready: 'ready', running: '' }[g.status];
    },
    boardLabel(g) {
      return `Arcade board, ${SERP_COLS} by ${SERP_ROWS} cells. Arrows, WASD or the pad steer; space starts and pauses. Current score ${g.score}.`;
    },
    attrs(g) {
      return {
        'data-bugs': g.bugs,
        'data-head': `${g.snake[0]?.x},${g.snake[0]?.y}`,
        'data-cells': g.snake.length,
        'data-dir': `${g.dir.x},${g.dir.y}`,
        'data-food': g.food ? `${g.food.x},${g.food.y}` : 'none',
        'data-cols': SERP_COLS,
        'data-rows': SERP_ROWS,
      };
    },
    side: null,
  },

  {
    id: 'block',
    name: 'BLOCKLINE',
    path: '/usr/arcade/block-buffer',
    blurb: 'feed the debug buffer · complete a row · do not reach the top',
    track: 'korobeiniki',
    hiKey: 'pxl:arcade:hi:blocks',
    draw: drawBlock,
    cols: BLOCK_COLS,
    rows: BLOCK_ROWS,
    rail: true,
    // no mx-auto: auto margins on a flex item eat the free space, which parked the rail at the
    // far right with two hundred pixels of nothing between it and the board
    boardClass: 'relative w-max max-w-full',
    /*
     * Height first, width derived: `aspectRatio` on the canvas comes from the same cols/rows the
     * rules use, so the two can never disagree. `110vw` is 196 × 18/10 at 320px — the height that
     * makes the well exactly fill its frame, which is why `fit()` no longer leaves dead bezel at
     * the sides (a `74vw` cap drew a 131px grid inside a 196px box and the board looked two sizes
     * too small on a phone). `max-h-[38vh]` is the fold guard: the cabinet's own chrome — title,
     * slots, attract card, pad, buttons, legend — is ~420px on a phone, and at 42vh the bezel's
     * last line sat 28px below the fold. A screen too short for even that scrolls instead of
     * clipping, which the panel's `overflow-y-auto` now permits.
     */
    canvasClass: 'h-[min(110vw,352px)] max-h-[38vh] w-auto sm:h-[min(54vh,412px)] sm:max-h-none',
    plateCopy: '← → move · ↑ turns · space drops',
    // sized to the board, because a plate wider than 250px spills across the rail (and an
    // arbitrary `calc()` value needs underscores for its operators, or Tailwind drops the class)
    plateClass: 'w-[95%]',
    chip: '40 / 100 / 300 / 500 × level',
    footer:
      '← → move · ↑ or X turns · Z turns back · down softens · space drops · C holds · p pauses · r resets',
    keys: {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'rotate',
      ArrowDown: 'soft',
      a: 'left',
      d: 'right',
      w: 'rotate',
      x: 'rotate',
      z: 'flip',
      c: 'hold',
    },
    keyup: { ArrowDown: 'unsoft', s: 'unsoft' },
    act(name, g) {
      if (name === 'left') g.move(-1);
      else if (name === 'right') g.move(1);
      else if (name === 'rotate') g.rotate(1);
      else if (name === 'flip') g.rotate(-1);
      else if (name === 'soft') g.setSoft(true);
      else if (name === 'unsoft') g.setSoft(false);
      else if (name === 'hold') g.holdSwap();
      else if (name === 'drop') g.hardDrop();
      else if (name === 'step') g.stepDown();
    },
    space(g) {
      g.hardDrop();
    },
    pad: [
      { label: 'turn', glyph: '⟲', action: 'rotate', className: 'col-start-1 row-start-1' },
      { label: 'hold', glyph: 'C', action: 'hold', className: 'col-start-2 row-start-1' },
      { label: 'drop', glyph: '⤓', action: 'drop', className: 'col-start-3 row-start-1' },
      { label: 'left', glyph: '◀', action: 'left', className: 'col-start-1 row-start-2' },
      { label: 'down', glyph: '▼', action: 'step', className: 'col-start-2 row-start-2' },
      { label: 'right', glyph: '▶', action: 'right', className: 'col-start-3 row-start-2' },
    ],
    headline(g) {
      return {
        ready: 'insert coin — ← → move · ↑ turns · space drops',
        running: `buffer open · ${g.pieces} placed · ${g.lines} rows cleared · level ${g.level}`,
        paused: 'paused — press space to resume',
        dead: `stack overflow — the buffer reached the top at [${g.at?.x},${g.at?.y}]`,
        won: 'drained. the kernel thanks you',
      }[g.status];
    },
    plate(g) {
      return { dead: 'overflow', won: 'drained', paused: 'paused', ready: 'ready', running: '' }[g.status];
    },
    boardLabel(g) {
      return `Debug buffer, ${BLOCK_COLS} by ${BLOCK_ROWS} cells. A ${g.piece.id} piece is falling, next ${g.next.join(', ')}. Score ${g.score}, ${g.lines} rows cleared.`;
    },
    attrs(g) {
      return {
        'data-cells': g.board.reduce((n, row) => n + row.filter(Boolean).length, 0),
        'data-lines': g.lines,
        'data-level': g.level,
        'data-pieces': g.pieces,
        // turns normalized the same way the board draws them, so a QA reader can never see -1
        'data-piece': `${g.piece.id}${((g.piece.turns % 4) + 4) % 4}@${g.piece.x},${g.piece.y}`,
        'data-next': g.next.join(','),
        'data-hold': g.hold ?? 'none',
        'data-ghost': g.ghostY,
        'data-queue': g.queue.slice(0, PREVIEW).join(','),
        'data-cols': BLOCK_COLS,
        'data-rows': BLOCK_ROWS,
      };
    },
    side: {
      // the read-outs that would otherwise be cramped into the status line
      lines: (g) => g.lines,
      level: (g) => g.level,
      pieces: (g) => g.pieces,
      ink: PIECE_INK,
    },
  },
];

export const DEFAULT_GAME = GAMES[0].id;

export function gameById(id) {
  return GAMES.find((g) => g.id === id) ?? GAMES[0];
}

/** What the terminal and the hero's coin both accept. The word for the game is not a brand. */
export const GAME_ALIASES = {
  serp: 'serp',
  snake: 'serp',
  debug: 'serp',
  block: 'block',
  blockline: 'block',
  blocks: 'block',
  tetris: 'block',
  buffer: 'block',
};

export function resolveGame(word) {
  if (!word) return null;
  return GAME_ALIASES[String(word).toLowerCase().replace(/[^a-z]/g, '')] ?? null;
}
