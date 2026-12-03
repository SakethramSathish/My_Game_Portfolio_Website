/**
 * Runtime canvas textures for the 3D scene.
 *
 * The CRT screen and the cartridge label are *drawn* with Canvas2D — pixel
 * perfect, animated, zero image requests.
 */
import * as THREE from 'three';
import { makeArt } from '../../utils/pixelArt.js';

const NEAREST = THREE.NearestFilter;

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = NEAREST;
  tex.minFilter = NEAREST;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  return tex;
}

/* ------------------------------------------------------------------ screen */

const SCREEN_LINES = [
  'sakethram@px:~$ ./run --pipeline agentic-sdlc',
  '  [ok] graph node: architect      0.41s',
  '  [ok] graph node: implementer    1.08s',
  '  [..] graph node: reviewer',
  '  [ok] state checkpoint saved (3 keys)',
  '',
  'sakethram@px:~$ vision --stream massive.jp2 --gpu 0',
  '  [ok] glymur tiled reader, 65536x65536',
  '  [ok] yolov8 cnn   acc 0.933  mem 412MB',
  '  [!!] 18 predictions routed to human audit',
  '',
  'sakethram@px:~$ deploy --s3 --lambda --route /api/py',
  '  [ok] bundle 312kB  cold start 184ms',
  '  [ok] secrets outside public root',
  '',
  'sakethram@px:~$ contact --status',
  '  online. looking for AI / full-stack roles.',
];

export function createScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 200;
  const ctx = canvas.getContext('2d', { alpha: false });
  // Some hardened/tethered browsers refuse a 2D context: bail out quietly and
  // let the caller fall back to untextured geometry.
  if (!ctx) return null;
  const texture = makeTexture(canvas);

  let line = 0;
  let char = 0;
  let acc = 0;

  const draw = (dt) => {
    acc += dt;
    if (acc > 0.045) {
      acc = 0;
      const current = SCREEN_LINES[line] ?? '';
      char += 1;
      if (char > current.length + 12) {
        char = 0;
        line = (line + 1) % SCREEN_LINES.length;
      }
    }

    ctx.fillStyle = '#0B0A08';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // header bar
    ctx.fillStyle = '#1B1712';
    ctx.fillRect(0, 0, canvas.width, 14);
    ['#E0362B', '#FFB627', '#7ACB4E'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(6 + i * 9, 5, 4, 4);
    });
    ctx.fillStyle = '#5C5346';
    ctx.font = '7px monospace';
    ctx.fillText('TTY1 — PORTFOLIO.SYS', 40, 10);

    // typed lines
    ctx.font = '9px monospace';
    const visible = [];
    for (let i = 0; i < 14; i += 1) {
      const idx = (line - (13 - i) + SCREEN_LINES.length * 2) % SCREEN_LINES.length;
      visible.push(SCREEN_LINES[idx]);
    }
    visible.forEach((text, i) => {
      const isLast = i === visible.length - 1;
      const body = isLast ? (text ?? '').slice(0, char) : text;
      if (!body) return;
      ctx.fillStyle = body.startsWith('  [!!]')
        ? '#E0362B'
        : body.startsWith('  [ok]')
          ? '#7ACB4E'
          : body.startsWith('sakethram@')
            ? '#FFB627'
            : '#CFC6B6';
      ctx.fillText(body, 8, 30 + i * 12);
    });

    // block cursor
    if (char % 2 === 0) {
      const last = visible[visible.length - 1] ?? '';
      const w = Math.min(300, 8 + ctx.measureText(last.slice(0, char)).width);
      ctx.fillStyle = '#7ACB4E';
      ctx.fillRect(w + 2, 30 + 13 * 12 - 8, 5, 9);
    }

    // scanlines + rolling refresh band
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let y = 0; y < canvas.height; y += 3) ctx.fillRect(0, y, canvas.width, 1);
    const band = (performance.now() / 14) % (canvas.height + 60);
    const grad = ctx.createLinearGradient(0, band - 30, 0, band + 30);
    grad.addColorStop(0, 'rgba(255,122,26,0)');
    grad.addColorStop(0.5, 'rgba(255,182,39,0.09)');
    grad.addColorStop(1, 'rgba(255,122,26,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, band - 30, canvas.width, 60);

    texture.needsUpdate = true;
  };

  draw(1);
  return { texture, draw, dispose: () => texture.dispose() };
}

/* ------------------------------------------------------- cartridge label */

export function createCartridgeTexture(project = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 128;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const texture = makeTexture(canvas);

  const art = makeArt({
    seed: project.id ?? 'cart',
    motif: project.art?.motif ?? 'terminal',
    palette: project.palette,
    accent: project.art?.accent,
  });

  ctx.fillStyle = project.cartridgeColor ?? '#FF7A1A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // art block
  const cell = 3;
  const ox = 6;
  const oy = 26;
  ctx.fillStyle = project.palette?.['9'] ?? '#0C0B0A';
  ctx.fillRect(ox - 3, oy - 3, art.w * cell * 0.9 + 6, art.h * cell * 0.55 + 6);
  art.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const c = row[x];
      if (c === '.') continue;
      ctx.fillStyle = project.palette?.[c] ?? '#FF7A1A';
      ctx.fillRect(ox + x * cell * 0.9, oy + y * cell * 0.55, cell, cell * 0.55);
    }
  });

  // title strip
  ctx.fillStyle = '#0A0908';
  ctx.fillRect(0, 0, canvas.width, 20);
  ctx.fillStyle = '#F7F1E4';
  ctx.font = 'bold 8px monospace';
  const title = (project.shortTitle ?? 'PROJECT').toUpperCase().slice(0, 14);
  ctx.fillText(title, 5, 13);
  ctx.fillStyle = '#6E655B';
  ctx.font = '6px monospace';
  ctx.fillText(`${project.category ?? 'BUILD'} / ${project.year ?? ''}`, 5, 116);
  ctx.fillStyle = '#0A0908';
  ctx.fillRect(0, 122, canvas.width, 6);

  texture.needsUpdate = true;
  return { texture, dispose: () => texture.dispose() };
}
