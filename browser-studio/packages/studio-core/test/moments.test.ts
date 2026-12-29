import { expect, it } from 'vitest';
import { addClip, lengthOf, momentAt, newEdit, newMoment, splitAt, trimMoment } from '../src/index.ts';

it('creates a range on the picture track near the end and clamps both handles', () => {
  const m = newMoment('light', 16, 4);
  expect(m).toMatchObject({ start: 3.75, length: 0.25 });
  expect(trimMoment(m, 'start', -2, 4)).toMatchObject({ start: 0, length: 4 });
  expect(trimMoment(m, 'end', 25, 4)).toMatchObject({ start: 3.75, length: 0.25 });
  expect(trimMoment(m, 'end', 0, 4)).toMatchObject({ length: 0.05 });
});

it('moves an entire interval without losing its duration or leaving the timeline', () => {
  const m = newMoment('colour', 0, 9);
  expect(trimMoment(m, 'move', 8, 9)).toMatchObject({ start: 6, length: 3 });
  expect(trimMoment(m, 'move', -3, 9)).toMatchObject({ start: 0, length: 3 });
  expect(trimMoment(m, 'move', 1, 2)).toMatchObject({ start: 0, length: 2 });
});

it('uses a half-open interval and applies a proportional fade on both edges', () => {
  const m = { ...newMoment('light', 1, 5), length: 2, fade: 25 };
  expect(momentAt(m, 0.9)).toBeUndefined();
  expect(momentAt(m, 1)?.power).toBe(0);
  expect(momentAt(m, 1.25)?.power).toBe(0.25);
  expect(momentAt(m, 2)?.power).toBe(0.5);
  expect(momentAt(m, 2.75)?.power).toBe(0.25);
  expect(momentAt(m, 3)).toBeUndefined();
});

it('reverses a camera move with the same framing and a smooth midpoint', () => {
  const m = { ...newMoment('camera', 1, 3), x: 20, y: 70 };
  expect(momentAt(m, 1)).toMatchObject({ power: 0, x: 0.2, y: 0.7 });
  expect(momentAt(m, 2)?.power).toBe(0.25);
  expect(momentAt(m, 1.5)?.power).toBe(momentAt({ ...m, strength: -50 }, 2.5)?.power);
});

it('keeps a moment across a picture cut and never extends the movie to fit an effect', () => {
  const edit = addClip(newEdit(), { name: 'shot', kind: 'image', length: 5, full: 60, assetId: 'photo' });
  edit.moments = [newMoment('angle', 1, 5), newMoment('focus', 4, 15)];
  const result = splitAt(edit, edit.clips[0]!.id, 2.2);
  expect(result.clips).toHaveLength(2);
  expect(result.moments).toEqual(edit.moments);
  expect(lengthOf(result)).toBe(5);
});
