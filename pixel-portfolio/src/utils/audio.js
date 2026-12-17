/**
 * Tiny synthesized UI audio engine.
 *
 * No audio files: every sound is built from oscillators + noise on demand, so
 * the payload stays ~0 kB. Nothing ever auto-plays:
 *   - the engine is only switched on by the SND control, and a context is only
 *     created while a user gesture is active (`canStart`), so a returning visitor
 *     whose preference is stored as ON never triggers a pre-gesture AudioContext;
 *   - disabling suspends the graph instead of leaving a silent audio thread running.
 *
 * The cabinet's background loops live here too (`startMusic`), on their own gain bus, so
 * they obey the same two rules as every cue and can be silenced between one eighth note
 * and the next. Note tables come from `utils/music.js`.
 */

import { compiled } from './music.js';

const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

/**
 * The site's headline level. One number, because everything audible — every UI cue and both cabinet
 * tracks — runs through a single master gain, so the HUD fader is a master control rather than a
 * per-sound setting. The context and the volume control both start here; nothing hardcodes 0.2 twice.
 */
export const DEFAULT_VOLUME = 0.2;

const clamp01 = (n) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null);

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let music = null;
  let volume = DEFAULT_VOLUME;

  /**
   * A context created outside a user gesture is born `suspended` and Chrome logs
   * an autoplay warning, so nothing is built until a gesture is in progress. After
   * the first successful creation the context stays usable for the whole visit.
   * `navigator.userActivation` is Chromium/Firefox; where it is missing we assume
   * the call site is a gesture (every cue is triggered by one).
   */
  function canStart() {
    if (ctx) return true;
    if (!AC) return false;
    const ua = typeof navigator !== 'undefined' ? navigator.userActivation : undefined;
    return !ua || ua.isActive === true;
  }

  function ensure() {
    if (!canStart()) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;   // whatever the fader was last set to, including before a context existed
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume?.()?.catch?.(() => {});
    return ctx;
  }

  function tone({ freq = 440, to = null, dur = 0.08, type = 'square', gain = 0.5, delay = 0 }) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.12, gain = 0.22, hp = 800 }) {
    const c = ensure();
    if (!c) return;
    const frames = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start();
  }

  /* ------------------------------------------------------------------ music */

  /**
   * A lookahead scheduler, not a `setInterval` that plays a note when it fires: the
   * melody is handed to the audio clock in ~0.3 s slices, so a busy main thread cannot
   * make it stutter, and the short horizon is what lets `stopMusic` be immediate.
   */
  function startMusic(id) {
    const track = compiled(id);
    if (!track) return false;
    const c = ensure();
    if (!c) return false; // no gesture yet — the cabinet asks again on the next state change
    if (music?.id === id) return true;
    stopMusic();

    const bus = c.createGain();
    bus.gain.value = track.busGain ?? 0.2;
    bus.connect(master);

    const stepSec = track.stepMs / 1000;
    const state = { id, bus, step: 0, at: c.currentTime + 0.08, timer: 0 };

    const tick = () => {
      // a throttled background tab leaves `at` far in the past; without this the loop
      // would catch up by playing a hundred notes at once
      if (state.at < c.currentTime) state.at = c.currentTime + 0.05;
      while (state.at < c.currentTime + 0.3) {
        for (const n of track.at[state.step % track.total]) {
          const t0 = state.at;
          const dur = Math.min(n.dur, stepSec * 3.6);
          const osc = c.createOscillator();
          const g = c.createGain();
          osc.type = n.type;
          osc.frequency.setValueAtTime(n.hz, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(n.gain, t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.05, dur * 0.92));
          osc.connect(g).connect(bus);
          osc.start(t0);
          osc.stop(t0 + dur + 0.02);
        }
        state.at += stepSec;
        state.step += 1;
      }
    };

    tick();
    state.timer = window.setInterval(tick, 90);
    music = state;
    return true;
  }

  function stopMusic() {
    if (!music) return;
    const { bus, timer } = music;
    music = null;
    window.clearInterval(timer);
    /*
     * Notes already queued on the graph would still play, so the bus is faded out rather
     * than trusted to have looked ahead only a little. Disconnecting after the fade keeps
     * the graph clean for the next loop.
     */
    try {
      if (ctx) {
        bus.gain.cancelScheduledValues?.(ctx.currentTime);
        bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
        bus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
      }
      window.setTimeout(() => bus.disconnect(), 140);
    } catch {
      try {
        bus.disconnect();
      } catch {
        /* already gone */
      }
    }
  }

  const cues = {
    hover: () => tone({ freq: 660, dur: 0.03, gain: 0.22, type: 'square' }),
    click: () => {
      tone({ freq: 880, to: 440, dur: 0.09, gain: 0.62 });
      noise({ dur: 0.06, gain: 0.16, hp: 2000 });
    },
    open: () => {
      tone({ freq: 320, to: 900, dur: 0.13, gain: 0.52, type: 'square' });
      tone({ freq: 640, to: 1800, dur: 0.1, gain: 0.1, type: 'triangle', delay: 0.02 });
    },
    close: () => tone({ freq: 700, to: 180, dur: 0.11, gain: 0.48, type: 'sawtooth' }),
    type: () => tone({ freq: 1200 + Math.random() * 400, dur: 0.014, gain: 0.14 }),
    toggle: () => tone({ freq: 520, to: 760, dur: 0.05, gain: 0.42 }),
    error: () => tone({ freq: 180, to: 90, dur: 0.22, gain: 0.45, type: 'sawtooth' }),
    // easter egg: a coin in, then the results jingle
    coin: () => {
      tone({ freq: 1180, dur: 0.05, gain: 0.5, type: 'square' });
      tone({ freq: 1570, dur: 0.13, gain: 0.44, type: 'square', delay: 0.05 });
    },
    // the cabinet: coin in, one bug cleared, one run terminated
    insert: () => {
      tone({ freq: 990, dur: 0.05, gain: 0.46, type: 'square' });
      tone({ freq: 1320, dur: 0.07, gain: 0.4, type: 'square', delay: 0.055 });
    },
    blip: () => tone({ freq: 1240, to: 1660, dur: 0.05, gain: 0.4, type: 'square' }),
    die: () => {
      tone({ freq: 380, to: 70, dur: 0.42, gain: 0.5, type: 'sawtooth' });
      noise({ dur: 0.3, gain: 0.12, hp: 260 });
    },
    fanfare: () =>
      [523, 659, 784, 1046].forEach((f, i) =>
        tone({ freq: f, dur: 0.17, gain: 0.36, delay: 0.16 + i * 0.09, type: 'square' })
      ),
    success: () => {
      [523, 659, 784, 1046].forEach((f, i) =>
        tone({ freq: f, dur: 0.09, gain: 0.3, delay: i * 0.07, type: 'square' })
      );
    },
    boot: () => {
      tone({ freq: 110, to: 220, dur: 0.5, gain: 0.22, type: 'triangle' });
      noise({ dur: 0.4, gain: 0.07, hp: 400 });
    },
  };

  return {
    play(name) {
      const fn = cues[name];
      if (fn) fn();
    },
    /** Park or wake the audio graph without throwing the context away. */
    setActive(on) {
      if (!on) stopMusic(); // a suspended context would keep every note it was handed
      if (!ctx) return;
      const p = (on ? ctx.resume?.() : ctx.suspend?.());
      if (p && typeof p.catch === 'function') p.catch(() => {});
    },
    /**
     * Master level, 0..1. Returns the level actually stored, so a caller can reflect reality instead of
     * its own input. It deliberately does NOT touch `ensure()`: setting the fader before a gesture must
     * stay a number, because a context built outside a user activation is the autoplay warning this
     * whole file exists to avoid. The value is picked up by `ensure()` when a context does arrive.
     * Assigning `gain.value` rather than ramping it: automation queued on a suspended context fires the
     * instant it wakes, so a slider drag done while sound was off would jump the level on enable.
     */
    setVolume(v) {
      const n = clamp01(v);
      if (n !== null) {
        volume = n;
        if (master) master.gain.value = volume;
      }
      return volume;
    },
    volume: () => volume,
    /** The level the master is holding right now, for gates and for the readout. */
    gain: () => (master ? master.gain.value : null),
    /** Loop the cabinet's soundtrack. False means "not yet": no gesture, or sound is off. */
    startMusic,
    stopMusic,
    musicId() {
      return music?.id ?? null;
    },
    dispose() {
      stopMusic();
      ctx?.close?.();
      ctx = null;
      master = null;
    },
  };
}
