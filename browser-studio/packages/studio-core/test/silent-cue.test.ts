import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { write } from '../src/database.ts';
import { exportEditBundle, readEditBundle } from '../src/edit-bundle.ts';
import { changeClip, newEdit, splitAt, syncAnimatic } from '../src/edit.ts';
import type { Clip, Edit } from '../src/library.ts';

const picture: Clip = { id: 'shot', assetId: 'still', kind: 'image', name: 'shot', start: 0, from: 0, length: 4, full: 60, volume: 1 };
// A storyboard line that starts three seconds into its shot.
const voice: Clip = { id: 'voice', assetId: 'line', kind: 'audio', name: 'line', start: 0, from: 0, length: 2, full: 2, volume: 1, follow: { shotId: 'shot', delay: 3 } };
/** Trimming the shot below the delay leaves the line waiting, with no length, until the shot grows again. */
const trimmed = (): Edit => changeClip(syncAnimatic({ ...newEdit('cue'), clips: [picture], sounds: [voice] }), 'shot', { length: 2 });
const assets = async () => {
  for (const [id, type] of [['still', 'image/png'], ['line', 'audio/wav']] as const)
    await write('assets', { id, blob: new Blob(['x'], { type }), name: id, createdAt: 0 } as { id: string });
};

describe('a linked sound that is waiting for a longer shot', () => {
  it('stays linked when the shot is split, and returns when its part grows', async () => {
    await assets();
    expect(trimmed().sounds[0]!.length).toBe(0);
    const split = splitAt(trimmed(), 'shot', 1);
    const [first, second] = split.clips;
    expect(split.sounds[0]!.follow).toEqual({ shotId: second!.id, delay: 2 });
    const grown = changeClip(split, second!.id, { length: 5 });
    expect(grown.sounds[0]).toMatchObject({ start: first!.length + 2, length: 2 });
  });

  it('can still be shared as a timeline file', async () => {
    await assets();
    const file = await exportEditBundle(splitAt(trimmed(), 'shot', 1));
    expect((await readEditBundle(file)).sounds).toBe(1);
  });

  it('shares an edit that already holds a lost, empty sound', async () => {
    await assets();
    const damaged = { ...trimmed(), sounds: [{ ...voice, follow: undefined, length: 0 }] };
    const shared = await readEditBundle(await exportEditBundle(damaged));
    expect([shared.sounds, shared.files]).toEqual([0, 1]);
  });

  it('keeps an audible line where it was, as before', () => {
    const edit = syncAnimatic({ ...newEdit('cue'), clips: [picture], sounds: [voice] });
    const split = splitAt(edit, 'shot', 1);
    expect(split.sounds[0]).toMatchObject({ start: 3, length: 1, follow: undefined });
  });
});
