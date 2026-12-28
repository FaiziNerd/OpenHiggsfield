/** Everything the user makes stays in this browser, in IndexedDB. */
export const TABLES = ['assets', 'creations', 'elements', 'boards', 'projects', 'flows', 'edits', 'agentJobs'] as const;
export type Table = (typeof TABLES)[number];
let opening: Promise<IDBDatabase> | undefined;
const NAME = 'openhiggsfield';

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser blocks storage, so nothing can be saved here.'));
    const request = indexedDB.open(NAME, 2);
    request.onupgradeneeded = () => { for (const table of TABLES) if (!request.result.objectStoreNames.contains(table)) request.result.createObjectStore(table, { keyPath: 'id' }); };
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); opening = undefined; }; resolve(request.result); };
    request.onerror = () => reject(new Error('This browser blocks storage, so nothing can be saved here.')); request.onblocked = () => reject(new Error('Close the other OpenHiggsfield tabs and try again.'));
  });
  opening.catch(() => { opening = undefined; }); return opening;
}
async function run<T>(table: Table, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(table, mode); const request = work(transaction.objectStore(table)); const fail = () => { const full = (transaction.error ?? request.error)?.name === 'QuotaExceededError'; reject(new Error(full ? 'This browser has no space left. Delete some work from the library and try again.' : 'Could not save in this browser.')); };
    transaction.oncomplete = () => resolve(request.result); transaction.onerror = fail; transaction.onabort = fail;
  });
}
export const readAll = <T>(table: Table) => run<T[]>(table, 'readonly', (s) => s.getAll() as IDBRequest<T[]>);
export const readOne = <T>(table: Table, id: string) => run<T | undefined>(table, 'readonly', (s) => s.get(id) as IDBRequest<T | undefined>);
export const write = (table: Table, value: { id: string }) => run(table, 'readwrite', (s) => s.put(value)).then(() => undefined);
export const erase = (table: Table, id: string) => run(table, 'readwrite', (s) => s.delete(id)).then(() => undefined);

/** Compare and change inside a single write transaction, including when several tabs are open. */
export async function changeRow<T>(table: Table, id: string, change: (old: T) => T | undefined) {
  let saved: T | undefined;
  await run(table, 'readwrite', (store) => {
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) return;
      saved = change(request.result); if (saved) store.put(saved);
    };
    return request;
  });
  return saved;
}

/** One transaction prevents failed imports from leaving a partial timeline or orphaned files. */
export async function writeEdit(edit: { id: string }, media: { id: string; blob: Blob }[]) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['assets', 'edits'], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(new Error('Could not save this edit and its media. Check available browser storage.'));
    try {
      for (const file of media) tx.objectStore('assets').add(file);
      tx.objectStore('edits').add(edit);
    } catch { tx.abort(); }
  });
}
