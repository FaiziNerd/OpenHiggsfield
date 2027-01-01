import { expect, it } from 'vitest';
import { summary } from './steady.tsx';

it('reports the shake removed and the width cropped without rounding up to perfect', () => {
  expect(summary({ before: .01, after: .002, zoom: 1.25 })).toEqual({ calmer: 80, crop: 20 });
  expect(summary({ before: .01, after: .00001, zoom: 1 })).toEqual({ calmer: 99, crop: 0 });
  expect(summary({ before: .01, after: .02, zoom: 1.1 })).toEqual({ calmer: 0, crop: 9 });
});
