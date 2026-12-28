import 'fake-indexeddb/auto';
import { addCreation, edits, lengthOf, removeCreation, asset } from '@openhiggsfield/studio-core';
import { expect, it, vi } from 'vitest';
import { assemble, type Sequence } from './sequence.ts';

vi.mock('../../kit/duration.ts', () => ({ lengthOfMedia: async (file: Blob) => file.size }));
const make = (name: string, kind: 'video' | 'image' | 'audio' = 'image') =>
  addCreation(new Blob([name]), { kind, from: 'upload', prompt: name, modelName: 'Local' });
const options: Sequence = { name: ' Dawn ', aspect: '9:16', seconds: 3, transition: 'fade' };

it('packs selected pictures in order and starts a separate sequential sound track', async () => {
  const edit = await assemble([await make('first'), await make('a', 'audio'), await make('film', 'video'),
    await make('end'), await make('bb', 'audio')], options);
  expect(edit).toMatchObject({ name: 'Dawn', aspect: '9:16' });
  expect(edit.clips.map((c) => [c.name, c.start, c.length])).toEqual([['first', 0, 3], ['film', 2.5, 4], ['end', 6, 3]]);
  expect(edit.sounds.map((c) => [c.name, c.start, c.length])).toEqual([['a', 0, 1], ['bb', 1, 2]]);
  expect(lengthOf(edit)).toBe(9);
  expect(edit.clips[0]!.transition).toMatchObject({ kind: 'fade', to: edit.clips[1]!.id });
});

it('uses the same file in an edit and keeps it after removing the Library card', async () => {
  const still = await make('keep');
  const edit = await assemble([still], { ...options, transition: 'cut' });
  await edits.save(edit);
  await removeCreation(still.id);
  expect(edit.clips[0]!.assetId).toBe(still.assetId);
  expect((await asset(still.assetId))?.size).toBe(4);
});

it('rejects missing assets and invalid durations before a timeline can be saved', async () => {
  const still = await make('available');
  await expect(assemble([], options)).rejects.toThrow('Select');
  await expect(assemble([still], { ...options, seconds: NaN })).rejects.toThrow('duration');
  await expect(assemble([still, { ...still, assetId: 'absent' }], options)).rejects.toThrow('unavailable');
});

it('limits both adjacent overlaps for a short middle shot', async () => {
  const edit = await assemble([await make('one'), await make('two'), await make('three')], { ...options, seconds: .5, transition: 'push' });
  expect(edit.clips[1]!.transition!.length + edit.clips[0]!.transition!.length).toBeLessThan(.5);
});
