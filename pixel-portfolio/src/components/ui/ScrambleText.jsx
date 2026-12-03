import { useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/helpers.js';

const CHARS = '▚▞█▓▒░#%&@$*01<>/\\|=+-ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Pixel-scramble text reveal: every glyph rolls through noise before locking.
 * Used by the boot logo and the hero name.
 */
export default function ScrambleText({
  text,
  className,
  start = true,
  speed = 30,
  lockEvery = 2,
  reduced = false,
  as: Tag = 'span',
}) {
  const chars = useRef(text.split(''));
  const [out, setOut] = useState(() => (reduced || !start ? text : ''));
  const [done, setDone] = useState(reduced);

  useEffect(() => {
    if (reduced) {
      setOut(text);
      setDone(true);
      return undefined;
    }
    if (!start) return undefined;

    let frame = 0;
    let raf;
    const total = text.length;
    chars.current = text.split('');

    const tick = () => {
      frame += 1;
      const locked = Math.floor(frame / lockEvery);
      const next = chars.current
        .map((c, i) => {
          if (c === ' ') return ' ';
          if (i < locked) return c;
          return CHARS[Math.floor(Math.random() * CHARS.length)];
        })
        .join('');
      setOut(next);
      if (locked > total) {
        setOut(text);
        setDone(true);
        return;
      }
      raf = window.setTimeout(tick, speed);
    };
    raf = window.setTimeout(tick, 40);

    return () => window.clearTimeout(raf);
  }, [text, start, speed, lockEvery, reduced]);

  return (
    <Tag className={cn(className)} aria-label={text}>
      <span aria-hidden="true">{out || '\u00A0'}</span>
    </Tag>
  );
}
