/** Finds the quiet stretches of a recording from its level alone. No model, and nothing to download. */
const STEP = 0.01;
const FLOOR = -100;

/** Loudness in dB every 10 ms, measured over 30 ms so one quiet wave crest does not look like a pause. */
export function soundLevels(samples: Float32Array, rate: number) {
  const hop = Math.round(rate * STEP);
  const energy = new Float64Array(Math.ceil(samples.length / hop));
  for (let i = 0; i < samples.length; i++) energy[Math.floor(i / hop)]! += samples[i]! ** 2;
  return Float32Array.from(energy, (_, i) => {
    const from = Math.max(0, i - 1); const to = Math.min(energy.length, i + 2);
    let sum = 0;
    for (let n = from; n < to; n++) sum += energy[n]!;
    const count = Math.min(samples.length, to * hop) - from * hop;
    return Math.max(FLOOR, 10 * Math.log10(sum / count + 1e-10));
  });
}

/** A level between the room and the voice. Without a clear gap between them it stays well below the voice. */
export function pauseLevel(levels: Float32Array) {
  const sorted = levels.toSorted();
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? FLOOR;
  const voice = at(0.95);
  return Math.round(Math.max(-70, Math.min(voice - 12, Math.max(voice - 30, at(0.1) + 6))));
}

/** Stretches in seconds that stay below the level for at least `shortest` seconds. */
export function quietRanges(levels: Float32Array, level: number, shortest: number) {
  const ranges: { start: number; end: number }[] = [];
  let start = -1;
  for (let i = 0; i <= levels.length; i++) {
    const quiet = i < levels.length && levels[i]! < level;
    if (quiet && start < 0) start = i;
    if (quiet || start < 0) continue;
    if ((i - start) * STEP >= shortest - 1e-6) ranges.push({ start: Math.round(start * STEP * 1000) / 1000, end: Math.round(i * STEP * 1000) / 1000 });
    start = -1;
  }
  return ranges;
}
