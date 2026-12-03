import { useEffect, useRef, useState } from 'react';

/**
 * Types `text` out one character at a time. Honors reduced motion by printing
 * instantly, and never runs before `start` is true (used to sequence sections).
 */
export function useTypewriter(text, { speed = 22, start = true, delay = 0, reduced = false } = {}) {
  const [shown, setShown] = useState(reduced || !start ? text : '');
  const [done, setDone] = useState(reduced || !start);
  const idx = useRef(0);

  useEffect(() => {
    if (reduced) {
      setShown(text);
      setDone(true);
      return undefined;
    }
    if (!start) return undefined;
    idx.current = 0;
    setShown('');
    setDone(false);

    let timer;
    const startTimer = setTimeout(function tick() {
      idx.current += 1;
      setShown(text.slice(0, idx.current));
      if (idx.current >= text.length) {
        setDone(true);
        return;
      }
      timer = setTimeout(tick, speed);
    }, delay);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(timer);
    };
  }, [text, speed, start, delay, reduced]);

  return { shown, done };
}
