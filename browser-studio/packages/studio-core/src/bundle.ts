/** A project file with every picture and clip inside it. From asjad3's pull request 10 to imagine-art/OpenHiggsfield. */
import type { Project } from '@openhiggsfield/contracts';
import { asset, keep } from './library.ts';
import { normalizeProject } from './project.ts';
import { newId } from './store.ts';

function mapText(value: unknown, change: (text: string) => string): unknown { if (typeof value === 'string') return change(value); if (Array.isArray(value)) return value.map((v) => mapText(v, change)); if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapText(v, change)])); return value; }
export function assetIds(project: Project): string[] { const ids = new Set<string>(); mapText(project, (t) => { if (/^asset_[\w-]+$/.test(t)) ids.add(t); return t; }); return [...ids]; }
async function base64(blob: Blob) { const bytes = new Uint8Array(await blob.arrayBuffer()); let binary = ''; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(binary); }
export async function exportBundle(project: Project): Promise<{ file: Blob; missing: number }> {
  const parts: string[] = []; let missing = 0;
  for (const id of assetIds(project)) { const blob = await asset(id); if (!blob) missing++; else parts.push(`${JSON.stringify(id)}:${JSON.stringify({ type: blob.type, data: await base64(blob) })}`); }
  // Built from pieces, so big clips are not copied into one giant string.
  return { file: new Blob([`{"format":"openhiggsfield","project":${JSON.stringify(project)},"assets":{`, ...parts.flatMap((p, i) => (i ? [',', p] : [p])), '}}'], { type: 'application/json' }), missing };
}
/** Files get new ids on the way in, so an import can never overwrite what is already here. */
export async function importBundle(json: string): Promise<Project> {
  let file: { format?: unknown; project?: unknown; assets?: Record<string, { type: string; data: string }> }; try { file = JSON.parse(json); } catch { throw new Error('That is not an OpenHiggsfield project file.'); }
  if (file?.format !== 'openhiggsfield') throw new Error('That is not an OpenHiggsfield project file.');
  const project = normalizeProject(file.project); const renamed = new Map<string, string>(); const blobs: [string, Blob][] = [];
  for (const id of assetIds(project)) { const a = file.assets?.[id]; if (!a) continue; if (!/^(image\/(png|jpeg|webp)|video\/(mp4|webm|quicktime))(;|$)/.test(a.type)) throw new Error(`This file holds a kind of media that is not allowed: ${a.type}`); blobs.push([id, new Blob([Uint8Array.from(atob(a.data), (c) => c.charCodeAt(0))], { type: a.type })]); }
  for (const [id, blob] of blobs) renamed.set(id, await keep(blob));
  return { ...normalizeProject(mapText(project, (t) => renamed.get(t) ?? t)), id: newId('project'), updatedAt: Date.now() };
}
