import { expect, it } from 'vitest';
import { equalCuts, join, layout, resize, seconds, split } from './parts.ts';

it('updates only the two neighbors, keeps timestamps contiguous and prevents tiny cuts', () => {
  const parts = layout([1,2], 3, []);
  const moved = resize(parts, 0, .75);
  expect(moved[2]).toBe(parts[2]);
  expect(moved.map(seconds)).toEqual([.75, 1.25, 1]);
  expect(resize(moved, 0, 1.9)).toBe(moved);
  expect(split(moved, .8)).toBe(moved);
  expect(join(split(moved, 1), 1)).toEqual(moved);
  expect(equalCuts(3, 3)).toEqual([1,2]);
  expect(equalCuts(.3, 12)).toEqual([]);
  const twelve = layout(equalCuts(30, 12), 30, []);
  expect(twelve).toHaveLength(12);
  expect(twelve.every(p => seconds(p) === 2.5)).toBe(true);
  expect(split(twelve, 1)).toBe(twelve);
});
