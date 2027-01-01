import { expect, test } from 'vitest';
import { matchLoudness, measureLoudness, PEAK_CEILING } from '../src/loudness.ts';

const rate = 48000;
const db = (value: number) => 10 ** (value / 20);
/** Consecutive [seconds, dBFS] sections of one sine. */
function tone(sections: [number, number][], hz = 1000, at = rate, phase = 0) {
  const data = new Float32Array(Math.round(sections.reduce((sum, [seconds]) => sum + seconds, 0) * at));
  let from = 0;
  for (const [seconds, level] of sections) {
    const to = from + Math.round(seconds * at);
    for (let i = from; i < to; i++) data[i] = db(level) * Math.sin(2 * Math.PI * hz * i / at + phase);
    from = to;
  }
  return data;
}
const stereo = (data: Float32Array) => [data, data.slice()];
/** Repeatable noise with a slow swell and sharp clicks, closer to speech than a sine is. */
function voice(seconds: number, level: number, click: number) {
  const data = new Float32Array(seconds * rate);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = seed * 16807 % 2147483647;
    data[i] = db(level) * (seed / 1073741823.5 - 1) * (.6 + .4 * Math.sin(2 * Math.PI * i / rate));
    if (i % 24000 === 12000) data[i] = db(click);
  }
  return data;
}

// The minimum requirements in EBU Tech 3341, table 1. Its tolerance is 0.1 LU.
test.each<[string, [number, number][], number]>([
  ['a steady tone', [[20, -23]], -23],
  ['a quieter tone', [[20, -33]], -33],
  ['a quiet start and end', [[10, -36], [60, -23], [10, -36]], -23],
  ['near silence around the programme', [[10, -72], [10, -36], [60, -23], [10, -36], [10, -72]], -23],
  ['a louder middle', [[20, -26], [20.1, -20], [20, -26]], -23],
])('measures %s as EBU Tech 3341 asks', async (_, sections, expected) => {
  const { lufs } = await measureLoudness(stereo(tone(sections)), rate);
  expect(Math.abs(lufs! - expected)).toBeLessThan(.1);
});

test('gives the same answer at 44.1 kHz', async () => {
  const { lufs } = await measureLoudness(stereo(tone([[20, -23]], 1000, 44100)), 44100);
  expect(Math.abs(lufs! + 23)).toBeLessThan(.1);
});

test('finds a peak that lies between two samples', async () => {
  // A quarter of the sample rate, sampled 45 degrees off its crest: every sample reads 3 dB low.
  const data = tone([[1, -6]], rate / 4, rate, Math.PI / 4);
  expect(Math.max(...data)).toBeCloseTo(db(-9.01), 3);
  const { peak } = await measureLoudness([data], rate);
  expect(peak).toBeGreaterThan(-6.4);
  expect(peak).toBeLessThan(-5.8);
});

test('reports silence and very short sounds without inventing a loudness', async () => {
  expect(await measureLoudness(stereo(new Float32Array(rate)), rate)).toEqual({ lufs: null, peak: -Infinity });
  const short = await measureLoudness(stereo(tone([[.3, -12]])), rate);
  expect(short.lufs).toBeNull();
  expect(short.peak).toBeCloseTo(-12, 1);
  const silent = stereo(new Float32Array(rate));
  await matchLoudness(silent, rate, -14);
  expect(silent[0]!.every(value => value === 0)).toBe(true);
});

test('turns a loud mix down by one plain gain', async () => {
  const [left, right] = stereo(tone([[5, -5]])) as [Float32Array, Float32Array];
  const original = left.slice();
  const { before, after } = await matchLoudness([left, right], rate, -14);
  expect(before.lufs!).toBeCloseTo(-5, 1);
  expect(after.lufs!).toBeCloseTo(-14, 5);
  expect((await measureLoudness([left, right], rate)).lufs!).toBeCloseTo(-14, 1);
  const ratio = left[10]! / original[10]!;
  for (let i = 1; i < 200; i++) expect(left[i]!).toBeCloseTo(original[i]! * ratio, 5);
});

test('raises quiet speech to the target and holds its peaks under the ceiling', async () => {
  const data = stereo(voice(8, -22, -8));
  const { before, after } = await matchLoudness(data, rate, -16);
  expect(before.lufs!).toBeLessThan(-20);
  const heard = await measureLoudness(data, rate);
  expect(heard.lufs!).toBeCloseTo(after.lufs!, 3);
  expect(Math.abs(heard.lufs! + 16)).toBeLessThan(.2);
  expect(before.peak - before.lufs! - 16).toBeGreaterThan(PEAK_CEILING);
  expect(heard.peak).toBeLessThan(PEAK_CEILING + .05);
  expect(data[0]).toEqual(data[1]);
});

test('stops short of the target when only heavy limiting would reach it', async () => {
  const data = stereo(voice(8, -40, -1));
  const original = data[0]!.slice();
  const { after } = await matchLoudness(data, rate, -14);
  expect(after.lufs!).toBeLessThan(-20);
  // The peak starts at -1 dB, so the sound around it may rise by the 6 dB of limiting and no more.
  const energy = (samples: Float32Array) => samples.subarray(34000, 35500).reduce((sum, value) => sum + value * value, 0);
  expect(10 * Math.log10(energy(data[0]!) / energy(original))).toBeCloseTo(6, 0);
  expect(after.peak).toBeLessThan(PEAK_CEILING + .05);
});

test('peak protection leaves a clean mix alone and rescues one above full scale', async () => {
  const clean = stereo(tone([[1, -6]]));
  const same = clean[0]!.slice();
  await matchLoudness(clean, rate, 'peak');
  expect(clean[0]).toEqual(same);
  const hot = stereo(tone([[1, 4]]));
  const { before, after } = await matchLoudness(hot, rate, 'peak');
  expect(before.peak).toBeCloseTo(4, 1);
  expect(after.peak).toBeCloseTo(PEAK_CEILING, 5);
  expect((await measureLoudness(hot, rate)).peak).toBeCloseTo(PEAK_CEILING, 1);
});

test('stops when the export is cancelled, before any sample changes', async () => {
  const data = stereo(voice(2, -22, -8));
  const original = data[0]!.slice();
  const control = new AbortController();
  control.abort();
  await expect(matchLoudness(data, rate, -16, control.signal)).rejects.toThrow();
  expect(data[0]).toEqual(original);
});
