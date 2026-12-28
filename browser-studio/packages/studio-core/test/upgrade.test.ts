import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { enqueue, listJobs, projects } from '../src/index.ts';

it('adds the agent queue without rewriting films in a version 1 database', async () => {
  const original = { version: 1, id: 'original', title: 'Old film', shots: [{ id: 'first', action: 'Fog rolls in.', extras: { takes: [] } }], updatedAt: 1 };
  await new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('openhiggsfield', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('projects', { keyPath: 'id' }).put(original);
    open.onsuccess = () => { open.result.close(); resolve(); }; open.onerror = () => reject(open.error);
  });
  await enqueue('Write a scene', 'film'); await projects.load();
  expect(projects.find(original.id)).toEqual(original); expect(await listJobs()).toHaveLength(1);
});
