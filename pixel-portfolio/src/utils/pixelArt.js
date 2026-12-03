/**
 * Procedural pixel-art engine.
 *
 * Project covers, cartridge labels, icons and the boot logo are generated into a character matrix at
 * runtime and rendered as crisp SVG rects, so adding a project costs no file: nothing to upload, no URL
 * that can rot, art that scales to any DPR. The two bitmaps that do ship live under public/ and are
 * committed next to the code — public/avatar.jpg (the About portrait) and public/cursor-mask.png (the
 * custom cursor) — copied into dist/ by the build. "No remote assets" is the rule; "no assets" would be
 * a claim this repo stopped being able to make when the portrait became a real likeness.
 */
import { mulberry32 } from './helpers.js';

const W = 48;
const H = 30;

function blank(w = W, h = H, fill = '.') {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function toRows(grid) {
  return grid.map((r) => r.join(''));
}

function px(g, x, y, c) {
  if (y < 0 || y >= g.length || x < 0 || x >= g[0].length) return;
  g[y][x] = c;
}

function rect(g, x, y, w, h, c, hollow = false) {
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      if (hollow && i > 0 && i < w - 1 && j > 0 && j < h - 1) continue;
      px(g, x + i, y + j, c);
    }
  }
}

function line(g, x0, y0, x1, y1, c) {
  let dx = Math.abs(x1 - x0);
  let dy = -Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (let guard = 0; guard < 512; guard += 1) {
    px(g, x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function ring(g, cx, cy, r, c, squash = 0.62) {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    px(g, Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r * squash), c);
  }
}

function arc(g, cx, cy, r, from, to, c, squash = 0.62) {
  for (let a = from; a <= to; a += 1.5) {
    const rad = (a * Math.PI) / 180;
    px(g, Math.round(cx + Math.cos(rad) * r), Math.round(cy + Math.sin(rad) * r * squash), c);
  }
}

/** faint dithered backdrop shared by every generated image */
function backdrop(g, rnd, accent = '7', density = 0.9) {
  const h = g.length;
  const w = g[0].length;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const band = y < h * 0.45 ? '8' : '9';
      const dither = (x + y) % 2 === 0;
      if (dither) g[y][x] = band;
    }
  }
  for (let i = 0; i < w * density; i += 1) {
    px(g, Math.floor(rnd() * w), Math.floor(rnd() * h), accent);
  }
}

/* ---------------------------------------------------------------- motifs */

function motifGraph(g, rnd, p) {
  const nodes = [];
  const count = 7;
  for (let i = 0; i < count; i += 1) {
    nodes.push({
      x: Math.round(6 + (i % 4) * 11 + rnd() * 4),
      y: Math.round(6 + Math.floor(i / 4) * 10 + rnd() * 6),
    });
  }
  nodes.forEach((n, i) => {
    if (i === 0) return;
    const prev = nodes[Math.max(0, i - 1 - Math.floor(rnd() * 2))];
    line(g, prev.x, prev.y, n.x, n.y, p.edge);
  });
  line(g, nodes[0].x, nodes[0].y, nodes[5].x, nodes[5].y, p.edge);
  line(g, nodes[2].x, nodes[2].y, nodes[6].x, nodes[6].y, p.edge);
  nodes.forEach((n, i) => {
    rect(g, n.x - 2, n.y - 2, 5, 5, i === 0 ? p.hot : p.node, true);
    px(g, n.x, n.y, i === 0 ? p.hot : p.glow);
  });
  // data packets travelling the edges
  for (let i = 0; i < 5; i += 1) {
    const a = nodes[Math.floor(rnd() * nodes.length)];
    px(g, a.x + Math.round(rnd() * 6 - 3), a.y + Math.round(rnd() * 4 - 2), p.glow);
  }
}

function motifRadar(g, rnd, p) {
  const cx = 14;
  const cy = 15;
  [5, 9, 13, 17].forEach((r, i) => arc(g, cx, cy, r, -80, 80, i % 2 ? p.dim : p.edge));
  line(g, cx, cy, cx + 17, cy - 4, p.hot);
  px(g, cx, cy, p.glow);
  for (let i = 0; i < 6; i += 1) {
    const bx = Math.round(cx + 3 + rnd() * 22);
    const by = Math.round(cy - 8 + rnd() * 16);
    rect(g, bx, by, 2, 2, p.node);
  }
  // report panel on the right
  rect(g, 33, 6, 12, 18, p.edge, true);
  for (let i = 0; i < 6; i += 1) {
    rect(g, 35, 9 + i * 2, Math.round(3 + rnd() * 7), 1, i === 1 ? p.hot : p.dim);
  }
}

function motifStack(g, rnd, p) {
  for (let i = 0; i < 3; i += 1) {
    const y = 5 + i * 7;
    rect(g, 6, y, 24, 5, p.edge, true);
    rect(g, 8, y + 2, 12, 1, p.dim);
    [p.hot, p.glow, p.node].forEach((c, k) => px(g, 26 - k * 2, y + 2, c));
    if (i < 2) {
      line(g, 18, y + 5, 18, y + 7, p.edge);
      px(g, 17, y + 7, p.glow);
      px(g, 18, y + 7, p.glow);
      px(g, 19, y + 7, p.glow);
    }
  }
  rect(g, 34, 7, 10, 16, p.edge, true);
  for (let i = 0; i < 7; i += 1) {
    px(g, 36 + (i % 2) * 4, 10 + i * 2, i % 3 === 0 ? p.hot : p.node);
  }
}

function motifScan(g, rnd, p) {
  rect(g, 5, 4, 38, 22, p.edge, true);
  [0, 1, 2].forEach((i) => {
    px(g, 5 + i, 4 - i, p.hot);
    px(g, 43 - i, 4 + i, p.hot);
  });
  // crack polyline
  let x = 10;
  let y = 9;
  for (let i = 0; i < 8; i += 1) {
    const nx = x + Math.round(2 + rnd() * 3);
    const ny = y + Math.round(rnd() * 4 - 1);
    line(g, x, y, nx, ny, p.hot);
    px(g, nx, ny + 1, p.glow);
    x = nx;
    y = ny;
  }
  for (let i = 0; i < 26; i += 1) {
    px(g, Math.round(7 + rnd() * 34), Math.round(6 + rnd() * 18), p.dim);
  }
  // reticle
  const rx = 32;
  const ry = 19;
  ring(g, rx, ry, 4, p.node);
  line(g, rx - 7, ry, rx - 5, ry, p.glow);
  line(g, rx + 5, ry, rx + 7, ry, p.glow);
  line(g, rx, ry - 4, rx, ry - 2, p.glow);
  line(g, rx, ry + 2, rx, ry + 4, p.glow);
}

function motifLock(g, p) {
  const cx = 24;
  arc(g, cx, 13, 6, 180, 360, p.edge, 0.85);
  rect(g, cx - 9, 13, 18, 12, p.hot, true);
  rect(g, cx - 2, 17, 5, 5, p.node);
  px(g, cx, 22, p.glow);
  for (let i = 0; i < 5; i += 1) px(g, 6 + i * 2, 6, i % 2 ? p.dim : p.node);
  for (let i = 0; i < 5; i += 1) px(g, 32 + i * 2, 24, i % 2 ? p.dim : p.node);
}

function motifTerminal(g, rnd, p) {
  rect(g, 4, 4, 40, 22, p.edge, true);
  rect(g, 4, 4, 40, 4, p.node);
  [p.hot, p.glow, p.dim].forEach((c, i) => px(g, 7 + i * 2, 6, c));
  for (let i = 0; i < 7; i += 1) {
    const w = Math.round(6 + rnd() * 26);
    rect(g, 7, 11 + i * 2, w, 1, i === 2 ? p.hot : i % 3 === 0 ? p.dim : p.edge);
  }
  rect(g, 7, 25, 3, 1, p.glow);
}


/* ---------------------------------------------------------------- primitives used by the scene motifs */

/** four L-shaped corners — the universal "something was detected here" mark */
function brackets(g, x, y, w, h, c, len = 3) {
  for (let i = 0; i < len; i += 1) {
    px(g, x + i, y, c);
    px(g, x, y + i, c);
    px(g, x + w - 1 - i, y, c);
    px(g, x + w - 1, y + i, c);
    px(g, x + i, y + h - 1, c);
    px(g, x, y + h - 1 - i, c);
    px(g, x + w - 1 - i, y + h - 1, c);
    px(g, x + w - 1, y + h - 1 - i, c);
  }
}

/** dashed vertical rule: a cut line, a boundary, a scan gate */
function dashV(g, x, y0, y1, c, step = 2) {
  for (let y = y0; y <= y1; y += step) px(g, x, y, c);
}

/** 3-pixel arrowhead pointing in (dx, dy), each component -1|0|1 */
function head(g, x, y, dx, dy, c) {
  px(g, x, y, c);
  if (dx && dy) {
    px(g, x - dx, y, c);
    px(g, x, y - dy, c);
  } else if (dx) {
    px(g, x - dx, y - 1, c);
    px(g, x - dx, y + 1, c);
  } else {
    px(g, x - 1, y - dy, c);
    px(g, x + 1, y - dy, c);
  }
}

/** a small hollow card with a status dot and two label bars (a UI tile) */
function card(g, x, y, w, h, p, hot) {
  rect(g, x, y, w, h, p.edge, true);
  px(g, x + 1, y + 1, hot);
  for (let i = 0; i < w - 4; i += 1) px(g, x + 3 + i, y + 1, p.dim);
  if (h > 3) for (let i = 0; i < w - 5; i += 1) px(g, x + 3 + i, y + 2, p.node);
}

/* ------------------------------------------------------- project-specific scenes
 * These depict what each build actually does, so the cover art is a diagram of the
 * work rather than a generic pattern. Only palette ROLES are used (hot / glow /
 * node / edge / dim), so each scene still recolours per project and stays inside
 * the no-blue rule enforced by the tokens.
 */

/* Agentic AI SDLC: ten autonomous agents hung off one orchestrator, feeding the
 * four stages of the life cycle they are hired to run, with the feedback edge back.
 */
function motifAgents(g, rnd, p) {
  // the orchestrator: a boxed head with eyes and an antenna
  rect(g, 20, 11, 8, 8, p.edge, true);
  px(g, 22, 13, p.hot);
  px(g, 25, 13, p.hot);
  px(g, 22, 14, p.hot);
  px(g, 25, 14, p.hot);
  for (let x = 22; x <= 25; x += 1) px(g, x, 16, p.dim);
  line(g, 23, 11, 23, 8, p.glow);
  px(g, 23, 7, p.hot);

  // ten agents, five on each flank, each wired into the core
  for (let i = 0; i < 10; i += 1) {
    const left = i < 5;
    const row = i % 5;
    const x = left ? 1 : 42;
    const y = 1 + row * 5;
    rect(g, x, y, 5, 4, p.edge, true);
    px(g, x + 1, y + 1, row === 2 ? p.hot : p.glow);
    px(g, x + 3, y + 1, p.dim);
    px(g, x + 1, y + 2, p.node);
    px(g, x + 2, y + 2, p.dim);
    const sy = y + 2;
    const tx = left ? 20 : 27;
    const ty = 12 + Math.round((row - 2) * 1.6);
    line(g, left ? 6 : 41, sy, tx, ty, p.dim);
    // one handoff in flight per spoke, so ten thin lines still read as traffic
    px(g, left ? 13 : 34, Math.round((sy + ty) / 2), row % 2 ? p.glow : p.node);
  }

  // the four stages of the life cycle the swarm runs
  for (let i = 0; i < 4; i += 1) {
    const x = 11 + i * 7;
    rect(g, x, 22, 6, 4, p.edge, true);
    px(g, x, 22, i === 0 ? p.hot : p.glow); // the step marker
    rect(g, x + 1, 24, 2 + i, 1, i === 0 ? p.hot : p.node);
    line(g, 23, 19, x + 3, 22, i === 0 ? p.glow : p.dim);
    if (i < 3) {
      line(g, x + 6, 24, x + 7, 24, p.node);
      head(g, x + 7, 24, 1, 0, p.node);
    }
  }
  // and the feedback edge that puts the run back through the graph
  for (let x = 12; x <= 36; x += 2) px(g, x, 27, p.dim);
  line(g, 8, 27, 8, 24, p.node);
  head(g, 8, 23, 0, -1, p.glow);
  void rnd;
}

/* Micronucleus Count: the whole-slide field being scanned, one cell boxed because it
 * carries a micronucleus, the two review queues it sorts into, and the retrain edge that
 * hands the corrected crops back to the weights.
 */
function motifCells(g, rnd, p) {
  // the slide, streamed in patches rather than loaded whole
  rect(g, 2, 3, 22, 20, p.edge, true);
  for (let i = 0; i < 10; i += 1) {
    px(g, Math.round(4 + rnd() * 18), Math.round(5 + rnd() * 16), p.dim);
  }
  // three clean cells, then the one the detector boxed
  [[7, 7, 2], [15, 6, 2], [6, 15, 2]].forEach(([cx, cy, r]) => {
    ring(g, cx, cy, r, p.node, 0.8);
    rect(g, cx - 1, cy - 1, 2, 2, p.glow);
  });
  const fx = 17;
  const fy = 15;
  ring(g, fx, fy, 2, p.node, 0.8);
  rect(g, fx - 1, fy - 1, 2, 2, p.glow); // the nucleus
  px(g, fx + 3, fy, p.hot);
  px(g, fx + 3, fy + 1, p.hot); // the micronucleus beside it
  brackets(g, 12, 10, 11, 11, p.hot, 3); // and the box the model drew around the pair
  // the two review queues predictions are sorted into
  rect(g, 27, 4, 19, 6, p.edge, true);
  line(g, 30, 6, 31, 8, p.glow);
  line(g, 31, 8, 33, 6, p.glow);
  rect(g, 36, 6, 8, 1, p.node);
  rect(g, 36, 8, 5, 1, p.dim);
  rect(g, 27, 12, 19, 6, p.edge, true);
  rect(g, 31, 13, 1, 2, p.hot);
  px(g, 31, 16, p.hot); // the flag on the doubtful queue
  rect(g, 36, 14, 8, 1, p.node);
  rect(g, 36, 16, 5, 1, p.dim);
  line(g, 23, 13, 27, 10, p.node);
  line(g, 23, 16, 27, 15, p.node);
  // the weights the retrain pipeline swaps in without stopping the run
  rect(g, 27, 20, 19, 5, p.edge, true);
  for (let k = 0; k < 5; k += 1) px(g, 29 + k * 3, 22, k === 1 ? p.glow : p.dim);
  for (let k = 0; k < 5; k += 1) px(g, 29 + k * 3, 23, p.node);
  line(g, 46, 25, 46, 27, p.dim);
  for (let x = 14; x <= 44; x += 2) px(g, x, 27, p.dim);
  line(g, 12, 27, 12, 24, p.node);
  head(g, 12, 23, 0, -1, p.glow);
}

/* DSA Visualizer: source on the left, the trace the sandbox extracts, and the memory
 * graph the current step of the timeline is drawing.
 */
function motifTrace(g, rnd, p) {
  // the editor, with the halted frame marked
  rect(g, 2, 3, 16, 15, p.edge, true);
  rect(g, 2, 3, 16, 2, p.node);
  px(g, 4, 4, p.hot);
  px(g, 6, 4, p.glow);
  px(g, 8, 4, p.dim);
  [6, 8, 10, 13, 15].forEach((y, i) => {
    const w = [10, 7, 12, 5, 9][i];
    const x = 4 + (i === 2 ? 2 : 0);
    rect(g, x, y, w, 1, i === 2 ? p.hot : i % 2 ? p.node : p.edge);
    if (i === 2) {
      px(g, 3, y, p.glow); // the breakpoint this frame stopped on
      px(g, 3, y + 1, p.hot);
    }
  });
  // three language adapters, each a tracer of its own
  for (let i = 0; i < 3; i += 1) {
    rect(g, 3 + i * 6, 20, 5, 4, p.edge, true);
    px(g, 4 + i * 6, 21, [p.hot, p.glow, p.node][i]);
    px(g, 4 + i * 6, 22, p.dim);
  }
  // the memory graph the trace builds: array cells, then a tree
  for (let i = 0; i < 3; i += 1) {
    rect(g, 21 + i * 5, 4, 4, 4, p.edge, true);
    px(g, 22 + i * 5, 5, i === 1 ? p.hot : p.node);
    px(g, 23 + i * 5, 6, p.dim);
    if (i < 2) {
      line(g, 25 + i * 5, 6, 26 + i * 5, 6, p.glow);
    }
  }
  px(g, 41, 4, p.glow);
  line(g, 41, 5, 38, 7, p.edge);
  line(g, 41, 5, 44, 7, p.edge);
  px(g, 38, 7, p.node);
  px(g, 44, 7, p.node);
  // linked cells, the mutated one lit
  for (let i = 0; i < 3; i += 1) {
    rect(g, 22 + i * 7, 11, 6, 3, p.edge, true);
    px(g, 23 + i * 7, 12, i === 1 ? p.hot : p.dim);
    if (i < 2) {
      line(g, 28 + i * 7, 12, 29 + i * 7, 12, p.node);
    }
  }
  // the timeline itself: ticks and the playhead parked on one step
  rect(g, 21, 20, 25, 4, p.edge, true);
  for (let i = 0; i < 8; i += 1) px(g, 23 + i * 3, 22, i === 4 ? p.hot : p.dim);
  dashV(g, 35, 16, 25, p.hot, 1);
  head(g, 35, 15, 0, -1, p.glow);
}

/* AuthentiCheck AI: the document under analysis with its heat-mapped sentences, the
 * four engines voting on it, and the strict aggregate the ensemble returns.
 */
function motifForensic(g, rnd, p) {
  // the submitted document
  rect(g, 2, 3, 16, 23, p.edge, true);
  rect(g, 4, 5, 11, 2, p.node);
  const heat = [0, 0, 1, 1, 0, 1, 0, 0, 1];
  heat.forEach((h, i) => {
    const y = 9 + i * 2;
    const w = [11, 9, 12, 10, 8, 12, 11, 7, 9][i];
    rect(g, 4, y, w, 1, h ? p.hot : p.edge);
    if (h) rect(g, 4, y, Math.round(w * 0.55), 1, p.glow);
  });
  brackets(g, 3, 12, 14, 6, p.node, 2); // the flagged cluster of boilerplate
  px(g, 3, 12, p.hot);
  // the four engines, each scoring the same passage on its own signal
  for (let i = 0; i < 4; i += 1) {
    const x = 22 + (i % 2) * 12;
    const y = 3 + Math.floor(i / 2) * 6;
    card(g, x, y, 11, 5, p, [p.hot, p.glow, p.node, p.edge][i]);
    for (let k = 0; k < 4; k += 1) px(g, x + 3 + k * 2, y + 3, k <= i ? p.dim : p.node);
    line(g, x + (i % 2 ? 4 : 6), y + 5, 30, 17, i < 2 ? p.dim : p.edge);
  }
  // the aggregate, its threshold, and the strict verdict
  rect(g, 21, 17, 25, 5, p.edge, true);
  rect(g, 22, 18, 19, 3, p.dim);
  rect(g, 22, 18, 18, 3, p.hot); // past the line, so the answer is not close
  for (let y = 18; y <= 20; y += 1) px(g, 37, y, p.node); // the pass threshold
  px(g, 37, 17, p.glow);
  // the style-shift burst: spike heights the ensemble catches on its own
  for (let x = 22; x <= 45; x += 1) px(g, x, 28, p.edge);
  [2, 5, 3, 1, 4].forEach((h, k) => {
    rect(g, 24 + k * 4, 27 - h, 2, h, k === 1 ? p.hot : p.glow);
  });
  void rnd;
}

/* PixelForge: the canvas mid-edit with a marching-ants selection and a brush pass, the
 * layer stack with masks and opacity, and the curves the compositor is applying.
 */
function motifForge(g, rnd, p) {
  // canvas
  rect(g, 2, 3, 26, 17, p.edge, true);
  // marching ants
  for (let x = 8; x <= 21; x += 1) {
    px(g, x, 7, x % 2 ? p.node : p.glow);
    px(g, x, 16, x % 2 ? p.glow : p.node);
  }
  for (let y = 7; y <= 16; y += 1) {
    px(g, 8, y, y % 2 ? p.node : p.glow);
    px(g, 21, y, y % 2 ? p.glow : p.node);
  }
  // a brush stroke through the selection, pressure tapering off
  let bx = 6;
  let by = 14;
  for (let i = 0; i < 9; i += 1) {
    const w = i < 3 ? 2 : 1;
    rect(g, bx, by, w, 1, i === 8 ? p.glow : p.hot);
    bx += 2;
    by -= i % 3 === 0 ? 1 : 0;
  }
  // the layer stack: eye, name bar, one row with a mask, one row active
  rect(g, 31, 3, 15, 17, p.edge, true);
  for (let i = 0; i < 3; i += 1) {
    const y = 5 + i * 4;
    px(g, 33, y, i === 1 ? p.hot : p.node);
    px(g, 34, y, p.dim);
    rect(g, 36, y, 6, 1, i === 1 ? p.glow : p.dim);
    if (i === 0) {
      px(g, 43, y, p.node);
      px(g, 44, y + 1, p.node);
      px(g, 43, y + 1, p.dim);
      px(g, 44, y, p.dim); // the mask checker
    }
    if (i === 1) rect(g, 33, y + 2, 9, 1, p.edge);
  }
  for (let x = 33; x <= 43; x += 1) px(g, x, 17, x <= 37 ? p.glow : p.dim);
  px(g, 38, 16, p.node);
  px(g, 38, 17, p.hot);
  px(g, 38, 18, p.node); // the opacity handle
  // adjustments under the canvas, and history
  rect(g, 2, 22, 12, 6, p.edge, true);
  for (let i = 0; i < 4; i += 1) {
    const h = [1, 3, 5, 2][i];
    rect(g, 4 + i * 2, 27 - h, 1, h, i === 2 ? p.hot : p.node);
  }
  rect(g, 16, 22, 12, 6, p.edge, true);
  line(g, 17, 27, 20, 24, p.dim);
  line(g, 20, 24, 23, 26, p.glow); // the S in the curves
  line(g, 23, 26, 27, 23, p.dim);
  px(g, 20, 24, p.hot);
  px(g, 23, 26, p.hot);
  // undo and redo, drawn as two arrows that do not cross their own shaft
  for (let y = -1; y <= 1; y += 1) px(g, 32 - y, 24 + y, p.node);
  rect(g, 34, 24, 5, 1, p.node); // undo
  for (let y = -1; y <= 1; y += 1) px(g, 46 + y, 26 + y, p.glow);
  rect(g, 41, 26, 5, 1, p.glow); // redo
  void rnd;
}

/* LLM startup validator: an idea sheet scored on a gauge, ticked and rejected. */
function motifVerdict(g, rnd, p) {
  // the pitch document
  rect(g, 4, 5, 16, 20, p.edge, true);
  rect(g, 6, 7, 12, 2, p.hot); // heading
  [11, 13, 15, 17, 19].forEach((y, i) => {
    for (let x = 6; x < 6 + [12, 10, 13, 8, 11][i]; x += 1) px(g, x, y, p.dim);
  });
  // verdict mark on the sheet, plus a rejected stamp in its corner
  line(g, 6, 22, 8, 24, p.glow);
  line(g, 8, 24, 11, 20, p.glow);
  rect(g, 13, 20, 5, 4, p.dim, true);
  line(g, 14, 21, 16, 23, p.hot);
  line(g, 16, 21, 14, 23, p.hot);
  px(g, 13, 20, p.node);
  px(g, 17, 20, p.node);

  // scoring gauge: arc, ticks, needle
  arc(g, 35, 15, 8, 180, 360, p.edge, 0.95);
  [180, 210, 240, 270, 300, 330, 360].forEach((a) => {
    const rad = (a * Math.PI) / 180;
    px(g, Math.round(35 + Math.cos(rad) * 10), Math.round(15 + Math.sin(rad) * 9.5), p.node);
  });
  line(g, 35, 15, 41, 9, p.hot);
  px(g, 35, 15, p.glow);
  px(g, 34, 15, p.dim);
  px(g, 35, 16, p.dim);

  // score bar under it
  rect(g, 26, 24, 18, 3, p.edge, true);
  rect(g, 27, 25, 12, 1, p.hot);
  px(g, 27, 26, p.glow);
  void rnd;
}

/* Enterokinase platform: an enzyme cutting a peptide chain at its cleavage site,
 * with the assay plate and the readout the pipeline produces. */
function motifEnzyme(g, rnd, p) {
  // 1. the sequence tag the enzyme recognises, ending on the cut residue
  for (let i = 0; i < 5; i += 1) rect(g, 8 + i * 3, 1, 2, 2, i === 4 ? p.hot : p.dim);
  for (let x = 8; x < 22; x += 1) px(g, x, 3, p.dim);

  // 2. enzyme body clamping the chain: a solid crown, arms reaching down
  rect(g, 19, 5, 9, 3, p.edge, true);
  px(g, 21, 6, p.glow);
  px(g, 23, 6, p.hot);
  px(g, 25, 6, p.glow);
  line(g, 20, 8, 20, 10, p.edge);
  line(g, 26, 8, 26, 10, p.edge);
  px(g, 20, 10, p.node);
  px(g, 26, 10, p.node);

  // 3. the peptide chain, six residues, cut between the 3rd and 4th
  for (let i = 0; i < 6; i += 1) {
    const x = 3 + i * 7;
    rect(g, x, 12, 5, 5, p.edge, true);
    px(g, x + 2, 14, i % 2 ? p.node : p.dim);
  }
  dashV(g, 22, 11, 18, p.hot, 2); // the cleavage site, in the gap between residues
  px(g, 21, 14, p.glow);
  px(g, 24, 14, p.glow);

  // 4. readouts the platform produces: plate on the left, bars on the right
  rect(g, 4, 21, 18, 7, p.edge, true);
  for (let i = 0; i < 5; i += 1) px(g, 6 + i * 3, 23, i === 2 ? p.hot : p.glow);
  for (let i = 0; i < 5; i += 1) px(g, 6 + i * 3, 25, p.dim);
  rect(g, 27, 21, 17, 7, p.edge, true);
  [[29, 3], [32, 5], [35, 2], [38, 6], [41, 4]].forEach(([x, h], k) => {
    rect(g, x, 27 - h, 1, h, k === 3 ? p.hot : p.node);
  });
  for (let x = 29; x < 43; x += 2) px(g, x, 22, p.dim);
  void rnd;
}

function motifCrackscan(g, rnd, p) {
  // slab
  rect(g, 3, 4, 42, 22, p.edge, true);
  for (let i = 0; i < 26; i += 1) px(g, Math.round(5 + rnd() * 38), Math.round(6 + rnd() * 18), p.dim);
  for (let x = 6; x < 42; x += 9) px(g, x, 24, p.dim); // surface joints

  // the crack: a jagged primary with two branches
  let x = 11;
  let y = 6;
  const pts = [[x, y]];
  for (let i = 0; i < 7; i += 1) {
    x += Math.round(2 + rnd() * 2);
    y += Math.round(1 + rnd() * 2);
    pts.push([x, y]);
    line(g, pts[i][0], pts[i][1], x, y, p.hot);
  }
  const [bx, by] = pts[3];
  line(g, bx, by, bx + 4, by + 4, p.glow);
  line(g, bx + 4, by + 4, bx + 6, by + 3, p.glow);
  const [cx, cy] = pts[5];
  line(g, cx, cy, cx - 3, cy + 4, p.glow);

  // the detection box around it, plus its confidence bar
  brackets(g, 9, 5, 22, 18, p.node, 3);
  px(g, 9, 5, p.hot);
  rect(g, 9, 25, 12, 1, p.node);
  rect(g, 9, 25, 8, 1, p.hot);

  // the sweep line travelling the surface
  for (let sy = 5; sy <= 25; sy += 1) px(g, 40, sy, sy % 2 ? p.glow : p.hot);
  for (let sy = 6; sy <= 24; sy += 2) px(g, 38, sy, p.dim);
  for (let sy = 8; sy <= 22; sy += 3) px(g, 36, sy, p.dim);
}

const SCENE_MOTIFS = new Set([
  'agents',
  'verdict',
  'enzyme',
  'crackscan',
  'cells',
  'trace',
  'forensic',
  'forge',
]);

const MOTIFS = {
  agents: motifAgents,
  cells: motifCells,
  trace: motifTrace,
  forensic: motifForensic,
  forge: motifForge,
  verdict: motifVerdict,
  enzyme: motifEnzyme,
  crackscan: motifCrackscan,
  graph: motifGraph,
  radar: motifRadar,
  stack: motifStack,
  scan: motifScan,
  lock: motifLock,
  terminal: motifTerminal,
};

/**
 * @param {{seed:string|number, motif:keyof MOTIFS, palette:Record<string,string>, accent?:Record<string,string>}} opts
 * @returns {{rows:string[], w:number, h:number, palette:Record<string,string>}}
 */
export function makeArt({ seed = 1, motif = 'terminal', palette, accent } = {}) {
  const rnd = mulberry32(typeof seed === 'string' ? hash(seed) : seed);
  const grid = blank();
  /* Diagram-style motifs read as drawings, not texture, so the static flecks are
   * sparse behind them; the abstract motifs keep the denser CRT dust. */
  backdrop(grid, rnd, accent?.dots ?? '7', SCENE_MOTIFS.has(motif) ? 0.26 : 0.9);
  const p = {
    hot: accent?.hot ?? '1',
    glow: accent?.glow ?? '2',
    node: accent?.node ?? '3',
    edge: accent?.edge ?? '4',
    dim: accent?.dim ?? '5',
    ...palette,
  };
  (MOTIFS[motif] ?? motifTerminal)(grid, rnd, p);
  // CRT horizontal darkening rows
  for (let y = 0; y < H; y += 1) {
    if (y % 6 === 5) {
      for (let x = 0; x < W; x += 1) {
        if (grid[y][x] === '1' || grid[y][x] === '2') grid[y][x] = '5';
      }
    }
  }
  return { rows: toRows(grid), w: W, h: H, palette };
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** tiny 8-bit glyphs for inline UI use (12x12) */
const GLYPHS = {
  folder: [
    '..########..',
    '..#......#..',
    '###......###',
    '#........##.',
    '#.######.#..',
    '#.#....#.#..',
    '#.#.##.#.#..',
    '#.#.##.#.#..',
    '#.#....#.#..',
    '#.######.#..',
    '#........#..',
    '..########..',
  ],
  brain: [
    '...####.....',
    '.##....##...',
    '#..####..#..',
    '#.#....#.#..',
    '#..####..#..',
    '.#.#..#.#...',
    '..######....',
    '..#....#....',
    '.##.##.##...',
    '#........#..',
    '.#..##..#...',
    '..######....',
  ],
  eye: [
    '............',
    '...######...',
    '.##......##.',
    '#...####...#',
    '#..######..#',
    '#.###..###.#',
    '#.###..###.#',
    '#..######..#',
    '#...####...#',
    '.##......##.',
    '...######...',
    '............',
  ],
  layers: [
    '....####....',
    '..########..',
    '############',
    '..########..',
    '.##########.',
    '############',
    '.##########.',
    '..########..',
    '############',
    '.##########.',
    '..########..',
    '............',
  ],
  bolt: [
    '.....####...',
    '....####....',
    '...####.....',
    '..######....',
    '....####....',
    '...####.....',
    '..####......',
    '.####.......',
    '.######.....',
    '...####.....',
    '..####......',
    '............',
  ],
  cloud: [
    '............',
    '....####....',
    '..######....',
    '.########...',
    '############',
    '############',
    '.##########.',
    '............',
    '..#.##.#....',
    '...#..#.....',
    '............',
    '............',
  ],
  chip: [
    '..#.##.#....',
    '............',
    '.##########.',
    '#....##....#',
    '#.########.#',
    '#.##.##..#.#',
    '#.##.##..#.#',
    '#.########.#',
    '#....##....#',
    '.##########.',
    '............',
    '..#.##.#....',
  ],
  cursor: [
    '###.........',
    '####........',
    '.####.......',
    '..####......',
    '...####.....',
    '....####....',
    '.....####...',
    '....######..',
    '...###.###..',
    '..###...##..',
    '............',
    '............',
  ],
  star: [
    '.....##.....',
    '.....##.....',
    '...######...',
    '.##########.',
    '############',
    '..########..',
    '...######...',
    '..##....##..',
    '.##......##.',
    '##........##',
    '............',
    '............',
  ],
  terminal: [
    '............',
    '############',
    '#..........#',
    '#.###......#',
    '#...#......#',
    '#.###......#',
    '#..........#',
    '#.....####.#',
    '#..........#',
    '############',
    '............',
    '............',
  ],
  trophy: [
    '.##########.',
    '#..........#',
    '#..######..#',
    '##.######.##',
    '.##########.',
    '..########..',
    '....####....',
    '....####....',
    '...######...',
    '..########..',
    '.##########.',
    '............',
  ],
  mail: [
    '............',
    '############',
    '##..####..##',
    '#.#.##.#.###',
    '#..#..#..###',
    '#...##...###',
    '#..#..#..###',
    '#.#.##.#.###',
    '##..####..##',
    '############',
    '............',
    '............',
  ],
};

export const GLYPH_KEYS = Object.keys(GLYPHS);

/** @returns {{rows:string[],w:number,h:number}} */
export function glyph(name) {
  const rows = GLYPHS[name] ?? GLYPHS.chip;
  return { rows, w: rows[0].length, h: rows.length };
}

export const ART_SIZE = { w: W, h: H };
export { hash };
