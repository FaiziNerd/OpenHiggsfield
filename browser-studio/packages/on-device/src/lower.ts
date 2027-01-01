/** Lowers music under a voice. The whole recording is known, so the music is already down when a word starts. */
import { pauseLevel, quietRanges } from './pauses.ts';

interface Range { start: number; end: number }
const DOWN = 0.25; const UP = 0.5;
/** Shorter pauses keep the music down. It would otherwise rise and fall between words. */
const HOLD = 1;
/** Hum and hiss below this never count as a voice. */
const ROOM = -50;

/** When something is heard in levels measured every 10 ms, in seconds. */
export function voiceRanges(levels: Float32Array): Range[] {
  const level = Math.max(ROOM, pauseLevel(levels)); const end = levels.length / 100;
  const ranges: Range[] = [];
  let from = 0;
  // Silence at either edge counts however short it is, so look for every quiet stretch and join what is close.
  for (const quiet of [...quietRanges(levels, level, 0.01), { start: end, end }]) {
    const last = ranges.at(-1);
    if (quiet.start > from) {
      if (last && from - last.end < HOLD) last.end = quiet.start;
      else ranges.push({ start: from, end: quiet.start });
    }
    from = quiet.end;
  }
  // A click is not a voice.
  return ranges.filter(r => r.end - r.start >= 0.08);
}

/** Times and gains for straight lines between `from` and `to`, going down by `depth` dB around each voice. */
export function lowered(voices: Range[], depth: number, from: number, to: number): [number, number][] {
  const low = 10 ** (-depth / 20);
  const line = voices.flatMap(({ start, end }): [number, number][] => [[start - DOWN, 1], [start, low], [end, low], [end + UP, 1]]);
  const at = (t: number) => {
    const i = line.findIndex(([x]) => x > t);
    if (i <= 0) return 1;
    const [a, b] = [line[i - 1]!, line[i]!];
    return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
  };
  return [[from, at(from)], ...line.filter(([t]) => t > from && t < to), [to, at(to)]];
}
