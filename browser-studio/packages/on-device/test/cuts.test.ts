import { expect, it } from 'vitest';
import { components, frameScore, selectCuts } from '../src/cuts.ts';

it('compares HSV channels equally without the alpha channel', () => {
  const red = components(new Uint8ClampedArray([255, 0, 0, 255]));
  const green = components(new Uint8ClampedArray([0, 255, 0, 0]));
  expect([...red]).toEqual([0, 255, 255]);
  expect([...green]).toEqual([60, 255, 255]);
  expect(frameScore(red, green)).toEqual(20);
  const gray = components(new Uint8ClampedArray([80, 80, 80, 255]));
  expect([...gray]).toEqual([0, 0, 80]);
  expect(frameScore(gray, gray)).toBe(0);
});
it('ignores a small red shift across the hue boundary but keeps a cut to black', () => {
  const nearRed = components(new Uint8ClampedArray([255, 0, 8, 255]));
  const red = components(new Uint8ClampedArray([255, 0, 0, 255]));
  const black = components(new Uint8ClampedArray([0, 0, 0, 255]));
  expect(frameScore(nearRed, red)).toBe(1 / 3);
  expect(frameScore(red, nearRed)).toBe(1 / 3);
  expect(selectCuts([
    { time: 1, score: frameScore(nearRed, red) },
    { time: 2, score: frameScore(red, black) },
  ], 3)).toEqual([2]);
});
it('retains the stronger jump through a flash and drops short end fragments', () => {
  const frames = [[.1, 100], [.5, 12], [1, 30], [1.03, 60], [2, 27], [2.95, 90]]
    .map(([time, score]) => ({ time: time!, score: score! }));
  expect(selectCuts(frames, 3)).toEqual([1.03, 2]);
  expect(selectCuts(frames, 3, 40)).toEqual([1.03]);
});
it('chooses the strongest eleven boundaries from a thirty-second reference', () => {
  const candidates = Array.from({ length: 29 }, (_, i) => ({ time: i+1, score: 30+i }));
  expect(selectCuts(candidates, 30)).toEqual([19,20,21,22,23,24,25,26,27,28,29]);
});
