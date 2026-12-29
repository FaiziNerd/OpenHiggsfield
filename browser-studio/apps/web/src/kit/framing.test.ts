import { addClip, changeClip, newEdit, splitAt } from '@openhiggsfield/studio-core';
import { expect, it, vi } from 'vitest';
import { centered, frameBox, paintFramed, subjectAt } from './framing.tsx';
import { parse } from './router.ts';

it('interpolates a moving crop, holds at a cut, clamps edges and pauses in Fit', () => {
  const track = [{ time: 0, x: 20, y: 30, manual: true }, { time: 1, x: 40, y: 50 }, { time: 2, x: 95, y: 50, cut: true }];
  expect(subjectAt(track, .5)).toMatchObject({ x: 30, y: 40 });
  expect(subjectAt(track, 1.99)).toMatchObject({ x: 40 });
  expect(subjectAt(track, 2)).toMatchObject({ x: 95 });
  const frame = { ...centered, track };
  expect(frameBox(200, 100, 100, 100, frame, .5).left).toBe(-10);
  expect(frameBox(200, 100, 100, 100, frame, 2).left).toBe(-100);
  expect(frameBox(200, 100, 100, 100, { ...frame, mode: 'fit' }, 2).left).toBe(0);
});

it('uses a dedicated reframe route with a local media ID', () => {
  const route = parse('ai/video/reframe?use=take');
  expect(route.path).toEqual(['reframe']);
  expect(route.query.get('use')).toBe('take');
});
it('keeps legacy letterboxing and near-matching output ratios', () => {
  expect(frameBox(160, 90, 100, 100)).toEqual({ left: 0, top: 21.875, width: 100, height: 56.25 });
  expect(frameBox(104, 100, 100, 100).left).toBe(-2);
});
it('moves the focal point across the exact overflow of the crop', () => {
  expect(frameBox(200, 100, 100, 100, centered)).toMatchObject({ left: -50, top: 0 });
  expect(frameBox(200, 100, 100, 100, { ...centered, x: 0 }).left).toBeCloseTo(0);
  expect(frameBox(200, 100, 100, 100, { ...centered, x: 100 }).left).toBe(-100);
  expect(frameBox(200, 100, 100, 100, { ...centered, zoom: 200, y: 100 })).toEqual({ left: -150, top: -100, width: 400, height: 200 });
});
it('scales a crop identically between the preview and the rendered movie', () => {
  const framing = { ...centered, x: 27, y: 83, zoom: 123 };
  const a = frameBox(1600, 900, 540, 960, framing);
  const b = frameBox(1600, 900, 1080, 1920, framing);
  expect(Object.values(b)).toEqual(Object.values(a).map((v) => v * 2));
});
it('paints the soft backdrop behind an uncropped image and restores the context', () => {
  const surface = { drawImage: vi.fn(), save: vi.fn(), restore: vi.fn(), canvas: { width: 100, height: 100 }, filter: '' };
  const source = {} as CanvasImageSource;
  paintFramed(surface as unknown as CanvasRenderingContext2D, source, 200, 100, { ...centered, mode: 'blur' });
  expect(surface.drawImage).toHaveBeenCalledTimes(2);
  expect(surface.restore).toHaveBeenCalledOnce();
  expect(surface.drawImage).toHaveBeenLastCalledWith(source, 0, 25, 100, 50);
});
it('keeps a crop across a split, with independent adjustments to the second clip', () => {
  const a = addClip(newEdit(), { assetId: 'photo', kind: 'image', name: 'Photo', full: 60, length: 4, framing: centered });
  const b = splitAt(a, a.clips[0]!.id, 2);
  const c = changeClip(b, b.clips[1]!.id, { framing: { ...centered, zoom: 120 } });
  expect(c.clips.map((clip) => clip.framing?.zoom)).toEqual([100, 120]);
  expect(a.clips).toHaveLength(1);
});
