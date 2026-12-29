import 'fake-indexeddb/auto';
import type { Creation, ModelSpec, Provider } from '@openhiggsfield/contracts';
import { beforeAll, expect, it } from 'vitest';
import { readOne, write } from '../src/database.ts';
import {
  addCreation, annotateFiles, asset, creations, deleteForever, generate,
  moveToTrash, restoreFiles, trash,
} from '../src/index.ts';

const archive: Creation = {
  id: 'archive', kind: 'image', status: 'done', prompt: 'blue vase', createdAt: 12,
  model: 'model', modelName: 'Original', provider: 'local', from: 'image', seed: 471,
};
const png = new Blob(['a fixture'], { type: 'image/png' });
const fixture = () => addCreation(png, { kind: 'image', from: 'upload', prompt: 'plain.png', modelName: 'Upload' });

beforeAll(async () => {
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('openhiggsfield', 2);
    open.onupgradeneeded = () => open.result.createObjectStore('creations', { keyPath: 'id' }).put(archive);
    open.onsuccess = () => { open.result.close(); resolve(); };
    open.onerror = () => reject(open.error);
  });
  await Promise.all([creations.load(), trash.load()]);
});

it('upgrades a version 2 library without rewriting prompts, metadata or IDs', async () => {
  expect(creations.find(archive.id)).toEqual(archive);
  expect(trash.items.get()).toEqual([]);
  await annotateFiles([archive.id], { title: '  Vase ', description: 'Matte glaze' });
  await moveToTrash([archive.id]);
  expect(await readOne('creations', archive.id)).toBeUndefined();
  expect(trash.find(archive.id)?.deletedAt).toBeGreaterThan(0);
  await restoreFiles([archive.id]);
  expect(await readOne('creations', archive.id)).toEqual({ ...archive, title: 'Vase', description: 'Matte glaze' });
  expect(await readOne('trash', archive.id)).toBeUndefined();
});

it('rejects a stale selection atomically, including when restored in another tab', async () => {
  const a = await fixture(), b = await fixture();
  await annotateFiles([a.id, b.id], { collection: 'A', favourite: true });
  await moveToTrash([b.id]);
  await expect(annotateFiles([a.id, b.id], { collection: 'B' })).rejects.toThrow('another tab');
  await expect(moveToTrash([a.id, b.id])).rejects.toThrow('another tab');
  await expect(restoreFiles([b.id, a.id])).rejects.toThrow('another tab');
  expect(creations.find(a.id)).toMatchObject({ collection: 'A', favourite: true });
  expect(await readOne('creations', a.id)).toEqual(creations.find(a.id));
  expect(await readOne('trash', b.id)).toEqual(trash.find(b.id));
  await restoreFiles([b.id]);
});

it.each(['boards', 'edits', 'projects', 'flows', 'elements'] as const)(
  'retains a file used by saved %s, even from another tab', async table => {
    const c = await fixture();
    const otherTab = { id: table, nested: [{ assetId: c.assetId }] };
    await moveToTrash([c.id]);
    await write(table, otherTab);
    await deleteForever(c.id);
    expect(await readOne('trash', c.id)).toBeUndefined();
    expect(await readOne('assets', c.assetId!)).toBeDefined();
  });

it('removes orphaned media from the database and the browser cache only on permanent deletion', async () => {
  const c = await fixture();
  await moveToTrash([c.id]);
  expect(await asset(c.assetId)).toBe(png);
  await deleteForever(c.id);
  expect(await readOne('assets', c.assetId!)).toBeUndefined();
  expect(await asset(c.assetId)).toBeUndefined();
});

it('links parents once locally and keeps Library identifiers out of every provider slot', async () => {
  const a = await fixture(), b = await fixture();
  const start = { name: 'a.png', assetId: a.assetId!, blob: png };
  const end = { name: 'b.png', assetId: b.assetId!, blob: png };
  const model = { id: 'm', name: 'M', output: 'image' } as ModelSpec;
  const provider: Provider = {
    id: 'p', name: 'P', about: '', needs: 'key', local: true, inBrowser: true,
    makes: ['image'], models: async () => [model], generate: async request => {
      expect(JSON.stringify(request)).not.toContain('assetId');
      expect(request.start?.blob).toBe(png);
      expect(request.references?.[1]?.name).toBe('b.png');
      return [{ kind: 'image', blob: png }];
    },
  };
  const made = await generate({ model, prompt: 'p', start, end, references: [start, end], audio: start, video: end },
    provider, { key: '', url: '' }, 'image');
  expect(made).toMatchObject({ status: 'done', sourceIds: [a.id, b.id] });
  expect(start.assetId).toBe(a.assetId);
});
