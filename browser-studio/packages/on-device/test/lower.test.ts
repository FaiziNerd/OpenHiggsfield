import { expect, it } from 'vitest';
import { lowered, voiceRanges } from '../src/lower.ts';

/** Ten seconds at -70 dB, with something louder at the given times. */
const levels = (...parts: [number, number, number][]) => {
  const all = new Float32Array(1000).fill(-70);
  for (const [from, to, dB] of parts) all.fill(dB, from * 100, to * 100);
  return all;
};

it('joins words, separates sentences and ignores clicks and room noise', () => {
  expect(voiceRanges(levels([1, 2, -20], [2.5, 4, -24], [6, 7, -20], [9, 9.03, -20]))).toEqual([{ start: 1, end: 4 }, { start: 6, end: 7 }]);
  expect(voiceRanges(levels([0, 10, -55]))).toEqual([]);
  expect(voiceRanges(levels([0, 10, -20]))).toEqual([{ start: 0, end: 10 }]);
  expect(voiceRanges(levels([0, 1, -20], [9.5, 10, -20]))).toEqual([{ start: 0, end: 1 }, { start: 9.5, end: 10 }]);
});

it('is down when a word starts and back up after it', () => {
  const points = lowered([{ start: 2, end: 4 }], 20, 0, 10);
  expect(points.map(([t, v]) => [t, +v.toFixed(3)])).toEqual([[0, 1], [1.75, 1], [2, .1], [4, .1], [4.5, 1], [10, 1]]);
});

it('starts at the right level when the music enters or ends under a voice', () => {
  const voice = [{ start: 2, end: 4 }];
  expect(lowered(voice, 20, 3, 4.25).map(([t, v]) => [t, +v.toFixed(3)])).toEqual([[3, .1], [4, .1], [4.25, .55]]);
  expect(lowered(voice, 20, 6, 8)).toEqual([[6, 1], [8, 1]]);
});
