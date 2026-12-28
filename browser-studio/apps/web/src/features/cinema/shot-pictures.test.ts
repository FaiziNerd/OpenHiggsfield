import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { keep, newProject, newShot, withDrawing } from '@openhiggsfield/studio-core';
import { shotPictures } from './shot-pictures.ts';

vi.mock('../../kit/paint.ts', () => ({ flatten: async () => new Blob(['marked'], { type: 'image/png' }) }));

const slot = { key: 'file', accept: 'image', required: false, max: 1, list: false } as const;
it('routes the guide first, respecting start, references and character slots', async () => {
  const guide = new Blob(['guide'], { type: 'image/png' }); const real = new Blob(['real'], { type: 'image/png' });
  const shot = newShot({ characterIds: ['a'], guideId: await keep(guide), imageId: await keep(real) });
  const p = newProject({ characters: [{ id: 'a', imageId: shot.imageId, name: 'A', description: '', wardrobe: '' }] });
  for (const kind of ['image', 'video'] as const) {
    const one = await shotPictures(p, shot, kind, { references: slot }); expect(one.references).toHaveLength(1); expect(one.references![0]!.blob).toBe(guide);
    expect((await shotPictures(p, shot, kind, { start: slot })).start?.blob).toBe(guide);
    await expect(shotPictures(p, shot, kind, {})).rejects.toThrow(/cannot use a guide/);
  }
  const both = await shotPictures(p, shot, 'image', { references: { ...slot, max: 2 } });
  expect(both.references!.map((r) => r.name)).toEqual([shot.title, 'A']);
  expect((await shotPictures(p, { ...shot, guideId: undefined }, 'video', { start: slot })).start?.blob).toBe(real);
  await expect(shotPictures(p, { ...shot, guideId: 'asset_gone' }, 'video', { start: slot })).rejects.toThrow(/missing/);
});

it('sends the marked picture before the guide and never drops one of them quietly', async () => {
  const guide = new Blob(['guide'], { type: 'image/png' }); const p = newProject({});
  const mark = { tool: 'arrow' as const, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], colour: '#ff0000', size: 8 };
  const plain = newShot({ guideId: await keep(guide), imageId: await keep(new Blob(['real'], { type: 'image/png' })) });
  const marked = withDrawing(plain, { marks: [mark], send: true, note: '' }); const clean = withDrawing(plain, { marks: [mark], send: false, note: '' });
  const two = await shotPictures(p, marked, 'image', { references: { ...slot, max: 2 } });
  expect(two.references![0]!.name).toBe('marked.png'); expect(two.references![1]!.blob).toBe(guide);
  const split = await shotPictures(p, marked, 'video', { start: slot, references: slot }); expect(split.start!.name).toBe('marked.png'); expect(split.references![0]!.blob).toBe(guide);
  await expect(shotPictures(p, marked, 'video', { start: slot })).rejects.toThrow(/one picture/);
  await expect(shotPictures(p, { ...marked, guideId: undefined }, 'image', {})).rejects.toThrow(/cannot use a picture/);
  expect((await shotPictures(p, clean, 'video', { start: slot })).start!.blob).toBe(guide);
});
