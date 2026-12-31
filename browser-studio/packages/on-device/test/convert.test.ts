import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readCadence } from '../src/convert.ts';
import { movement } from '../src/interpolate.ts';
import { labelPQ, toPQ } from '../src/hdr.ts';

it('reads all source presentation timestamps from the original preview loop', () => {
  const reel = readFileSync(new URL('../../../apps/web/public/reel/after-hours.mp4', import.meta.url));
  const data = Uint8Array.from(reel).buffer;
  const cadence = readCadence(data);
  expect(cadence?.audio).toBe(false);
  expect(cadence?.times).toHaveLength(121);
  expect(cadence?.duration).toBeCloseTo(121 / 24);
  expect(cadence?.times[1]).toBeCloseTo(1 / 24);
  expect(readCadence(data.slice(0,4))).toBeUndefined();
});

it('maps black to code 64, white to 203 nits and neutral chroma to 512', () => {
  const color = new Uint8ClampedArray(16);
  expect([...toPQ(color, 2, 2)]).toEqual([64,64,64,64,512,512]);
  expect([...toPQ(color.fill(255), 2, 2)]).toEqual([573,573,573,573,512,512]);
  expect(() => toPQ(color, 1, 4)).toThrow('even');
  expect(() => labelPQ(new ArrayBuffer(4))).toThrow('metadata');
});

it('produces intermediate frames while avoiding dissolves across hard cuts', () => {
  const a = new Uint8ClampedArray(64 * 64 * 4);
  const b = a.slice().fill(40);
  const tween = movement(a,b,64,64);
  expect(tween(.25)[0]).toBe(10);
  expect(tween(.75)[0]).toBe(30);
  const jump = movement(a,b.fill(255),64,64);
  expect(jump(.25)).toBe(a);
  expect(jump(.75)).toBe(b);
});
