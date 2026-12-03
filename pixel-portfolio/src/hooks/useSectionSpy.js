import { useEffect, useState } from 'react';

/**
 * Which section is currently on screen — drives the HUD nav indicator.
 * Uses IntersectionObserver (no scroll listeners).
 */
export function useSectionSpy(ids, { rootMargin = '-45% 0px -50% 0px' } = {}) {
  const [active, setActive] = useState(ids[0]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const nodes = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!nodes.length) return undefined;

    const visible = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        });
        if (visible.size) {
          const [top] = [...visible.entries()].sort((a, b) => b[1] - a[1]);
          setActive(top[0]);
        }
      },
      { rootMargin, threshold: [0, 0.15, 0.4, 0.75] }
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [ids, rootMargin]);

  return active;
}
