import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { addClip, editSources, exportBundle, exportEditBundle, keep, newEdit, newProject, newShot, notesFor, projectSources, readBundle, readEditBundle } from '../src/index.ts';

const blob = (text: string, type: string) => keep(new Blob([text], { type }));

it('notes footage that no clip plays, sound that is off everywhere and files outside the timeline', () => {
  expect(notesFor('video', 10, [{ from: 0, to: 10 }])).toEqual([]);
  expect(notesFor('video', 10, [{ from: 6, to: 10 }, { from: 0, to: 6.05 }])).toEqual([]);
  expect(notesFor('video', 10, [{ from: 0, to: 4 }, { from: 6, to: 10 }])).toEqual(['trimmed']);
  expect(notesFor('video', 10, [{ from: 2, to: 10 }])).toEqual(['trimmed']);
  expect(notesFor('audio', 4, [{ from: 0, to: 4, silent: true }])).toEqual(['muted']);
  expect(notesFor('audio', 4, [{ from: 0, to: 4, silent: true }, { from: 0, to: 4 }])).toEqual([]);
  expect(notesFor('image', 60, [{ from: 0, to: 3, silent: true, hidden: true }])).toEqual(['hidden']);
  expect(notesFor('video', 10, [])).toEqual(['unused']);
});

it('lists each original in an edit once with its full size', async () => {
  const video = await blob('long video', 'video/mp4'), voice = await blob('voice', 'audio/wav'), still = await blob('png', 'image/png'), made = await blob('render', 'video/mp4');
  let edit = addClip(newEdit(), { name: 'Trip', kind: 'video', assetId: video, full: 10, length: 4 });
  edit = addClip(edit, { name: 'Trip again', kind: 'video', assetId: video, full: 10, length: 2 });
  edit = addClip(edit, { name: 'Card', kind: 'image', assetId: still, full: 60, length: 3 });
  edit = addClip(edit, { name: 'Voice', kind: 'audio', assetId: voice, full: 3, length: 3 });
  edit.sounds[0]!.volume = 0;
  edit.moments = [{ id: 'm', kind: 'render', start: 0, length: 1, strength: 50, x: 50, y: 50, fade: 0, render: { assetId: made, from: 0, full: 1, label: 'Masked sky' } }];
  const files = await editSources(edit);
  expect(files).toEqual([
    { id: video, name: 'Trip', kind: 'video', size: 10, notes: ['trimmed'] },
    { id: still, name: 'Card', kind: 'image', size: 3, notes: [] },
    { id: voice, name: 'Voice', kind: 'audio', size: 5, notes: ['muted'] },
    { id: made, name: 'Masked sky', kind: 'video', size: 6, notes: [] },
  ]);
  expect((await readEditBundle(await exportEditBundle(edit))).files).toBe(files.length);
  edit.clips[0]!.assetId = 'asset_gone';
  expect((await editSources(edit))[0]!.size).toBeUndefined();
});

it('finds files in earlier takes and saved data of a film, matching the exported project', async () => {
  const face = await blob('face', 'image/png'), now = await blob('now', 'image/png'), old = await blob('old clip', 'video/mp4'), extra = await blob('extra', 'image/webp');
  const shot = newShot({ title: 'Dunes', imageId: now });
  shot.extras = { takes: [{ ...shot, id: 't1', label: 'Take 1', imageId: now, videoId: old }], tool: { imageId: extra } };
  const project = newProject({ shots: [shot], characters: [{ id: 'c', name: 'Mara', description: '', wardrobe: '', imageId: face }] });
  const files = await projectSources(project);
  expect(files).toEqual([
    { id: face, name: 'Mara', kind: 'image', size: 4, notes: [] },
    { id: now, name: 'Dunes', kind: 'image', size: 3, notes: [] },
    { id: old, name: 'Dunes · Take 1', kind: 'video', size: 8, notes: ['earlier'] },
    { id: extra, name: 'Other saved file', kind: 'image', size: 5, notes: ['earlier'] },
  ]);
  expect((await readBundle(await (await exportBundle(project)).file.text())).files).toBe(files.length);
  expect(await projectSources(newProject({ shots: [newShot()] }))).toEqual([]);
});
