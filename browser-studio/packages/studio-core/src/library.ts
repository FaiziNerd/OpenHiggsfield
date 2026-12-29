import type { Moment } from './moments.ts';
import type { Board, Creation, Element, Flow, MediaKind, Project } from '@openhiggsfield/contracts';
import { erase, readAll, readOne, write, type Table } from './database.ts';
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
export const elements = shelf<Element>('elements', newest);
export const boards = shelf<Board>('boards', newest);
export const projects = shelf<Project>('projects', latest);
export const flows = shelf<Flow>('flows', latest);
export type TransitionKind = 'fade' | 'black' | 'left' | 'right' | 'up' | 'down' | 'slide' | 'push' | 'zoom' | 'blur';
export interface Transition { to: string; kind: TransitionKind; length: number }
export interface Framing { mode: 'fill' | 'fit' | 'blur'; x: number; y: number; zoom: number }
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
export function inUse(assetId: string) { return [projects, elements, boards, edits, flows, creations].some((s) => JSON.stringify(s.items.get()).includes(assetId)); }
