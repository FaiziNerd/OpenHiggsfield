import { expect, it } from 'vitest';
import { pauseLevel, quietRanges, soundLevels } from '../src/pauses.ts';

const rate = 16000;
/** Alternating voice and room, each [seconds, amplitude]. */
function recording(parts: [number, number][]) {
  const out: number[] = [];
  for (const [seconds, amplitude] of parts) for (let i = 0; i < seconds * rate; i++) out.push(amplitude * Math.sin(i * 2 * Math.PI * 220 / rate));
  return Float32Array.from(out);
}
const find = (samples: Float32Array, shortest = 0.5) => { const levels = soundLevels(samples, rate); return quietRanges(levels, pauseLevel(levels), shortest); };

it('measures the level of a tone and of digital silence', () => {
  const levels = soundLevels(recording([[1, 0.5], [1, 0]]), rate);
  expect(levels).toHaveLength(200);
  expect(levels[50]).toBeCloseTo(-9.03, 1);
  expect(levels[150]).toBeCloseTo(-100, 1);
});
it('finds pauses to within 20 ms in a clean and in a noisy room', () => {
  for (const room of [0, 0.005]) {
    const ranges = find(recording([[0.6, room], [1, 0.4], [0.8, room], [1, 0.3], [0.3, room], [1, 0.4]]));
    expect(ranges).toHaveLength(2);
    expect(Math.abs(ranges[0]!.start)).toBeLessThan(0.001);
    expect(Math.abs(ranges[0]!.end - 0.6)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ranges[1]!.start - 1.6)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(ranges[1]!.end - 2.4)).toBeLessThanOrEqual(0.02);
  }
});
it('finds nothing in steady sound and includes a pause that lasts to the end', () => {
  expect(find(recording([[3, 0.2]]))).toEqual([]);
  expect(find(recording([[2, 0.2], [1, 0]])).at(-1)!.end).toBe(3);
  expect(find(new Float32Array())).toEqual([]);
});
it('respects the shortest pause', () => {
  const samples = recording([[1, 0.4], [0.8, 0], [1, 0.4]]);
  expect(find(samples, 0.7)).toHaveLength(1);
  expect(find(samples, 0.9)).toHaveLength(0);
});
