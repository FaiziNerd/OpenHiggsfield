/**
 * One file with everything the studio keeps in this browser, and the way back.
 * Restoring never deletes. Provider keys and server addresses are never read or written.
 */
import { bufferRefs, damaged, decoder, encoder, fingerprint, pack, unpack, Unportable } from './backup-codec.ts';
import { editRevision, open, TABLES, type Table } from './database.ts';

export const DEFAULT_STORE = 'keyval-store/keyval';
/** Every place outside the main database where a tool keeps work. A test compares this list with the source. */
export const DRAFT_STORES = [
  DEFAULT_STORE,
  'openhiggsfield-ad-library/ads', 'openhiggsfield-ad-renders/renders', 'openhiggsfield-arena/ballots',
  'openhiggsfield-camera/drafts', 'openhiggsfield-comics/books', 'openhiggsfield-contests/events',
  'openhiggsfield-creative-drafts/drafts', 'openhiggsfield-episodes/series', 'openhiggsfield-guided-v1/movies',
  'openhiggsfield-motion/designs', 'openhiggsfield-pictures/drafts', 'openhiggsfield-series/shows',
  'openhiggsfield-storyboard/drafts',
] as const;
/** The multitrack editor's folder in the browser's private file system. */
const EDITOR_FOLDER = 'studio-edits';

// The default store and localStorage are shared with any other page on this origin, so take only the studio's names.
const ownName = (key: unknown): key is string => typeof key === 'string' && /^(openhiggsfield|studio|playable|learn)[.-]/.test(key);
// Keys and addresses could send a later request, with its key, somewhere else. Markers belong to one tab.
const PRIVATE_SETTINGS = ['openhiggsfield.sources', 'openhiggsfield.community.host', 'openhiggsfield.agent.tab', 'openhiggsfield.editor.export.', 'openhiggsfield.backup.'];
export const portableSetting = (key: string) => ownName(key) && !PRIVATE_SETTINGS.some(name => key === name || (name.endsWith('.') && key.startsWith(name)));

export interface BackupPlace {
  settings?: Storage | undefined;
  /** The browser's private file system, where this browser has one. */
  folder?: (() => Promise<FileSystemDirectoryHandle | undefined>) | undefined;
}
function here(): BackupPlace {
  let settings: Storage | undefined;
  try { settings = globalThis.localStorage; } catch { /* Blocked: there are no settings to copy. */ }
  return { settings, folder: typeof globalThis.navigator?.storage?.getDirectory === 'function' ? () => navigator.storage.getDirectory() : undefined };
}

type Row = { id: string };
type Entry = [key: unknown, value: unknown];
interface Body {
  format: 'openhiggsfield-backup'; version: 1; createdAt: number;
  library: Partial<Record<Table, unknown[]>>;
  drafts: { name: string; entries: unknown[] }[];
  settings: [string, string][];
  files: { path: string[]; blob: unknown }[];
  skipped: string[];
}
export interface BackupSummary {
  createdAt: number; bytes: number;
  files: number; projects: number; edits: number; canvases: number; multitrack: number; drafts: number; settings: number;
  /** Things that could not be copied. */
  skipped: string[];
}
type Progress = (done: number, total: number) => void;

const requested = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const finished = (tx: IDBTransaction) => new Promise<void>((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onabort = () => reject(tx.error ?? new Error('The browser stopped the change.'));
});

/** Opens a tool's store, creating it exactly as idb-keyval would so the tool can still use it. */
async function draftDatabase(name: string, create: boolean): Promise<{ db: IDBDatabase; store: string } | undefined> {
  const [database, store] = name.split('/') as [string, string];
  if (!create && typeof indexedDB.databases === 'function' && !(await indexedDB.databases()).some(item => item.name === database)) return;
  const request = indexedDB.open(database);
  request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store); };
  const db = await requested(request);
  if (db.objectStoreNames.contains(store)) return { db, store };
  db.close();
  if (create) throw new Error('A saved draft store has an unexpected shape. Reload the studio and try again.');
}

async function readLibrary() {
  const db = await open();
  // One transaction, so records and the files they point at match each other.
  const tx = db.transaction([...TABLES], 'readonly');
  const rows = TABLES.map(table => requested(tx.objectStore(table).getAll()));
  const all = await Promise.all(rows);
  return Object.fromEntries(TABLES.map((table, i) => [table, all[i]!])) as Record<Table, Row[]>;
}

async function readDrafts(name: string): Promise<Entry[]> {
  const opened = await draftDatabase(name, false);
  if (!opened) return [];
  try {
    const store = opened.db.transaction(opened.store, 'readonly').objectStore(opened.store);
    const [keys, values] = await Promise.all([requested(store.getAllKeys()), requested(store.getAll())]);
    return keys.map((key, i): Entry => [key, values[i]]).filter(([key]) => name !== DEFAULT_STORE || ownName(key));
  } finally { opened.db.close(); }
}

const missing = (error: unknown) => (error as Error)?.name === 'NotFoundError' || (error as Error)?.name === 'TypeMismatchError';
/** Thumbnails, waveforms and proxies are made again from the originals. Transcripts and captions are kept. */
export const rebuildable = (path: string[]) =>
  (path[0] === 'media' && path[2] === 'cache' && path.length > 3 && path[3] !== 'ai') || (path[0] === 'content' && path[1] === 'proxies') || /\.(tmp|crswap)$/.test(path.at(-1) ?? '');

async function walk(folder: FileSystemDirectoryHandle, path: string[], found: { path: string[]; file: File }[]) {
  const entries = (folder as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries();
  for await (const [name, handle] of entries) {
    const at = [...path, name];
    if (rebuildable(at)) continue;
    if (handle.kind === 'directory') await walk(handle as FileSystemDirectoryHandle, at, found);
    else found.push({ path: at, file: await (handle as FileSystemFileHandle).getFile() });
  }
}
async function editorFiles(place: BackupPlace) {
  const found: { path: string[]; file: File }[] = [];
  if (!place.folder) return found;
  let folder: FileSystemDirectoryHandle;
  try {
    const root = await place.folder();
    if (!root) return found;
    folder = await root.getDirectoryHandle(EDITOR_FOLDER);
  } catch (error) {
    if (missing(error)) return found;
    throw new Error('The multitrack projects could not be read. Close the Editing Room and try again.');
  }
  await walk(folder, [], found);
  return found;
}

function summarize(body: Body, bytes: number): BackupSummary {
  const count = (table: Table) => body.library[table]?.length ?? 0;
  return {
    createdAt: body.createdAt, bytes,
    files: count('creations'), projects: count('projects'), edits: count('edits'), canvases: count('flows'),
    multitrack: body.files.filter(file => file.path.length === 3 && file.path[0] === 'projects' && file.path[2] === 'project.json').length,
    drafts: body.drafts.reduce((sum, store) => sum + store.entries.length, 0),
    settings: body.settings.length, skipped: body.skipped,
  };
}

export async function createBackup(progress?: Progress, place: BackupPlace = here()) {
  const { blobs, encode } = encoder();
  const skipped: string[] = [];
  const body: Body = { format: 'openhiggsfield-backup', version: 1, createdAt: Date.now(), library: {}, drafts: [], settings: [], files: [], skipped };
  const library = await readLibrary();
  for (const table of TABLES) if (library[table].length) body.library[table] = library[table].map(row => encode(row));
  for (const name of DRAFT_STORES) {
    const entries: unknown[] = [];
    for (const [key, value] of await readDrafts(name)) {
      try { entries.push(encode([key, value])); }
      catch (error) {
        if (!(error instanceof Unportable)) throw error;
        skipped.push(`A saved item in ${name.split('/')[0]}: ${String(key)}`);
      }
    }
    if (entries.length) body.drafts.push({ name, entries });
  }
  const settings = place.settings;
  if (settings) for (let i = 0; i < settings.length; i++) {
    const key = settings.key(i);
    const value = key !== null && portableSetting(key) ? settings.getItem(key) : null;
    if (key !== null && value !== null) body.settings.push([key, value]);
  }
  body.files = (await editorFiles(place)).map(({ path, file }) => ({ path, blob: encode(file) }));
  const file = await pack(body, blobs, progress);
  return { file, summary: summarize(body, file.size) };
}

const rowId = (value: unknown): value is Row => !!value && typeof value === 'object' && typeof (value as Row).id === 'string' && !!(value as Row).id;
const safeName = (name: unknown) => typeof name === 'string' && !!name && name !== '.' && name !== '..' && !/[/\\\0]/.test(name);

function checkBody(header: Record<string, unknown>): Body {
  if (header.format !== 'openhiggsfield-backup') throw new Error('That is not an OpenHiggsfield studio backup.');
  if (header.version !== 1) throw new Error('This backup comes from a newer studio. Reload to update, then try again.');
  const body = header as unknown as Body;
  const lists = [body.drafts, body.settings, body.files, body.skipped];
  if (!body.library || typeof body.library !== 'object' || lists.some(list => !Array.isArray(list)) || !Number.isFinite(body.createdAt)) throw damaged();
  const library = body.library as Record<string, unknown>;
  for (const table of Object.keys(library))
    if (!(TABLES as readonly string[]).includes(table) || !Array.isArray(library[table])) throw damaged();
  for (const store of body.drafts) if (!(DRAFT_STORES as readonly string[]).includes(store?.name) || !Array.isArray(store.entries)) throw damaged();
  for (const pair of body.settings) if (!Array.isArray(pair) || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') throw damaged();
  for (const item of body.files) if (!Array.isArray(item?.path) || !item.path.length || !item.path.every(safeName)) throw damaged();
  return body;
}

/** A schedule or a request in flight must not start spending money because it moved to another browser. */
function parked(job: Row & { status?: string; settings?: object }) {
  if (job.status !== 'waiting' && job.status !== 'running') return job;
  return { ...job, status: 'failed', error: 'Restored from a backup. Retry it if you still want it to run.' };
}
const TWINS: Partial<Record<Table, Table>> = { creations: 'trash', trash: 'creations', projects: 'projectTrash', projectTrash: 'projects' };

export type RestoreMode = 'add' | 'replace';
export interface Restored {
  added: number; replaced: number;
  /** Left alone because this browser already has its own version. */
  kept: number;
}

async function restoreLibrary(rows: Record<Table, Row[]>, mode: RestoreMode, tally: Restored) {
  const db = await open();
  const tx = db.transaction([...TABLES], 'readwrite');
  const done = finished(tx);
  const present = new Map<Table, Set<IDBValidKey>>();
  let waiting = TABLES.length;
  const apply = () => {
    for (const table of TABLES) for (const row of rows[table]) {
      const twin = TWINS[table];
      const exists = present.get(table)!.has(row.id);
      const moved = !!twin && present.get(twin)!.has(row.id);
      // Files are never rewritten in "add" mode, and count towards no total: they belong to a record.
      if ((exists || moved) && mode === 'add') { if (table !== 'assets') tally.kept++; continue; }
      if (moved) tx.objectStore(twin).delete(row.id);
      const store = tx.objectStore(table);
      if (table === 'edits' && exists) {
        // A tab opened before this restore must not be able to save over the restored cut.
        const current = store.get(row.id);
        current.onsuccess = () => store.put({ ...row, _revision: editRevision(current.result) + 1 });
      } else store.put(table === 'agentJobs' ? parked(row) : row);
      if (table !== 'assets') tally[exists || moved ? 'replaced' : 'added']++;
    }
  };
  for (const table of TABLES) {
    const request = tx.objectStore(table).getAllKeys();
    request.onsuccess = () => {
      present.set(table, new Set(request.result));
      if (--waiting) return;
      try { apply(); } catch { tx.abort(); }
    };
  }
  try { await done; }
  catch (error) {
    throw new Error((error as Error)?.name === 'QuotaExceededError' ? 'This browser has no space left for the Library. Free some space and restore again.'
      : 'The Library could not be restored. Nothing in it was changed.');
  }
}

async function restoreDrafts(name: string, entries: Entry[], mode: RestoreMode, tally: Restored) {
  const opened = (await draftDatabase(name, true))!;
  try {
    const tx = opened.db.transaction(opened.store, 'readwrite');
    const done = finished(tx);
    const store = tx.objectStore(opened.store);
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      try {
        const present = new Set(keys.result.map(key => JSON.stringify(key)));
        for (const [key, value] of entries) {
          if (name === DEFAULT_STORE && !ownName(key)) continue;
          // The revision mark of a shared draft follows the draft it belongs to.
          const mark = typeof key === 'string' && key.endsWith('.revision');
          const owner = mark ? (key as string).slice(0, -'.revision'.length) : key;
          const exists = present.has(JSON.stringify(owner));
          if (exists && mode === 'add') { if (!mark) tally.kept++; continue; }
          store.put(value, key as IDBValidKey);
          if (!mark) tally[exists ? 'replaced' : 'added']++;
        }
      } catch { tx.abort(); }
    };
    await done;
  } finally { opened.db.close(); }
}

async function directory(from: FileSystemDirectoryHandle, path: string[], create: boolean) {
  let at = from;
  for (const name of path) at = await at.getDirectoryHandle(name, { create });
  return at;
}
async function existing(from: FileSystemDirectoryHandle, path: string[]): Promise<File | 'folder' | undefined> {
  try {
    const parent = await directory(from, path.slice(0, -1), false);
    try { return await (await parent.getFileHandle(path.at(-1)!)).getFile(); }
    catch (error) {
      if ((error as Error).name !== 'TypeMismatchError') throw error;
      return 'folder';
    }
  } catch (error) { if ((error as Error).name === 'NotFoundError') return; throw error; }
}
async function writeFile(root: FileSystemDirectoryHandle, path: string[], data: Blob) {
  const handle = await (await directory(root, path.slice(0, -1), true)).getFileHandle(path.at(-1)!, { create: true });
  const stream = await handle.createWritable();
  try { await stream.write(data); await stream.close(); }
  catch (error) { await stream.abort().catch(() => {}); throw error; }
}

/** The editor lists projects from index.json, so restored ones have to be named there. */
async function mergedIndex(local: Blob, incoming: Blob, mode: RestoreMode) {
  type Index = { projects: { id: string; updatedAt: number }[] };
  const read = async (blob: Blob) => {
    try { const data = JSON.parse(await blob.text()) as Index; return Array.isArray(data.projects) ? data : undefined; }
    catch { return undefined; }
  };
  const [mine, theirs] = await Promise.all([read(local), read(incoming)]);
  // An unreadable index is rebuilt by the editor from the project folders.
  if (!theirs) return local;
  if (!mine) return incoming;
  const rows = new Map(mine.projects.map(row => [row.id, row]));
  for (const row of theirs.projects) if (mode === 'replace' || !rows.has(row.id)) rows.set(row.id, row);
  return new Blob([JSON.stringify({ ...mine, projects: [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt) })]);
}

async function restoreEditor(files: { path: string[]; blob: Blob }[], mode: RestoreMode, place: BackupPlace, tally: Restored) {
  const home = await place.folder?.();
  if (!home) throw new Error('This browser cannot hold multitrack projects. Restore in a recent version of Chrome, Edge, Firefox or Safari.');
  const root = await home.getDirectoryHandle(EDITOR_FOLDER, { create: true });
  // A project or a media item is one folder. Decide about the whole folder before writing into it.
  const unit = (path: string[]) => (path[0] === 'projects' || path[0] === 'media') && path.length > 2 ? path.slice(0, 2).join('/') : undefined;
  const taken = new Set<string>();
  if (mode === 'add') for (const id of new Set(files.flatMap(file => unit(file.path) ?? [])))
    if (await existing(root, id.split('/')) === 'folder') taken.add(id);
  for (const { path, blob } of files) {
    const id = unit(path);
    const project = path.length === 3 && path[0] === 'projects' && path[2] === 'project.json';
    if (id && taken.has(id)) { if (project) tally.kept++; continue; }
    const restore = async () => {
      const current = await existing(root, path);
      if (current === 'folder') return;
      let data = blob;
      if (current && path.length === 1 && path[0] === 'index.json') data = await mergedIndex(current, blob, mode);
      else if (current && mode === 'add') return;
      else if (current && project) {
        // Share the multitrack editor's lock and advance its on-disk revision on replacement.
        const previous = await current.text().then(text => JSON.parse(text)).catch(() => undefined);
        const incoming = JSON.parse(await blob.text());
        if (!rowId(incoming) || incoming.id !== path[1]) throw damaged();
        const revision = editRevision({ _revision: previous?._timelineRevision });
        data = new Blob([JSON.stringify({ ...incoming, _timelineRevision: revision + 1 })]);
      }
      await writeFile(root, path, data);
      if (project) tally[current ? 'replaced' : 'added']++;
    };
    if (project && globalThis.navigator?.locks)
      await navigator.locks.request('openhiggsfield:project:' + path[1], restore);
    else await restore();
  }
}

function restoreSettings(pairs: [string, string][], mode: RestoreMode, storage: Storage | undefined, tally: Restored) {
  if (!storage) return;
  for (const [key, value] of pairs) {
    if (!portableSetting(key)) continue;
    const current = storage.getItem(key);
    if (current === value || (current !== null && mode === 'add')) continue;
    try { storage.setItem(key, value); tally[current === null ? 'added' : 'replaced']++; }
    catch { throw new Error('Your files were restored, but this browser had no room for the saved settings.'); }
  }
}

/** Checks the whole backup before anything is written. */
export async function readBackup(file: Blob, progress?: Progress) {
  const { header, blobs, entries } = await unpack(file);
  const body = checkBody(header);
  const total = blobs.reduce((sum, blob) => sum + blob.size, 0);
  let done = 0;
  for (const [i, blob] of blobs.entries()) {
    const expected = entries[i]!.hash;
    if (expected) {
      const actual = await fingerprint(blob);
      if (actual && actual !== expected) throw damaged();
    }
    progress?.(done += blob.size, total);
  }
  const buffers = new Map<number, ArrayBuffer>();
  for (const i of bufferRefs([body.library, body.drafts])) {
    if (!blobs[i]) throw damaged();
    buffers.set(i, await blobs[i].arrayBuffer());
  }
  const decode = decoder(blobs, buffers);
  const rows = Object.fromEntries(TABLES.map(table => [table, (body.library[table] ?? []).map(value => {
    const row = decode(value);
    if (!rowId(row)) throw damaged();
    return row;
  })])) as Record<Table, Row[]>;
  const drafts = body.drafts.map(store => ({ name: store.name, entries: store.entries.map(value => {
    const pair = decode(value);
    if (!Array.isArray(pair) || pair.length !== 2) throw damaged();
    return pair as Entry;
  }) }));
  const files = body.files.map(item => {
    const blob = decode(item.blob);
    if (!(blob instanceof Blob)) throw damaged();
    return { path: item.path, blob };
  });
  return {
    summary: summarize(body, file.size),
    /**
     * "add" keeps everything already here. "replace" prefers the backup where both have the same thing.
     * Files are written before the records that point at them, so a stopped restore can simply be run again.
     */
    async restore(mode: RestoreMode, place: BackupPlace = here()): Promise<Restored> {
      const room = await globalThis.navigator?.storage?.estimate?.().catch(() => undefined);
      if (mode === 'add' && room?.quota !== undefined && room.usage !== undefined && total > room.quota)
        throw new Error('This backup is larger than all the space this browser gives the studio. Free disk space and try again.');
      const tally: Restored = { added: 0, replaced: 0, kept: 0 };
      if (files.length) await restoreEditor(files, mode, place, tally);
      for (const store of drafts) await restoreDrafts(store.name, store.entries, mode, tally);
      await restoreLibrary(rows, mode, tally);
      restoreSettings(body.settings, mode, place.settings, tally);
      return tally;
    },
  };
}

export interface StorageHealth {
  /** True when the browser promised not to clear this site on its own. Undefined when it cannot say. */
  persisted?: boolean;
  usage?: number; quota?: number;
}
export async function storageHealth(): Promise<StorageHealth> {
  const storage = globalThis.navigator?.storage;
  const [persisted, estimate] = await Promise.all([
    storage?.persisted?.().catch(() => undefined), storage?.estimate?.().catch(() => undefined),
  ]);
  return {
    ...(persisted !== undefined && { persisted }),
    ...(estimate?.usage !== undefined && { usage: estimate.usage }),
    ...(estimate?.quota !== undefined && { quota: estimate.quota }),
  };
}
/** Asks the browser to keep the studio's data when the disk runs low. It may say no. */
export async function protectStorage() {
  return await globalThis.navigator?.storage?.persist?.().catch(() => false) ?? false;
}
