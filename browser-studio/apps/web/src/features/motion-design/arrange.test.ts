import { expect, it } from 'vitest';
import { layerAt, layerBox, nudge, placed, resized, snap, turned } from './arrange.ts';
import { first, makeLayer } from './paint.ts';

const still = { x: 0, y: 0, size: 100, rotation: 0, opacity: 100 };
const measure = (text: string, size: number) => text.length * size / 2;

it('changes the whole scene, or only this frame once a layer has keyframes', () => {
  const plain = makeLayer('title', 'Headline');
  expect(layerAt(plain, 10, 101).move({ x: 4 })).toEqual({ x: 4 });
  const keyed = { ...plain, keys: [{ ...still, time: 0 }, { ...still, x: 40, time: 1 }] };
  const between = layerAt(keyed, 50, 101, { x: 20, y: 0, size: 100, rotation: 0, opacity: 100 });
  expect(between.move({ y: 5 }).keys).toEqual([keyed.keys[0], { ...still, x: 20, y: 5, time: .5 }, keyed.keys[1]]);
  expect(layerAt(keyed, 100, 101).move({ y: 5 }).keys).toHaveLength(2);
  // Without the worker's values the pose between keyframes is unknown.
  expect(layerAt(keyed, 50, 101).waiting).toBe(true);
});
it('outlines each layer where it is painted', () => {
  const text = { ...makeLayer('text', 'Text 1'), text: 'Hello' };
  const box = layerBox(first, text, 1000, 500, measure);
  expect(box).toEqual({ x: 456.25, y: 229, w: 87.5, h: 42 });
  expect(placed(box, { ...still, x: 10, y: -20, size: 200 }, 1000, 500)).toEqual({ x: 60, y: 30, w: 17.5, h: 16.8 });
  // A layer away from the centre swings around it. The frame is twice as wide as it is tall.
  const turnedBox = placed({ x: 590, y: 240, w: 20, h: 20 }, { ...still, rotation: 90 }, 1000, 500);
  expect([turnedBox.x, turnedBox.y].map(Math.round)).toEqual([50, 70]);
  const title = layerBox(first, makeLayer('title', 'Headline'), 1000, 500, measure);
  expect(title.y + title.h / 2).toBeCloseTo(250);
  expect(layerBox({ ...first, mode: 'chart', rows: 'broken' }, makeLayer('graphic', 'Chart'), 1000, 500, measure).h).toBeGreaterThan(0);
});
it('snaps to the middle, a margin and the first place, and only when close', () => {
  expect(snap('x', 9.4, 0, 40, 20, true)).toEqual({ value: 10, guide: 50 });
  expect(snap('x', -23, 0, 40, 20, true)).toEqual({ value: -23.4, guide: 6.6 });
  expect(snap('x', -23, 0, 40, 20, false)).toEqual({ value: -23, guide: undefined });
  expect(snap('y', .8, 0, 30, 10, true)).toEqual({ value: 0, guide: undefined });
  expect(snap('x', 9.4, 0, 40, 20, true, 0)).toEqual({ value: 9.4, guide: undefined });
  expect(snap('x', 300, 0, 40, 20, true).value).toBe(75);
});
it('keeps size and turn within their limits', () => {
  expect([resized(100, 50, 75), resized(100, 50, 1), resized(100, 0, 500)]).toEqual([150, 10, 200]);
  expect([turned(0, 88), turned(0, 88, true), turned(0, 350), turned(350, 40)]).toEqual([90, 88, -10, 360]);
});
it('moves, sizes and turns by key', () => {
  expect(nudge(still, 'ArrowLeft', false)).toEqual({ x: -1 });
  expect(nudge({ ...still, y: 70 }, 'ArrowDown', true)).toEqual({ y: 75 });
  expect(nudge(still, '+', true)).toEqual({ size: 105 });
  expect(nudge(still, '{', true)).toEqual({ rotation: -15 });
  expect(nudge({ ...still, x: 5, opacity: 40 }, '0', false)).toEqual({ x: 0, y: 0, size: 100, rotation: 0 });
  expect(nudge(still, 'Tab', false)).toBeUndefined();
});
