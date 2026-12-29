import { it, expect } from 'vitest';
import { patchTracker } from '../src/follow.ts';

function target(x: number, light = 40) {
  const data = new Uint8ClampedArray(160 * 90 * 4);
  data.fill(light);
  for (let y = 38; y <= 52; y++) for (let i = x - 7; i <= x + 7; i++) {
    if (i < 0) continue;
    const offset = (y * 160 + i) * 4;
    data.set([230, 8 * (7 + y - 45), 10 * (7 + x - i), 255], offset);
  }
  return data;
}
it('finds a translated detail, locates it after a cut and obeys a manual correction', () => {
  const next = patchTracker(160, 90);
  expect(next(target(40), 0, { x: 25, y: 50 })).toMatchObject({ manual: true });
  expect(next(target(46), .1).x).toBeCloseTo(100 * 46 / 159, 1);
  const cut = next(target(113, 170), .2);
  expect(cut.cut).toBe(true);
  expect(cut.x).toBeCloseTo(100 * 113 / 159, 1);
  expect(next(target(-25, 240), .3)).toMatchObject({ x: cut.x, lost: true });
  expect(next(target(60), .4, { x: 37, y: 51 })).toMatchObject({ manual: true, x: 37, y: 51 });
});
