import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';
import { useCursor } from '../../context/CursorContext.jsx';
import { useSound } from '../../context/SoundContext.jsx';

/* ---------------------------------------------------------------- hover fx */

/** Attach cursor-state + hover sound to any element, declaratively. */
/**
 * Hover/keyboard feedback props: cursor state + UI cues, and optionally the element's
 * own action. `onClick` is folded in rather than left to the call site because these
 * objects get spread over JSX (`{...fx}`), and a spread placed after an `onClick=`
 * replaces it — which is exactly how OPEN INVENTORY and save résumé ended up playing a
 * click and doing nothing else. The action lives in a ref so the returned object keeps
 * its identity across renders (the spread lands on memoised children).
 */
export function useHoverFx(state = 'link', { hoverSound = 'hover', clickSound = 'click', onClick } = {}) {
  const setCursor = useCursor();
  const { play } = useSound();
  const act = useRef(onClick);
  useEffect(() => {
    act.current = onClick;
  }, [onClick]);

  return useMemo(
    () => ({
      onMouseEnter: () => {
        setCursor(state);
        if (hoverSound) play(hoverSound);
      },
      onMouseLeave: () => setCursor('default'),
      onFocus: () => setCursor(state),
      onBlur: () => setCursor('default'),
      onClick:
        clickSound || act.current
          ? (e) => {
              if (clickSound) play(clickSound);
              act.current?.(e);
            }
          : undefined,
    }),
    [state, hoverSound, clickSound, setCursor, play]
  );
}

/* ------------------------------------------------------------------ panel */

export function PixelPanel({ as: Tag = 'div', className, children, hot = false, soft = false, studs = false, glass = false, ...rest }) {
  return (
    <Tag
      className={cn(soft ? 'panel-soft' : 'panel', hot && 'panel-hot', studs && 'studs', glass && 'crt-glass', className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/* ------------------------------------------------------------------ button */

export function PixelButton({
  as: AsComp,
  variant = 'primary',
  className,
  children,
  href,
  external = false,
  onClick,
  sound = 'click',
  cursor = 'button',
  type = 'button',
  ...rest
}) {
  /* A call site may also spread its own useHoverFx result in (the hero does, to pick a
   * different cursor state and cue). Whatever `onClick` arrives that way is the *action*,
   * so it is composed with ours instead of either one winning the spread order.
   */
  const { onClick: spreadClick, ...restNoClick } = rest;
  const fx = useHoverFx(cursor, {
    clickSound: sound,
    onClick: (e) => {
      onClick?.(e);
      spreadClick?.(e);
    },
  });
  const Comp = AsComp || (href ? 'a' : 'button');
  const hrefProps = href
    ? { href, ...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {}) }
    : {};

  return (
    <Comp
      className={cn('btn pxl-target', variant === 'ghost' && 'btn-ghost', className)}
      {...hrefProps}
      {...(href ? {} : { type })}
      {...fx}
      {...restNoClick}
    >
      {children}
    </Comp>
  );
}

/* ------------------------------------------------------------------ glitch */

export function GlitchText({ text, className, as: Tag = 'span' }) {
  return (
    <Tag data-text={text} className={cn('glitch', className)}>
      {text}
    </Tag>
  );
}

/* ------------------------------------------------------------------ reveal */

export function Reveal({ children, delay = 0, y = 22, x = 0, className, once = true, amount = 0.25, as = 'div' }) {
  const reduce = useReducedMotion();
  const MotionTag = typeof as === 'string' ? motion[as] : as;
  return (
    <MotionTag
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y, x, filter: 'blur(5px)' }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0, x: 0, filter: 'blur(0px)' }}
      viewport={{ once, amount }}
      transition={{ duration: reduce ? 0.25 : 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </MotionTag>
  );
}

/* ----------------------------------------------------------------- heading */

export function SectionHeading({ index = 1, total = 6, code, title, lead, right, className, id }) {
  return (
    <header className={cn('relative', className)}>
      <Reveal amount={0.4}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="label label-hot whitespace-nowrap">{code}</span>
          <span className="divider-px h-[4px] min-w-[24px] flex-1 opacity-70" aria-hidden="true" />
          <span className="font-pixel text-[8px] text-smoke">
            {String(index).padStart(2, '0')}·{String(total).padStart(2, '0')}
          </span>
        </div>
      </Reveal>
      <Reveal amount={0.3} delay={0.06}>
        <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <h2 id={id} className="max-w-[24ch] scroll-mt-24 text-[clamp(1.85rem,4.6vw,3.35rem)] font-bold leading-[0.96] text-cream">
            {title}
          </h2>
          {lead ? <p className="max-w-[48ch] text-[14.5px] leading-relaxed text-ash">{lead}</p> : null}
        </div>
      </Reveal>
      {right}
    </header>
  );
}

/* -------------------------------------------------------------------- chips */

export function Tag({ children, className, tone = 'default' }) {
  return <span className={cn('chip', tone === 'hot' && 'chip-hot', className)}>{children}</span>;
}

export function Meter({ value, accent = '#FF7A1A', label, size = 'md', showValue = true, delay = 0 }) {
  const h = size === 'sm' ? 'h-[6px]' : 'h-[10px]';
  return (
    <div className="w-full">
      {label ? (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-bone">{label}</span>
          {showValue ? (
            <span className="font-pixel text-[8px] text-smoke">{String(value).padStart(3, '0')}</span>
          ) : null}
        </div>
      ) : null}
      <div className={cn('relative w-full overflow-hidden bg-coal', h)} aria-hidden="true">
        <motion.div
          className="h-full"
          style={{ background: accent, boxShadow: `0 0 14px -3px ${accent}` }}
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.85, delay, ease: [0.16, 1, 0.3, 1] }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(10,9,8,0.85) 0 2px, transparent 2px 5px)',
          }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ marquee */

export function Marquee({ items, className, speed = 34, reverse = false }) {
  const reduce = useReducedMotion();
  const row = useMemo(() => [...items, ...items], [items]);
  return (
    <div className={cn('relative flex overflow-hidden', className)} aria-hidden="true">
      <div
        className="flex w-max shrink-0 items-center gap-8"
        style={
          reduce
            ? undefined
            : { animation: `marquee ${speed}s linear infinite`, animationDirection: reverse ? 'reverse' : 'normal' }
        }
      >
        {row.map((item, i) => (
          <span key={`${item}-${i}`} className="flex items-center gap-8 whitespace-nowrap">
            <span className="font-pixel text-[9px] uppercase tracking-[0.16em] text-smoke">{item}</span>
            <span className="h-[5px] w-[5px] bg-burnt" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- misc layers */

export function ScanBars({ className }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(180deg, rgba(255,122,26,0.05) 0 1px, transparent 1px 4px)',
        }}
      />
    </div>
  );
}

export const NoiseOverlay = memo(function NoiseOverlay({ opacity = 0.045 }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-[60] mix-blend-soft-light"
      aria-hidden="true"
      style={{
        opacity,
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")",
      }}
    />
  );
});

/* ------------------------------------------------------------------ links */

export function ExternalLink({ href, children, className, label }) {
  const fx = useHoverFx('link');
  const { play } = useSound();
  const onClick = useCallback(() => play('click'), [play]);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className={cn(
        'group inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-amber underline-offset-4 transition-colors hover:text-cream',
        className
      )}
      {...fx}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
