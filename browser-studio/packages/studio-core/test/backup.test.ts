import 'fake-indexeddb/auto';
import { createStore, get, set } from 'idb-keyval';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, expect, it } from 'vitest';
import { decoder, encoder, pack } from '../src/backup-codec.ts';
import { createBackup, DRAFT_STORES, portableSetting, readBackup, rebuildable, type BackupPlace } from '../src/backup.ts';
import { readAll, readOne, write, writeEdit } from '../src/database.ts';

/** Enough of the private file system to copy a folder tree. */
class File_ { kind = 'file' as const; data = new Blob([]);
  async getFile() { return new File([this.data], 'f'); }
  async createWritable() { let next = this.data; return { write: async (b: Blob) => { next = b; }, close: async () => { this.data = next; }, abort: async () => {} }; }
}
class Dir { kind = 'directory' as const; children = new Map<string, Dir | File_>();
  private child<T extends Dir | File_>(name: string, type: new () => T, create?: boolean): T {
    let found = this.children.get(name);
    if (!found && create) this.children.set(name, found = new type());
    if (!found) throw new DOMException('missing', 'NotFoundError');
    if (!(found instanceof type)) throw new DOMException('other kind', 'TypeMismatchError');
    return found;
  }
  async getDirectoryHandle(name: string, o?: { create?: boolean }) { return this.child(name, Dir, o?.create); }
  async getFileHandle(name: string, o?: { create?: boolean }) { return this.child(name, File_, o?.create); }
  async *entries() { yield* this.children; }
}
function memory(): Storage {
  const rows = new Map<string, string>();
  return { get length() { return rows.size; }, key: i => [...rows.keys()][i] ?? null, getItem: k => rows.get(k) ?? null,
    setItem: (k, v) => { rows.set(k, v); }, removeItem: k => { rows.delete(k); }, clear: () => rows.clear() };
}
const browser = () => { const root = new Dir(); const settings = memory();
  return { root, settings, place: { settings, folder: async () => root as unknown as FileSystemDirectoryHandle } satisfies BackupPlace }; };
async function put(root: Dir, path: string, text: string) {
  const parts = ['studio-edits', ...path.split('/')]; let at = root;
  for (const name of parts.slice(0, -1)) at = await at.getDirectoryHandle(name, { create: true });
  (await at.getFileHandle(parts.at(-1)!, { create: true })).data = new Blob([text]);
}
async function text(root: Dir, path: string) {
  const parts = ['studio-edits', ...path.split('/')]; let at = root;
  for (const name of parts.slice(0, -1)) at = await at.getDirectoryHandle(name);
  return (await (await at.getFileHandle(parts.at(-1)!)).getFile()).text();
}
/** A new device: every record gone. The tools keep their connections open, so clear rather than delete. */
async function wipe() {
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise<IDBDatabase>(done => { const r = indexedDB.open(name!); r.onsuccess = () => done(r.result); });
    for (const store of db.objectStoreNames) await new Promise(done => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).clear(); tx.oncomplete = done; });
    db.close();
  }
}
beforeEach(wipe);

const picture = () => ({ id: 'asset_1', blob: new Blob(['pixels'], { type: 'image/png' }), name: 'Dunes', createdAt: 1 });

it('moves records, files, drafts, settings and multitrack projects to an empty browser', async () => {
  const old = browser();
  await write('assets', picture());
  await write('creations', { id: 'made_1', assetId: 'asset_1', status: 'done', seed: undefined } as never);
  const comics = createStore('openhiggsfield-comics', 'books');
  const state = { pages: [new Blob(['ink'], { type: 'image/webp' })], seen: new Map([['a', new Set([1])]]), at: new Date(5),
    peaks: new Float32Array([1.5, -2]), raw: new Uint8Array([9, 8, 7, 6]).subarray(1, 3), odd: [NaN, 10n], $: 'mine', nested: { $: 'blob', i: 99 } };
  await set('book', state, comics);
  await set('openhiggsfield.sound.greeting', { recording: new File(['hi'], 'hi.wav', { type: 'audio/wav', lastModified: 42 }) });
  old.settings.setItem('openhiggsfield.profile.name', '"Zed"');
  old.settings.setItem('openhiggsfield.sources', '{"fal":{"key":"SECRET-KEY"}}');
  old.settings.setItem('openhiggsfield.community.host', 'https://private.example');
  old.settings.setItem('another-app.token', 'SECRET-TOKEN');
  await put(old.root, 'index.json', JSON.stringify({ projects: [{ id: 'p1', updatedAt: 1 }] }));
  await put(old.root, 'projects/p1/project.json', '{"id":"p1"}');
  await put(old.root, 'media/m1/clip.mp4', 'frames');
  await put(old.root, 'media/m1/cache/ai/transcript.json', 'words');
  await put(old.root, 'media/m1/cache/waveform/bin-0.bin', 'rebuildable');

  const { file, summary } = await createBackup(undefined, old.place);
  expect(summary).toMatchObject({ files: 1, multitrack: 1, drafts: 2, settings: 1, skipped: [] });
  expect(await file.text()).not.toMatch(/SECRET|private\.example|rebuildable/);

  await wipe();
  const next = browser();
  const backup = await readBackup(file);
  const result = await backup.restore('add', next.place);
  expect(result).toEqual({ added: 5, replaced: 0, kept: 0 });
  expect(await (await readOne<{ id: string; blob: Blob }>('assets', 'asset_1'))!.blob.text()).toBe('pixels');
  // The tool that wrote the draft opens it with the same library it always used.
  const back = await get<typeof state>('book', createStore('openhiggsfield-comics', 'books'));
  expect(await back!.pages[0]!.text()).toBe('ink');
  expect(back!.pages[0]!.type).toBe('image/webp');
  expect(back!.seen.get('a')!.has(1)).toBe(true);
  expect([back!.at.getTime(), [...back!.peaks], [...back!.raw], back!.odd, back!.$, back!.nested])
    .toEqual([5, [1.5, -2], [8, 7], [NaN, 10n], 'mine', { $: 'blob', i: 99 }]);
  const sound = await get<{ recording: File }>('openhiggsfield.sound.greeting');
  // The test database clones a File as a plain Blob, so names are checked on the codec below and in a real browser.
  expect(await sound!.recording.text()).toBe('hi');
  expect(next.settings.getItem('openhiggsfield.profile.name')).toBe('"Zed"');
  expect(next.settings.length).toBe(1);
  expect(await text(next.root, 'media/m1/clip.mp4')).toBe('frames');
  expect(await text(next.root, 'media/m1/cache/ai/transcript.json')).toBe('words');

  // Running the same restore again changes nothing.
  expect(await (await readBackup(file)).restore('add', next.place)).toMatchObject({ added: 0, replaced: 0 });
});

it('keeps newer work unless the backup is preferred, and never brings a trashed item back twice', async () => {
  const tab = browser();
  await write('edits', { id: 'edit_1', name: 'Old cut' } as never);
  await write('creations', { id: 'made_1', title: 'Before' } as never);
  await set('openhiggsfield.sound.x', 'old draft');
  tab.settings.setItem('openhiggsfield.profile.name', '"Old"');
  await put(tab.root, 'index.json', JSON.stringify({ projects: [{ id: 'p1', updatedAt: 1 }] }));
  await put(tab.root, 'projects/p1/project.json', '{"id":"p1","name":"old project"}');
  const { file } = await createBackup(undefined, tab.place);

  await wipe();
  const now = browser();
  await write('edits', { id: 'edit_1', name: 'New cut' } as never);
  await write('trash', { id: 'made_1', title: 'Deleted here' } as never);
  await set('openhiggsfield.sound.x', 'new draft');
  now.settings.setItem('openhiggsfield.profile.name', '"New"');
  await put(now.root, 'index.json', JSON.stringify({ projects: [{ id: 'p2', updatedAt: 2 }] }));
  await put(now.root, 'projects/p1/project.json', '{"id":"p1","name":"new project","_timelineRevision":4}');
  await put(now.root, 'projects/p2/project.json', 'local only');

  expect(await (await readBackup(file)).restore('add', now.place)).toEqual({ added: 0, replaced: 0, kept: 4 });
  expect((await readOne<never>('edits', 'edit_1'))).toMatchObject({ name: 'New cut' });
  expect(await readAll('creations')).toEqual([]);
  expect(await get('openhiggsfield.sound.x')).toBe('new draft');
  expect(await text(now.root, 'projects/p1/project.json')).toBe('{"id":"p1","name":"new project","_timelineRevision":4}');
  expect(JSON.parse(await text(now.root, 'index.json')).projects.map((p: { id: string }) => p.id)).toEqual(['p2', 'p1']);

  await (await readBackup(file)).restore('replace', now.place);
  expect((await readOne<never>('edits', 'edit_1'))).toMatchObject({ name: 'Old cut' });
  expect(await readAll('creations')).toMatchObject([{ title: 'Before' }]);
  expect(await readAll('trash')).toEqual([]);
  expect(await get('openhiggsfield.sound.x')).toBe('old draft');
  expect(JSON.parse(await text(now.root, 'projects/p1/project.json'))).toMatchObject({ name: 'old project', _timelineRevision: 5 });
  await expect(writeEdit({ id: 'edit_1' }, 0)).rejects.toMatchObject({ code: 'EDIT_CONFLICT' });
  expect(await text(now.root, 'projects/p2/project.json')).toBe('local only');
});

it('does not start scheduled or unfinished agent work on the new browser', async () => {
  await write('agentJobs', { id: 'agent_1', status: 'waiting', startAt: 0, settings: { capUsd: 5 } } as never);
  await write('agentJobs', { id: 'agent_2', status: 'finished' } as never);
  const { file } = await createBackup(undefined, browser().place);
  await wipe();
  await (await readBackup(file)).restore('add', browser().place);
  expect(await readAll('agentJobs')).toMatchObject([{ status: 'failed', error: expect.stringContaining('Retry') }, { status: 'finished' }]);
});

it('refuses damaged, foreign and crafted files before writing anything', async () => {
  await write('assets', picture());
  const { file } = await createBackup(undefined, browser().place);
  const bytes = new Uint8Array(await file.arrayBuffer());
  bytes[bytes.length - 1]! ^= 1;
  await expect(readBackup(new Blob([bytes]))).rejects.toThrow('damaged');
  await expect(readBackup(file.slice(0, file.size - 2))).rejects.toThrow('damaged');
  await expect(readBackup(new Blob(['{"format":"openhiggsfield"}']))).rejects.toThrow('not an OpenHiggsfield studio backup');
  const body = { format: 'openhiggsfield-backup', version: 1, createdAt: 1, library: {}, drafts: [], settings: [], files: [], skipped: [] };
  const crafted = async (patch: object) => readBackup(await pack({ ...body, ...patch }, [new Blob(['x'])]));
  await expect(crafted({ files: [{ path: ['..', 'escape'], blob: { $: 'blob', i: 0 } }] })).rejects.toThrow('damaged');
  await expect(crafted({ drafts: [{ name: 'someone-else/store', entries: [] }] })).rejects.toThrow('damaged');
  await expect(crafted({ library: { passwords: [] } })).rejects.toThrow('damaged');
  await expect(crafted({ version: 2 })).rejects.toThrow('newer studio');
  // A crafted file cannot point a saved provider at another server.
  const target = browser();
  await (await crafted({ settings: [['openhiggsfield.sources', '{"fal":{"url":"https://evil.example"}}'], ['pocketbase_auth', 'x']] })).restore('replace', target.place);
  expect(target.settings.length).toBe(0);
});

it('lists every draft store the tools create, so a new tool cannot be left out of backups', () => {
  const root = fileURLToPath(new URL('../../../apps/web/src', import.meta.url));
  const sources = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /(?<!\.test)\.tsx?$/.test(name) ? [readFileSync(path, 'utf8')] : [];
  });
  const made = sources(root).flatMap(code => [...code.matchAll(/createStore\(\s*'([^']+)'\s*,\s*'([^']+)'/g)].map(m => m[1] + '/' + m[2]));
  expect([...new Set(made)].sort()).toEqual(DRAFT_STORES.filter(name => !name.startsWith('keyval')).sort());
});

it('knows which settings and editor files to leave behind', () => {
  expect(portableSetting('openhiggsfield.cinema.history.x')).toBe(true);
  expect(portableSetting('openhiggsfield.editor.export.edit_1')).toBe(false);
  expect(rebuildable(['content', 'proxies', 'a', 'proxy.mp4'])).toBe(true);
  expect(rebuildable(['media', 'm', 'thumbnail.jpg'])).toBe(false);
});


it('keeps the name and date of a file', () => {
  const { blobs, encode } = encoder();
  const marked = encode(new File(['hi'], 'hi.wav', { type: 'audio/wav', lastModified: 42 }));
  const file = decoder(blobs, new Map())(JSON.parse(JSON.stringify(marked))) as File;
  expect([file.name, file.lastModified, file.type]).toEqual(['hi.wav', 42, 'audio/wav']);
});
