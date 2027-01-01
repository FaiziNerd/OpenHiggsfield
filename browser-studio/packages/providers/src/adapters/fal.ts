/** fal. The model list and each model's fields come from api.fal.ai; jobs go through the queue. */
import { PlainError, type JobHandle, type MediaInput, type MediaKind, type MediaResult, type ModelSpec, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { call, callJson, download, FinalError, poll, wait } from '../http.ts';
import { inputFor, specFrom, type Field } from '../spec.ts';

const NAME = 'fal';
const LIST = 'https://api.fal.ai/v1/models';
/** Reads the list, asking again a few times when fal says it is read too fast. */
const patient = (c: ProviderContext): ProviderContext => ({ ...c, fetch: async (url, init) => {
  for (let tries = 1; ; tries++) {
    const response = await (c.fetch ?? fetch)(url, init);
    if (response.status !== 429 || tries > 5) return response;
    await wait(c.pause ?? 3000, c.signal);
  }
} });
/** One answer holds at most 100 models, and some categories have several hundred. */
async function listCategory(category: string, c: ProviderContext): Promise<any[]> {
  const models: any[] = [];
  const seen = new Set<string>();
  let cursor = '';
  try {
    do {
      seen.add(cursor);
      const url = `${LIST}?limit=100&status=active&category=${category}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const page = await callJson(NAME, url, patient(c), { headers: auth(c) });
      models.push(...page.models);
      cursor = page.has_more && page.next_cursor ? String(page.next_cursor) : '';
    } while (cursor && !seen.has(cursor));
  } catch (error) {
    if (c.signal?.aborted) throw error;
    // Keep the pages that did arrive.
  }
  return models;
}
const auth = (c: ProviderContext): Record<string, string> => (c.key ? { authorization: `Key ${c.key}` } : {});
const CATEGORIES: Record<string, MediaKind> = { 'text-to-image': 'image', 'image-to-image': 'image', 'text-to-video': 'video', 'image-to-video': 'video', 'video-to-video': 'video', 'audio-to-video': 'video', 'text-to-speech': 'audio', 'text-to-audio': 'audio' };

/** A field may be wrapped as "this or null", or point to a schema next to it, as Replicate does for every list of choices. */
function plain(p: any, schemas: Record<string, any>): any {
  if (p.enum || p.type) return p;
  const options = (p.$ref ? [p] : p.allOf ?? p.anyOf ?? p.oneOf ?? []).map((x: any) => x.$ref ? schemas[x.$ref.split('/').pop()] : x);
  return { ...p, ...(options.find((x: any) => x?.enum) ?? options.find((x: any) => x?.type && x.type !== 'null')) };
}
export function readFields(schema: { properties?: Record<string, any>; required?: string[] }, schemas: Record<string, any> = {}): Field[] {
  return Object.entries(schema.properties ?? {}).map(([name, raw]) => {
    const p = plain(raw, schemas); const required = schema.required?.includes(name) ?? false;
    const initial = raw.default != null ? { initial: String(raw.default) } : {};
    if (p.enum) return { name, kind: 'enum', required, values: p.enum, ...initial };
    if (p.type === 'array') return { name, kind: 'urls', required, ...(p.maxItems ? { maxItems: p.maxItems } : {}) };
    if (p.type === 'boolean') return { name, kind: 'bool', required };
    if (p.type === 'integer' || p.type === 'number') return { name, kind: 'int', required, ...(p.minimum != null ? { min: p.minimum } : {}), ...(p.maximum != null ? { max: p.maximum } : {}), ...initial };
    return { name, kind: /_url$/.test(name) ? 'url' : 'text', required, ...(p.maxLength ? { maxLength: p.maxLength } : {}) };
  });
}
const base = (m: any): Pick<ModelSpec, 'id' | 'provider' | 'name' | 'maker' | 'output' | 'about'> => ({
  id: m.endpoint_id, provider: 'fal', name: m.metadata?.display_name ?? m.endpoint_id, maker: String(m.endpoint_id).replace(/^fal-ai\//, '').split('/')[0]!, output: CATEGORIES[m.metadata?.category] ?? 'image', about: m.metadata?.description ?? '',
});

export async function upload({ blob, name }: MediaInput, c: ProviderContext): Promise<string> {
  c.onStatus?.('Uploading your file');
  const type = blob.type || 'application/octet-stream';
  const { upload_url, file_url } = await callJson(NAME, 'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', c, { headers: auth(c), json: { content_type: type, file_name: name ?? `file.${type.split('/')[1] ?? 'bin'}` } });
  await call(NAME, upload_url, c, { method: 'PUT', headers: { 'content-type': type }, body: blob });
  return file_url;
}

/** Results are nested differently per model, so look for every file link in the answer. */
export function findFiles(value: unknown, kind: MediaKind): string[] {
  const found: string[] = [];
  const walk = (v: unknown, key: string) => {
    if (Array.isArray(v)) return v.forEach((x) => walk(x, key));
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>; const type = String(o.content_type ?? '');
      if (typeof o.url === 'string') { if (type ? type.startsWith(`${kind}/`) || (type === 'application/octet-stream' && key.startsWith(kind)) : key.startsWith(kind)) found.push(o.url); return; }
      for (const [k, x] of Object.entries(o)) walk(x, k);
    }
  };
  walk(value, '');
  return [...new Set(found)];
}

async function collect(h: JobHandle, c: ProviderContext): Promise<MediaResult[]> {
  for (const u of [h.status, h.response]) if (!u?.startsWith('https://queue.fal.run/')) throw new PlainError('This job cannot be collected any more.');
  await poll(NAME, c, 3, async () => {
    const now = await callJson(NAME, h.status!, c, { headers: auth(c) });
    c.onStatus?.(now.status === 'IN_QUEUE' ? (now.queue_position ? `Number ${now.queue_position} in the queue` : 'In the queue') : 'Generating');
    if (now.status === 'COMPLETED' && now.error) throw new FinalError(`${NAME}: ${now.error}`);
    return now.status === 'COMPLETED' ? true : undefined;
  });
  const kind = (h.kind ?? 'image') as MediaKind;
  const urls = findFiles(await callJson(NAME, h.response!, c, { headers: auth(c) }), kind);
  if (!urls.length) throw new PlainError(`${NAME} finished but sent no ${kind}.`);
  return Promise.all(urls.map(async (u) => ({ kind, blob: await download(NAME, u, c) })));
}

export const fal: Provider = {
  id: 'fal', name: NAME, about: 'More than a thousand image, video and sound models, paid per use.', needs: 'key', local: false, inBrowser: true,
  keyPage: 'https://fal.ai/dashboard/keys', makes: ['image', 'video', 'audio'],
  async models(c) {
    const models = (await Promise.all(Object.keys(CATEGORIES).map((category) => listCategory(category, c)))).flat();
    if (!models.length) throw new PlainError('Could not load the list of models from fal.');
    return models.map((m) => ({ ...base(m), promptKey: 'prompt', promptRequired: false, extras: [], slots: {}, partial: true }));
  },
  async describe(model, c) {
    const { models } = await callJson(NAME, `${LIST}?endpoint_id=${encodeURIComponent(model.id)}&expand=openapi-3.0`, c, { headers: auth(c) });
    const schemas = models?.[0]?.openapi?.components?.schemas ?? {};
    const body = models?.[0]?.openapi?.paths?.[`/${model.id}`]?.post?.requestBody?.content?.['application/json']?.schema?.$ref?.split('/').pop();
    const schema = schemas[body] ?? Object.entries(schemas as Record<string, any>).find(([k]) => k.endsWith('Input'))?.[1];
    if (!schema) throw new PlainError(`Could not read the settings of ${model.name}.`);
    return specFrom(model, readFields(schema));
  },
  async generate(request, c) {
    const input = await inputFor(request, (m) => upload(m, c));
    c.onStatus?.('Sending');
    const job = await callJson(NAME, `https://queue.fal.run/${request.model.id}`, c, { headers: auth(c), json: input, paid: true, patient: true });
    const handle = { status: String(job.status_url), response: String(job.response_url), kind: request.model.output };
    c.onAccepted?.(handle);
    return collect(handle, c);
  },
  resume: collect,
};
