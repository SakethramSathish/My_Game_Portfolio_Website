/**
 * The cabinet's two loops, written as note tables and synthesized by `utils/audio.js`.
 *
 * Why note tables instead of audio files: no payload, no codec, no asset URL that can
 * rot, and the loop can start and stop on the exact tick a run does. It also means the
 * only music on this site is music whose *composition* nobody owns.
 *
 *   BLOCKLINE — "Korobeiniki", a Russian folk tune (Kryukov's poem, traditional melody,
 *               first published 1861) and the theme every Tetris-shaped game is remembered
 *               for. Public domain as a composition; nothing here is copied from any
 *               recording or arrangement.
 *   SERP.EXE  — an original loop written for this project. The classic phone Snake had no
 *               background music at all, and the tunes added in later Nokia versions are
 *               still under copyright, so there is no "original" to transcribe. This is
 *               the same register — one square lead over an alternating bass — composed
 *               rather than quoted.
 *
 * Timing: melodies are a flat list of [note, eighths] and the scheduler in audio.js owns
 * the clock, so nothing here knows about milliseconds or the AudioContext.
 */

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** `A4` -> 440. Returns 0 for a rest (`-`), which the scheduler skips. */
export function hzOf(name) {
  if (!name || name === '-') return 0;
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) return 0;
  const semi = LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semi;
  return 440 * 2 ** ((midi - 69) / 12);
}

function midiOf(name) {
  const h = hzOf(name);
  return h ? Math.round(69 + 12 * Math.log2(h / 440)) : 0;
}

/** Root -> root, fifth, octave, fifth: the one bass pattern both loops use. */
function bassBar(root, stepsPerBar) {
  const m = midiOf(root);
  const name = (n) => `${SHARP[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
  const each = stepsPerBar / 4;
  return [name(m), name(m + 7), name(m + 12), name(m + 7)].map((n) => [n, each]);
}

/**
 * Expand a track into `[[notes starting on eighth 0], [...]]` so the scheduler can look up
 * the next eighth in one index. Each note is { hz, dur, gain, type }.
 */
export function compile(track) {
  const at = Array.from({ length: track.total }, () => []);
  let cursor = 0;
  const lay = (line, gain, type) => {
    cursor = 0;
    for (const [name, steps] of line) {
      const start = cursor;
      cursor += steps;
      const hz = hzOf(name);
      if (!hz) continue; // rest
      if (start >= track.total) return; // guard: a long line must not wrap onto bar 0
      at[start % track.total].push({ hz, dur: (steps * track.stepMs) / 1000, gain, type });
    }
    if (cursor !== track.total && process.env.NODE_ENV !== 'production') {
      // a line that does not fill the loop would silently drift on every repeat
      // eslint-disable-next-line no-console
      console.warn(`music: a ${track.label} line is ${cursor} eighths, the loop is ${track.total}`);
    }
  };
  lay(track.lead, track.leadGain ?? 0.6, track.leadType ?? 'square');
  const bass = track.bassRoots.flatMap((root) => bassBar(root, track.stepsPerBar ?? 8));
  lay(bass, track.bassGain ?? 0.34, 'triangle');
  return at;
}

const cache = new Map();
export function compiled(id) {
  const track = TRACKS[id];
  if (!track) return null;
  if (!cache.has(id)) cache.set(id, { ...track, at: compile(track) });
  return cache.get(id);
}

const EIGHTHS = 8; // one 4/4 bar of eighths

export const TRACKS = {
  /* Korobeiniki: the theme, then the same contour a third up — the traditional tune's own
   * trick. 8 bars x 8 eighths. */
  korobeiniki: {
    label: 'KOROBENIKI',
    credit: 'traditional russian · public domain',
    stepMs: 118,
    total: EIGHTHS * 8,
    stepsPerBar: EIGHTHS,
    leadType: 'square',
    leadGain: 0.6,
    bassGain: 0.34,
    busGain: 0.22,
    bassRoots: ['A2', 'A2', 'E2', 'A2', 'C2', 'G2', 'E2', 'A2'],
    lead: [
      ['E5', 2], ['B4', 1], ['C5', 1], ['D5', 2], ['C5', 1], ['B4', 1],
      ['A4', 2], ['A4', 1], ['C5', 1], ['E5', 2], ['B4', 1], ['C5', 1],
      ['D5', 2], ['C5', 1], ['B4', 1], ['A4', 2], ['A4', 1], ['C4', 1],
      ['E4', 2], ['A4', 1], ['B4', 1], ['E5', 3], ['-', 1],
      ['G5', 2], ['D5', 1], ['E5', 1], ['F5', 2], ['E5', 1], ['D5', 1],
      ['C5', 2], ['C5', 1], ['E5', 1], ['G5', 2], ['D5', 1], ['E5', 1],
      ['F5', 2], ['E5', 1], ['D5', 1], ['C5', 2], ['C5', 1], ['E5', 1],
      ['G5', 2], ['F5', 1], ['E5', 1], ['D5', 4],
    ],
  },

  /* Serp: an original. Arpeggio up, scale down, four bars, then a variation that ends on
   * the open fifth so the loop point is invisible. */
  serp: {
    label: 'SERP LOOP',
    credit: 'original · written for this site',
    stepMs: 104,
    total: EIGHTHS * 8,
    stepsPerBar: EIGHTHS,
    leadType: 'square',
    leadGain: 0.5,
    bassGain: 0.3,
    busGain: 0.2,
    bassRoots: ['A2', 'F2', 'C2', 'G2', 'A2', 'F2', 'E2', 'E2'],
    lead: [
      ['A4', 1], ['C5', 1], ['E5', 1], ['A5', 2], ['E5', 1], ['C5', 1], ['A4', 1],
      ['F5', 1], ['C5', 1], ['A4', 1], ['C5', 1], ['F5', 2], ['E5', 1], ['C5', 1],
      ['G4', 1], ['C5', 1], ['E5', 1], ['G5', 2], ['E5', 1], ['C5', 1], ['G4', 1],
      ['A4', 1], ['B4', 1], ['C5', 1], ['D5', 1], ['E5', 3], ['-', 1],
      ['A5', 1], ['E5', 1], ['C5', 1], ['A4', 1], ['F4', 1], ['A4', 1], ['C5', 1], ['F5', 1],
      ['E5', 1], ['C5', 1], ['A4', 2], ['G4', 1], ['A4', 1], ['C5', 1], ['E5', 1],
      ['G5', 1], ['E5', 1], ['C5', 1], ['G4', 1], ['B4', 1], ['D5', 1], ['G5', 1], ['D5', 1],
      ['A4', 1], ['B4', 1], ['C5', 1], ['E5', 1], ['A4', 4],
    ],
  },
};
