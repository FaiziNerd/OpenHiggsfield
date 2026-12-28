/** ImagineArt. Request shapes from docs.imagine.art/api; the upload steps follow asjad3's pull request 9 to this repository. */
import type { JobHandle, MediaInput, MediaKind, ModelSpec, Provider, ProviderContext } from '@openhiggsfield/contracts';
import { callJson, call, download, FinalError, poll } from '../http.ts';
import { inputFor, specFrom, type Field } from '../spec.ts';

const API = 'https://api.imagine.art/v1';
const NAME = 'ImagineArt';
const auth = (c: ProviderContext): Record<string, string> => (c.key ? { authorization: `Bearer ${c.key}` } : {});
const KINDS: Record<string, Field['kind']> = { string: 'text', enum: 'enum', int: 'int', bool: 'bool', url: 'url', url_list: 'urls' };

interface RawInput { name: string; kind: string; required: boolean; values: string[] | null; min: number | null; max: number | null; max_items: number | null; max_length: number | null }
interface RawModel { id: string; type: string; name?: string; maker?: string; description?: string; inputs: RawInput[]; deprecated_at?: string | null }

export const readModel = (m: RawModel): ModelSpec => specFrom(
  { id: m.id, provider: 'imagineart', name: m.name ?? m.id, maker: m.maker ?? NAME, output: m.type as MediaKind, about: m.description ?? '' },
  m.inputs.map((i) => ({ name: i.name, kind: KINDS[i.kind] ?? 'text', required: i.required, ...(i.values ? { values: i.values } : {}), ...(i.min != null ? { min: i.min } : {}), ...(i.max != null ? { max: i.max } : {}), ...(i.max_items != null ? { maxItems: i.max_items } : {}), ...(i.kind === 'string' && i.max_length != null ? { maxLength: i.max_length } : {}) })),
);

async function upload({ blob }: MediaInput, c: ProviderContext): Promise<string> {
  c.onStatus?.('Uploading your file');
  const type = blob.type || 'application/octet-stream';
  const { data } = await callJson(NAME, `${API}/assets/files/uploads`, c, { headers: auth(c), json: { content_type: type, content_length: blob.size } });
  // The upload link is signed, so it must not receive the key.
  await call(NAME, String(data.upload_url), c, { method: 'PUT', headers: { 'content-type': type }, body: blob });
  const id = encodeURIComponent(String(data.id));
  return poll(NAME, c, 2, async () => {
    // While a file is processed this address can answer 500. Their documentation says to keep asking.
    const { data: now } = await callJson(NAME, `${API}/assets/files/${id}/status`, c, { headers: auth(c) });
    if (now.status === 'error') throw new FinalError(`${NAME} could not read that file.`);
    return now.status === 'finished' ? `https://asset.imagine.art/processed/${id}` : undefined;
  }, 2);
}

async function collect(handle: JobHandle, c: ProviderContext) {
  const id = encodeURIComponent(handle.id ?? '');
  const done = await poll(NAME, c, handle.kind === 'image' ? 3 : 5, async () => {
    const { data } = await callJson(NAME, `${API}/generations/${id}/status`, c, { headers: auth(c) });
    if (data.status === 'failed') throw new FinalError(`${NAME} could not make this one. ${data.error?.message ?? 'Its documentation says failed jobs are refunded.'}`);
    c.onStatus?.(data.status === 'processing' ? 'Generating' : 'In the queue');
    return data.status === 'completed' ? data : undefined;
  });
  const files = (done.videos ?? done.images ?? done.audios ?? []) as ({ url: string } | string)[];
  const kind: MediaKind = done.videos?.length ? 'video' : done.images?.length ? 'image' : 'audio';
  return Promise.all(files.map(async (f) => ({ kind, blob: await download(NAME, typeof f === 'string' ? f : f.url, c) })));
}

export const imagineart: Provider = {
  id: 'imagineart', name: NAME, about: 'Image and video models from many makers on one key.', needs: 'key', local: false, inBrowser: true,
  keyPage: 'https://platform.imagine.art', makes: ['image', 'video'],
  async models(c) {
    const { data } = await callJson(NAME, `${API}/models`, c, { headers: auth(c) });
    return (data as RawModel[]).filter((m) => !m.deprecated_at && ['image', 'video', 'audio'].includes(m.type)).map(readModel);
  },
  async generate(request, c) {
    const input = await inputFor(request, (m) => upload(m, c));
    c.onStatus?.('Sending');
    // Sent once and never repeated: a second try could be charged twice.
    const { data } = await callJson(NAME, `${API}/${request.model.output}/generate`, c, { headers: auth(c), json: { model: request.model.id, input }, paid: true });
    const handle = { id: String(data.id), kind: request.model.output };
    c.onAccepted?.(handle);
    return collect(handle, c);
  },
  resume: collect,
};
