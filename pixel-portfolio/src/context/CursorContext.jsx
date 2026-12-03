import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import PixelCursor from '../components/cursor/PixelCursor.jsx';
import { useIsTouch } from '../hooks/useMediaQuery.js';

const CursorCtx = createContext({ state: 'default', set: () => {}, pulse: () => {} });

/**
 * Cursor state is a single global value: any component can ask the pointer to
 * change shape without owning pointer math. The custom cursor only mounts for
 * fine pointers (mouse/trackpad) — touch devices keep native behaviour, and so
 * does any pointer that we cannot confirm is being tracked.
 */
export function CursorProvider({ children }) {
  const isTouch = useIsTouch();
  const enabled = !isTouch;
  const [state, setState] = useState('default');

  /*
   * `enabled` only decides whether the custom pointer is mounted at all. The class
   * that HIDES the native cursor (`html.has-cursor`) is applied by PixelCursor, and
   * only after it has proved it can follow the pointer — hiding the native cursor on
   * a fine-pointer device was unconditional, so in any frame that swallowed pointer
   * events the visitor was left with no visible cursor and no way to aim.
   */
  useEffect(() => {
    const root = document.documentElement;
    if (enabled) return undefined;
    root.classList.remove('has-cursor');
    root.setAttribute('data-cursor-armed', '0');
    return undefined;
  }, [enabled]);

  // Anyone tabbing around gets the native pointer back.
  useEffect(() => {
    const root = document.documentElement;
    const onKey = (e) => {
      if (e.key === 'Tab') root.classList.add('keyboard-nav');
    };
    const onPointer = () => root.classList.remove('keyboard-nav');
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  const set = useCallback((next) => setState(next || 'default'), []);
  const pulse = useCallback(() => {
    setState((s) => s);
    window.dispatchEvent(new CustomEvent('pxl:click'));
  }, []);

  const value = useMemo(() => ({ state, set, pulse, enabled }), [state, set, pulse, enabled]);

  return (
    <CursorCtx.Provider value={value}>
      {children}
      {enabled ? <PixelCursor state={state} /> : null}
    </CursorCtx.Provider>
  );
}

/** Direct control: `const setCursor = useCursor(); setCursor('project')` */
export const useCursor = () => useContext(CursorCtx).set;

/** Props bundle for hand-rolled elements: {...useCursorTarget('link')} */
export function useCursorTarget(state = 'link', { onBlurState = 'default' } = {}) {
  const set = useCursor();
  return useMemo(
    () => ({
      onMouseEnter: () => set(state),
      onMouseLeave: () => set(onBlurState),
      onFocus: () => set(state),
      onBlur: () => set(onBlurState),
    }),
    [state, onBlurState, set]
  );
}
