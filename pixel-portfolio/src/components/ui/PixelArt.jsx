import { useMemo } from 'react';
import { makeArt, glyph } from '../../utils/pixelArt.js';
import { runLength, cn } from '../../utils/helpers.js';

/**
 * Renders a generated pixel matrix as SVG. Horizontal runs are merged into
 * single rects, so a 48x30 cover costs ~250 nodes instead of 1440.
 */
export function PixelArt({
  art,
  palette,
  seed = 'seed',
  className,
  cell = 6,
  scan = true,
  glow = false,
  animate = false,
  ...rest
}) {
  const model = useMemo(() => makeArt({ seed, ...art, palette }), [art, palette, seed]);
  const rects = useMemo(() => runLength(model.rows), [model]);
  const w = model.w * cell;
  const h = model.h * cell;

  return (
    <div className={cn('relative isolate overflow-hidden', className)} {...rest}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        className={cn('block h-full w-full', animate && 'motion-safe:[transform:translateZ(0)]')}
        role="img"
        aria-label={art?.label || 'Generated pixel artwork'}
        style={glow ? { filter: 'drop-shadow(0 0 18px rgba(255,122,26,0.25))' } : undefined}
      >
        <rect width={w} height={h} fill={palette?.['9'] ?? '#0C0B0A'} />
        {rects.map((r, i) => (
          <rect
            key={i}
            x={r.x * cell}
            y={r.y * cell}
            width={r.w * cell}
            height={cell}
            fill={palette?.[r.c] ?? '#FF7A1A'}
          />
        ))}
      </svg>
      {scan ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, rgba(0,0,0,0.42) 0 1px, transparent 1px 3px)',
            opacity: 0.55,
          }}
        />
      ) : null}
    </div>
  );
}

/** 12x12 pixel icon rendered from the shared glyph matrix. */
export function Glyph({ name, size = 12, color = 'currentColor', className, title }) {
  const model = useMemo(() => glyph(name), [name]);
  const rects = useMemo(() => runLength(model.rows.map((r) => r.replace(/#/g, '1'))), [model]);
  const dim = size * 12;
  return (
    <svg
      viewBox={`0 0 ${dim} ${dim}`}
      width={size * 12}
      height={size * 12}
      className={cn('block shrink-0', className)}
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ imageRendering: 'pixelated' }}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x * size} y={r.y * size} width={r.w * size} height={size} fill={color} />
      ))}
    </svg>
  );
}

export default PixelArt;
