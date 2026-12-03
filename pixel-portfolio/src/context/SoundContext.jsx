import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createAudioEngine } from '../utils/audio.js';

const KEY = 'pxl:sound';
const SoundCtx = createContext({
  enabled: false,
  canToggle: true,
  toggle: () => {},
  play: () => {},
  music: () => false,
  musicId: () => null,
});

/**
 * Opt-in UI audio. Off by default, never auto-plays, persisted in
 * localStorage, and every cue is synthesized on demand.
 */
export function SoundProvider({ children }) {
  const [enabled, setEnabled] = useState(false);
  const engineRef = useRef(null);
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(KEY) === 'on');
    } catch {
      /* storage blocked — stay off */
    }
    hydrated.current = true;
  }, []);

  const engine = () => {
    if (!engineRef.current) engineRef.current = createAudioEngine();
    return engineRef.current;
  };

  useEffect(() => () => engineRef.current?.dispose?.(), []);

  const play = useCallback((name) => {
    if (!enabled) return;
    engine().play(name);
  }, [enabled]);

  /*
   * Background loops for the cabinet. Passing an id asks for that track; passing null (or
   * having sound off) silences it. Returns whether the loop is actually running, which is
   * false before the first gesture — the cabinet shows that honestly instead of pretending.
   */
  const music = useCallback(
    (id) => {
      if (!enabled || !id) {
        engine().stopMusic();
        return false;
      }
      return engine().startMusic(id);
    },
    [enabled]
  );

  const musicId = useCallback(() => engine().musicId?.() ?? null, []);

  // distinguishes a user flip from a hydration-driven one
  const userToggled = useRef(false);

  const toggle = useCallback(() => {
    userToggled.current = true;
    setEnabled((v) => {
      const next = !v;
      try {
        localStorage.setItem(KEY, next ? 'on' : 'off');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  /*
   * Runs on hydration too, and hydration is NOT a gesture: only park/wake the graph
   * here, and spend the confirmation blip on a flip the user actually made. Playing
   * unconditionally is what used to create a suspended AudioContext on load.
   */
  useEffect(() => {
    if (!hydrated.current) return;
    engine().setActive(enabled);
    if (enabled && userToggled.current) {
      userToggled.current = false;
      engine().play('toggle');
    }
  }, [enabled]);

  const value = useMemo(
    () => ({ enabled, toggle, play, music, musicId }),
    [enabled, toggle, play, music, musicId]
  );
  return <SoundCtx.Provider value={value}>{children}</SoundCtx.Provider>;
}

export const useSound = () => useContext(SoundCtx);
