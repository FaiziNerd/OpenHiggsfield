import type { Moment } from './moments.ts';
import type { Board, Creation, Element, Flow, MediaKind, Project } from '@openhiggsfield/contracts';
import { erase, purgeTrashed, readAll, readOne, replaceFlow, updateSelection, write, writeBundle, type Table } from './database.ts';
import { live, newId, type Live } from './store.ts';

/** A saved list that the screen can follow. */
export interface Shelf<T extends { id: string }> { items: Live<T[]>; ready: Live<boolean>; load(): Promise<void>; save(item: T): Promise<void>; remove(id: string): Promise<void>; find(id: string): T | undefined }
function shelf<T extends { id: string }>(table: Table, order: (a: T, b: T) => number): Shelf<T> {
  const items = live<T[]>([]); const ready = live(false); let loading: Promise<void> | undefined;
  const load = () => (loading ??= readAll<T>(table).then((rows) => { items.set((now) => [...now, ...rows.filter((r) => !now.some((n) => n.id === r.id))].sort(order)); }).catch((error) => { trouble.set((error as Error).message); }).finally(() => ready.set(true)));
  return {
    items, ready, load, find: (id) => items.get().find((i) => i.id === id),
    async save(item) { items.set((now) => (now.some((i) => i.id === item.id) ? now.map((i) => (i.id === item.id ? item : i)) : [item, ...now]).toSorted(order)); try { await write(table, item); } catch (error) { trouble.set((error as Error).message); throw error; } },
    async remove(id) { items.set((now) => now.filter((i) => i.id !== id)); await erase(table, id); },
  };
}
/** Set when the browser could not save something. The app shows it to the user. */
export const trouble = live('');
const newest = (a: { createdAt: number }, b: { createdAt: number }) => b.createdAt - a.createdAt; const latest = (a: { updatedAt: number }, b: { updatedAt: number }) => b.updatedAt - a.updatedAt;
export const creations = shelf<Creation>('creations', newest);
export type Trashed = Creation & {deletedAt:number};
export const trash=shelf<Trashed>('trash',(a,b)=>b.deletedAt-a.deletedAt);
export function sourceIds(...assets:(string|undefined)[]) {
  const records=creations.items.get();
  return [...new Set(assets.flatMap(assetId=>{
    if(!assetId)return [];
    const source=records.find(c=>c.assetId===assetId);
    return source?[source.id]:[];
  }))];
}
export async function moveToTrash(ids:string[]) {
  const deletedAt=Date.now();
  const moved=await updateSelection<Creation,Trashed>(ids,'creations','trash',row=>{
    if(row.status!=='done')throw Error('Only finished files can be moved to Trash.');
    return {...row,deletedAt};
  });
  creations.items.set(items=>items.filter(item=>!ids.includes(item.id)));
  trash.items.set(items=>[...moved,...items.filter(item=>!ids.includes(item.id))]);
}
export async function restoreFiles(ids:string[]) {
  const moved=await updateSelection<Trashed,Creation>(ids,'trash','creations',({deletedAt:_removed,...item})=>item);
  trash.items.set(items=>items.filter(item=>!ids.includes(item.id)));
  creations.items.set(items=>[...moved,...items.filter(item=>!ids.includes(item.id))].sort(newest));
}
export async function deleteForever(id:string) {
  const freed=await purgeTrashed<Creation>(id,'trash',item=>item.assetId?[item.assetId]:[]);
  trash.items.set(items=>items.filter(item=>item.id!==id));
  freed.forEach(discardCachedAsset);
}
export function discardCachedAsset(id: string) {
  const url=links.get(id);
  if(url)URL.revokeObjectURL(url);
  links.delete(id);
  known.delete(id);
}
export async function annotateFiles(ids:string[],changes:Pick<Creation,'title'|'description'|'collection'|'favourite'>){
  const saved=await updateSelection<Creation,Creation>(ids,'creations','creations',row=>({
    ...row,
    ...(changes.title!==undefined&&ids.length===1&&{title:changes.title.trim().slice(0,140)}),
    ...(changes.description!==undefined&&ids.length===1&&{description:changes.description.trim().slice(0,2000)}),
    ...(changes.collection!==undefined&&{collection:changes.collection.trim().slice(0,80)}),
    ...(changes.favourite!==undefined&&{favourite:changes.favourite}),
  }));
  const revised=new Map(saved.map(c=>[c.id,c]));
  creations.items.set(items=>items.map(item=>revised.get(item.id)??item));
}
export const elements = shelf<Element>('elements', newest);
export const boards = shelf<Board>('boards', newest);
export const projects = shelf<Project>('projects', latest);
type RemovedFilm = Project & { removedAt: number };
export const projectTrash = shelf<RemovedFilm>('projectTrash', (a, b) => b.removedAt - a.removedAt);
export async function removeFilm(id: string) {
  const [film] = await updateSelection<Project, RemovedFilm>([id], 'projects', 'projectTrash', p => ({ ...p, removedAt: Date.now() }));
  projects.items.set(items => items.filter(item => item.id !== id));
  projectTrash.items.set(items => [film!, ...items.filter(item => item.id !== id)]);
}
export async function restoreFilm(id: string) {
  const [film] = await updateSelection<RemovedFilm, Project>([id], 'projectTrash', 'projects',
    ({ removedAt: _date, ...project }) => ({ ...project, updatedAt: Date.now() }));
  projectTrash.items.set(items => items.filter(item => item.id !== id));
  projects.items.set(items => [film!, ...items.filter(item => item.id !== id)]);
}
export const flows = shelf<Flow>('flows', latest);
/** A box keeps its own file and its last result. Most of them are not in Library. */
const flowFiles = (flow: Flow) => flow.nodes.flatMap(({ data }) => [data.assetId, data.result].filter(id => id !== undefined));
/** Save a canvas and free the files that a rerun or a removed box left behind. */
export async function saveCanvas(flow: Flow) {
  const kept = new Set(flowFiles(flow));
  const before = flows.find(flow.id);
  if (!before || flowFiles(before).every(id => kept.has(id))) return flows.save(flow);
  flows.items.set(items => items.map(item => item.id === flow.id ? flow : item).toSorted(latest));
  try {
    (await replaceFlow(flow.id, flow, flowFiles)).forEach(discardCachedAsset);
  } catch (error) { trouble.set((error as Error).message); throw error; }
}
export async function deleteCanvas(id: string) {
  const freed = await replaceFlow<Flow>(id, undefined, flowFiles);
  flows.items.set(items => items.filter(item => item.id !== id));
  freed.forEach(discardCachedAsset);
}
export type TransitionKind = 'fade' | 'black' | 'left' | 'right' | 'up' | 'down' | 'slide' | 'push' | 'zoom' | 'blur';
export interface Transition { to: string; kind: TransitionKind; length: number }
/** Time relative to the original media, unchanged by trimming or splitting a clip. */
export interface FramingPoint { time: number; x: number; y: number; cut?: boolean; manual?: boolean; lost?: boolean }
export interface Framing { mode: 'fill' | 'fit' | 'blur'; x: number; y: number; zoom: number; track?: FramingPoint[] }
/** Linked audio follows a picture or, with no shotId, the entire picture track. */
export interface SoundLink { shotId?: string; delay: number }
export interface Clip { follow?: SoundLink; framing?: Framing; transition?: Transition; id: string; assetId: string; kind: MediaKind; name: string; /** Seconds. */ start: number; from: number; length: number; full: number; volume: number }
export interface Title { id: string; text: string; start: number; length: number }
export interface Caption { shotId?: string; id: string; text: string; start: number; length: number }
export type CaptionStyle = 'box' | 'outline' | 'yellow';
export interface Edit { moments?: Moment[]; captions?: Caption[]; captionStyle?: CaptionStyle; id: string; name: string; aspect: string; clips: Clip[]; sounds: Clip[]; titles: Title[]; updatedAt: number }
export const edits = shelf<Edit>('edits', latest);

interface Asset { id: string; blob: Blob; name: string; createdAt: number }
const links = new Map<string, string>(); const known = new Map<string, Blob>();
// An unsaved storyboard can reuse the renderer without writing its preview inputs to IndexedDB.
export function previewAsset(blob: Blob) {
  const id = newId('preview');
  known.set(id, blob);
  return { id, release: () => { known.delete(id); } };
}

/** Promote temporary inputs once, retaining existing Library asset IDs and linked clip IDs. */
export async function saveAnimatic(draft: Edit): Promise<Edit> {
  const existing = edits.find(draft.id);
  if (existing) return existing;
  const media = new Map<string, Asset>();
  const now = Date.now();
  const bind = (clip: Clip): Clip => {
    if (!clip.assetId.startsWith('preview_')) return clip;
    let saved = media.get(clip.assetId);
    if (!saved) {
      const blob = known.get(clip.assetId);
      if (!blob) throw Error('A preview file is missing. Open the storyboard preview again.');
      saved = { id: newId('asset'), blob, name: clip.name, createdAt: now };
      media.set(clip.assetId, saved);
    }
    return { ...clip, assetId: saved.id };
  };
  const timeline = { ...draft, clips: draft.clips.map(bind), sounds: draft.sounds.map(bind), updatedAt: now };
  await writeBundle('edits', timeline, [...media.values()]);
  edits.items.set(items => [timeline, ...items]);
  return timeline;
}
export async function keep(blob: Blob, name = ''): Promise<string> { const id = newId('asset'); known.set(id, blob); try { await write('assets', { id, blob, name, createdAt: Date.now() } as Asset); } catch (error) { trouble.set((error as Error).message); throw error; } return id; }
export async function asset(id: string | undefined): Promise<Blob | undefined> { if (!id) return undefined; const here = known.get(id); if (here) return here; const row = await readOne<Asset>('assets', id).catch(() => undefined); if (row) known.set(id, row.blob); return row?.blob; }
/** A link to a saved file for img, video and audio tags. Made once per file. */
export async function assetLink(id: string | undefined): Promise<string | undefined> { if (!id) return undefined; const here = links.get(id); if (here) return here; const blob = await asset(id); if (!blob) return undefined; const again = links.get(id); if (again) return again; const link = URL.createObjectURL(blob); links.set(id, link); return link; }
export async function forget(id: string | undefined) { if (!id) return; const link = links.get(id); if (link) URL.revokeObjectURL(link); links.delete(id); known.delete(id); await erase('assets', id).catch(() => {}); }

/** Saves something the user made or brought, so it shows up in the library. */
export async function addCreation(blob: Blob, about: Pick<Creation, 'kind' | 'prompt' | 'from' | 'modelName'> & Partial<Creation>): Promise<Creation> {
  const assetId = await keep(blob); const creation: Creation = { id: newId('made'), status: 'done', provider: 'on-device', model: '', createdAt: Date.now(), ...about, assetId }; await creations.save(creation); return creation;
}
export async function removeCreation(id: string) { const item = creations.find(id); await creations.remove(id); if (item?.assetId && !inUse(item.assetId)) await forget(item.assetId); }
/** True while a project, element, board, edit or canvas still shows the file. */
export function inUse(assetId: string) { return [projects, projectTrash, elements, boards, edits, flows, creations, trash].some((s) => JSON.stringify(s.items.get()).includes(assetId)); }
