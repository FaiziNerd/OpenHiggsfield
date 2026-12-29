/** Everything the user makes stays in this browser, in IndexedDB. */
export const TABLES = ['assets', 'creations', 'elements', 'boards', 'projects', 'flows', 'edits', 'agentJobs', 'trash'] as const;
export type Table = (typeof TABLES)[number];
let opening: Promise<IDBDatabase> | undefined;
const NAME = 'openhiggsfield';

function open() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser blocks storage, so nothing can be saved here.'));
    const request = indexedDB.open(NAME, 3);
    request.onupgradeneeded = () => { for (const table of TABLES) if (!request.result.objectStoreNames.contains(table)) request.result.createObjectStore(table, { keyPath: 'id' }); };
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); opening = undefined; }; resolve(request.result); };
    request.onerror = () => reject(new Error('This browser blocks storage, so nothing can be saved here.')); request.onblocked = () => reject(new Error('Close the other OpenHiggsfield tabs and try again.'));
  });
  opening.catch(() => { opening = undefined; }); return opening;
}
async function run<T>(table: Table, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(table, mode); const request = work(transaction.objectStore(table)); const fail = () => { const full = (transaction.error ?? request.error)?.name === 'QuotaExceededError'; reject(new Error(full ? 'This browser has no space left. Permanently delete unused files from Library Trash and try again.' : 'Could not save in this browser.')); };
    transaction.oncomplete = () => resolve(request.result); transaction.onerror = fail; transaction.onabort = fail;
  });
}
export const readAll = <T>(table: Table) => run<T[]>(table, 'readonly', (s) => s.getAll() as IDBRequest<T[]>);
export const readOne = <T>(table: Table, id: string) => run<T | undefined>(table, 'readonly', (s) => s.get(id) as IDBRequest<T | undefined>);
export const write = (table: Table, value: { id: string }) => run(table, 'readwrite', (s) => s.put(value)).then(() => undefined);
export const erase = (table: Table, id: string) => run(table, 'readwrite', (s) => s.delete(id)).then(() => undefined);

/** Read current copies and commit the whole selection in one transaction.
 * In particular a stale tab must not recreate an already moved record. */
export async function updateSelection<T extends {id:string},U extends {id:string}>(
  ids: string[], from: 'creations'|'trash', to: 'creations'|'trash', convert: (row:T)=>U,
) {
  const db=await open();
  const selection=Array.from(new Set(ids));
  if(!selection.length)throw Error('Select a file first.');
  return new Promise<U[]>((resolve,reject)=>{
    const tx=db.transaction(Array.from(new Set([from,to])),'readwrite');
    const source=tx.objectStore(from),target=tx.objectStore(to);
    const moved:U[]=[];
    let problem='The selection could not be saved. Check browser storage and retry.';
    tx.onabort=()=>reject(Error(problem));
    tx.oncomplete=()=>resolve(moved);
    for(const id of selection){
      const req=source.get(id);
      req.onsuccess=()=>{
        try{
          if(!req.result)throw Error('The selection changed in another tab. Reload Library and try again.');
          const record=convert(req.result);
          if(from===to)target.put(record);
          else {target.add(record);source.delete(id);}
          moved.push(record);
        }catch(error){problem=(error as Error).message;tx.abort();}
      };
    }
  });
}

/** Check all committed project references inside the same transaction as a
 * permanent removal, including edits made in other tabs. Never scan media blobs. */
export async function purgeTrashed(id:string){
  const db=await open();
  return new Promise<string|undefined>((resolve,reject)=>{
    const tx=db.transaction([...TABLES],'readwrite');
    let freed:string|undefined;
    tx.oncomplete=()=>resolve(freed);
    tx.onabort=()=>reject(Error('Could not remove the file. Reload Library and try again.'));
    const store=tx.objectStore('trash');
    const entry=store.get(id);
    entry.onsuccess=()=>{
      if(!entry.result){tx.abort();return;}
      const assetId=entry.result.assetId;
      store.delete(id);
      if(!assetId)return;
      const tables=TABLES.filter(table=>table!=='assets');
      let remaining=tables.length;
      for(const table of tables){
        const request=tx.objectStore(table).openCursor();
        request.onsuccess=()=>{
          const cursor=request.result;
          if(cursor){
            // One live reference is enough. Stop this cursor and leave
            // remaining positive so no other cursor can free the blob.
            if(JSON.stringify(cursor.value).includes(assetId))return;
            cursor.continue();
          }else if(--remaining===0){
            tx.objectStore('assets').delete(assetId);
            freed=assetId;
          }
        };
      }
    };
  });
}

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

/** One transaction prevents failed imports from leaving a partial project or orphaned files. */
export async function writeBundle(table: 'edits' | 'projects', item: { id: string }, media: { id: string; blob: Blob }[]) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['assets', table], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(new Error('Could not save this project and its media. Check available browser storage.'));
    try {
      for (const file of media) tx.objectStore('assets').add(file);
      tx.objectStore(table).add(item);
    } catch { tx.abort(); }
  });
}
