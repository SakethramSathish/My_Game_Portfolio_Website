import { useEffect } from 'react';

/**
 * Freeze background scroll while a modal is open, without the layout jumping
 * when the scrollbar disappears.
 */
export function useLockBodyScroll(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    const { body, documentElement } = document;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    const gap = window.innerWidth - documentElement.clientWidth;

    body.classList.add('is-locked');
    body.style.overflow = 'hidden';
    if (gap > 0) body.style.paddingRight = `${gap}px`;

    return () => {
      body.classList.remove('is-locked');
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, [locked]);
}
