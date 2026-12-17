import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createAudioEngine, DEFAULT_VOLUME } from '../utils/audio.js';

const KEY = 'pxl:sound';
const VKEY = 'pxl:volume';
const clamp01Store = (raw) => {
  if (raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
};
const readVolume = () => {
  try {
    const v = clamp01Store(localStorage.getItem(VKEY));
    return v === null ? DEFAULT_VOLUME : v;
  } catch {
    return DEFAULT_VOLUME; // storage blocked: the shipped default is the answer
  }
};
const SoundCtx = createContext({
  enabled: false,
  canToggle: true,
  volume: DEFAULT_VOLUME,
  setVolume: () => {},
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
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME);
  const engineRef = useRef(null);
  const hydrated = useRef(false);
  // the level to hand a freshly created engine, read at creation time rather than captured in a
  // callback: the fader can move before any context exists, and the new context must not reset to
  // the default mid-session just because the user raised it while sound was still off.
  const volumeRef = useRef(DEFAULT_VOLUME);

  useEffect(() => {
    try {
      setEnabled(localStorage.getItem(KEY) === 'on');
    } catch {
      /* storage blocked — stay off */
    }
    const v = readVolume();
    volumeRef.current = v;
    setVolumeState(v);
    hydrated.current = true;
  }, []);

  const engine = () => {
    if (!engineRef.current) {
      engineRef.current = createAudioEngine();
      engineRef.current.setVolume?.(volumeRef.current);
    }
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

  /*
   * Level is stored whether or not sound is on, and the engine is only touched if one already
   * exists — creating one here would be creating an AudioContext off a slider drag with the site
   * muted, which is precisely the thing `sound.mjs` exists to catch. The persisted value is applied
   * by `engine()` the first time a real gesture builds the context.
   */
  const setVolume = useCallback((next) => {
    const n = Number(next);
    const v = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : volumeRef.current;
    volumeRef.current = v;
    setVolumeState(v);
    try {
      localStorage.setItem(VKEY, String(v));
    } catch {
      /* storage blocked — the level holds for this visit */
    }
    engineRef.current?.setVolume?.(v);
  }, []);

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
    () => ({ enabled, toggle, play, music, musicId, volume, setVolume }),
    [enabled, toggle, play, music, musicId, volume, setVolume]
  );
  return <SoundCtx.Provider value={value}>{children}</SoundCtx.Provider>;
}

export const useSound = () => useContext(SoundCtx);
