import { useEffect, useRef, useState } from 'react';

const SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

/**
 * The Konami easter egg. Returns `{ unlocked, inspect }`.
 *
 * The first full entry unlocks dev mode and turns the layout inspector on. The listener
 * deliberately stays attached afterwards, so entering the code again flips the inspector
 * without re-arming anything — that second pass is what the one-shot overlay answers with
 * a status pill instead of the full cartridge test. Every activation dispatches
 * `pxl:konami` with `{ first, inspect }` so the toast, the fx and the HUD can each react
 * to the same moment without knowing about each other.
 */
export function useKonami() {
  const [unlocked, setUnlocked] = useState(false);
  const [inspect, setInspect] = useState(false);
  const unlockedRef = useRef(false);

  useEffect(() => {
    let pos = 0;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const expected = SEQUENCE[pos];
      if (e.key === expected || (expected.length === 1 && e.key.toLowerCase() === expected)) {
        pos += 1;
        if (pos === SEQUENCE.length) {
          pos = 0;
          const first = !unlockedRef.current;
          const next = !inspect;
          if (first) {
            unlockedRef.current = true;
            setUnlocked(true);
          }
          setInspect(next);
          window.dispatchEvent(new CustomEvent('pxl:konami', { detail: { first, inspect: next } }));
        }
      } else {
        pos = e.key === SEQUENCE[0] ? 1 : 0;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspect]);

  return { unlocked, inspect };
}

/**
 * WebGL availability probe.
 *
 * Returns null while unknown, then true/false. A probe context is explicitly
 * lost the moment it has answered: browsers cap live contexts (commonly 16)
 * and a leaked probe context can be the reason the *real* one fails to be
 * created — under software rendering that is a very easy way to false-
 * negative the whole 3D layer. Context creation also fails transiently while
 * the page is busy, so a short retry ladder runs before we give up.
 */
export function useSupportsWebGL({ attempts = 3, baseDelay = 500 } = {}) {
  const [ok, setOk] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let tries = 0;

    const probe = () => {
      let good = false;
      let gl = null;
      try {
        const c = document.createElement('canvas');
        gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
        good = Boolean(gl && gl.getParameter && gl.getParameter(gl.VERSION));
      } catch {
        good = false;
      }
      try {
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        /* nothing to release */
      }

      if (cancelled) return;
      if (good) {
        setOk(true);
        return;
      }
      tries += 1;
      if (tries >= attempts) {
        setOk(false);
        return;
      }
      timer = window.setTimeout(probe, baseDelay * tries);
    };

    probe();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [attempts, baseDelay]);

  return ok;
}

/** True once the document is visible — avoids rendering a canvas in a background tab. */
export function usePageVisible() {
  const [visible, setVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  return visible;
}
