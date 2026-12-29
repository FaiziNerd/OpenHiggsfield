import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { readAll, writeBundle } from '../src/database.ts';
import { asset, exportBundle, keep, newProject, newShot, projects, readBundle } from '../src/index.ts';

it('reviews before importing, shares repeated sources and preserves unrelated words', async () => {
  const imageId = await keep(new Blob(['image'], { type: 'image/avif' }));
  const original = newProject({ title: imageId, shots: [newShot({ imageId, guideId: imageId, action: 'asset_not_a_file' })] });
  await projects.save(original);
  const out = await exportBundle(original);
  expect(out.missing).toBe(0);
  const json = await out.file.text();
  const count = async () => [(await readAll('projects')).length, (await readAll('assets')).length];
  const before = await count();
  const review = await readBundle(json);
  expect(review).toMatchObject({ title: imageId, shots: 1, files: 1 });
  expect(await count()).toEqual(before);
  const a = await review.importCopy(), b = await review.importCopy(true);
  expect(a.title).toBe(imageId);
  expect(b.title).toBe('Remix of ' + imageId);
  expect(new Set([original.id, a.id, b.id]).size).toBe(3);
  expect(new Set([imageId, a.shots[0]!.imageId, b.shots[0]!.imageId]).size).toBe(3);
  expect(a.shots[0]!.imageId).toEqual(a.shots[0]!.guideId);
  expect(await (await asset(a.shots[0]!.imageId))!.text()).toBe('image');
  expect(projects.find(original.id)).toEqual(original);
});

it('rejects missing, mismatched and undecodable media without changing saved items', async () => {
  const id = await keep(new Blob(['local'], { type: 'image/png' }));
  const project = newProject({ shots: [newShot({ imageId: id })] });
  const file = JSON.parse(await (await exportBundle(project)).file.text());
  const before = await readAll('assets');
  await expect(readBundle(JSON.stringify({ ...file, assets: {} }))).rejects.toThrow('missing');
  await expect(readBundle(JSON.stringify(file), async () => { throw Error('No decoder'); })).rejects.toThrow('No decoder');
  file.assets[id].data = 'not valid!';
  await expect(readBundle(JSON.stringify(file))).rejects.toThrow('incomplete');
  file.assets[id].type = 'video/webm';
  await expect(readBundle(JSON.stringify(file))).rejects.toThrow('not allowed');
  expect(await readAll('assets')).toEqual(before);
});

it('rejects unusable camera shapes, duplicate shots and broken takes', async () => {
  const shot = newShot();
  for (const project of [newProject({ aspect: '1:0' }), newProject({ shots: [shot, shot] }),
    newProject({ shots: [newShot({ extras: { takes: [null] } })] })]) {
    await expect(readBundle(JSON.stringify({ format: 'openhiggsfield', project, assets: {} }))).rejects.toThrow();
  }
});

it.each(['projects', 'edits'] as const)('rolls back every media write on %s failure', async table => {
  const existing = { id: 'kept' };
  const before = await readAll('assets');
  await writeBundle(table, existing, []);
  await expect(writeBundle(table, existing, [{ id: 'temporary', blob: new Blob(['temporary']) }])).rejects.toThrow('storage');
  expect(await readAll('assets')).toEqual(before);
});
