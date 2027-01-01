/** Google Gemini: Nano Banana images, Omni video and speech through the Interactions API. Field names come from aistudio.google.com/api-reference/interactions-api. */
import { PlainError, type Choice, type JobHandle, type MediaInput, type MediaKind, type MediaResult, type ModelSpec, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { callJson, download, FinalError, fromBase64, poll, toDataUrl } from '../http.ts';

const NAME = 'Google Gemini';
const API = 'https://generativelanguage.googleapis.com/v1beta';
// Google's own examples also send `api-revision`. Its server refuses that header from a web page, so it is left out here.
const auth = (c: ProviderContext): Record<string, string> => (c.key ? { 'x-goog-api-key': c.key } : {});

const RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
const STRIPS = ['1:4', '4:1', '1:8', '8:1'];
/** Google lists its models as data, but not the shapes and sizes each one takes. A model missing here gets the shapes they all share. */
const PICTURES: Record<string, { sizes?: string[]; strips?: boolean; references?: number; background?: boolean }> = {
  'gemini-nano-banana-3': { sizes: ['1K', '2K', '4K', '8K'], strips: true, references: 14, background: true },
  'gemini-nano-banana-2.1': { sizes: ['1K', '2K', '4K'], strips: true, references: 14 },
  'gemini-3.1-flash-image': { sizes: ['512', '1K', '2K', '4K'], strips: true, references: 14 },
  'gemini-3-pro-image': { sizes: ['1K', '2K', '4K'], references: 14 },
};
const VOICES = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina', 'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix', 'Sadachbia', 'Sadaltager', 'Sulafat'];

export function readGeminiModel(m: { name: string; displayName?: string; description?: string }): ModelSpec | undefined {
  const id = m.name.replace(/^models\//, '');
  // Previews are retired within months, and older ones answer in other formats.
  if (!id.startsWith('gemini-') || /preview|-exp/.test(id)) return undefined;
  const base = { id, provider: 'google', name: m.displayName || id, maker: 'Google', about: m.description ?? '', promptKey: 'input', promptRequired: true, extras: [], slots: {} };
  if (/-tts$/.test(id)) return { ...base, output: 'audio', voice: { key: 'voice', values: VOICES, initial: 'Kore' } };
  if (/^gemini-omni.*-flash$/.test(id)) return {
    ...base, output: 'video',
    aspect: { key: 'aspect_ratio', values: ['16:9', '9:16'], initial: '16:9' },
    resolution: { key: 'resolution', values: ['360p', '720p', '1080p', '4k'], initial: '720p' },
    duration: { key: 'duration', values: Array.from({ length: 13 }, (_, i) => String(i + 3)), initial: '10' },
    slots: {
      start: { key: 'start', accept: 'image', max: 1, required: false, list: false },
      end: { key: 'end', accept: 'image', max: 1, required: false, list: false },
      references: { key: 'references', accept: 'image', max: 6, required: false, list: true },
    },
  };
  if (/-image$|nano-banana/.test(id)) {
    const known = PICTURES[id];
    return {
      ...base, output: 'image',
      aspect: { key: 'aspect_ratio', values: known?.strips ? [...RATIOS, ...STRIPS] : RATIOS },
      ...(known?.sizes ? { resolution: { key: 'image_size', values: known.sizes, initial: '1K' } } : {}),
      extras: known?.background ? [{ key: 'background', label: 'Background', values: ['auto', 'transparent', 'opaque'], initial: 'auto' }] : [],
      slots: { references: { key: 'references', accept: 'image', max: known?.references ?? 3, required: false, list: true } },
    };
  }
  return undefined;
}

async function picture({ blob }: MediaInput) {
  const url = await toDataUrl(blob);
  return { type: 'image', mime_type: blob.type || 'image/png', data: url.slice(url.indexOf(',') + 1) };
}

const contents = (answer: any): any[] => (answer.steps ?? []).filter((s: any) => s.type === 'model_output').flatMap((s: any) => s.content ?? []);
/** The model can answer in words, for example to say why it will not draw something. Those words help more than "nothing came back". */
function nothing(answer: any, kind: MediaKind): PlainError {
  const words = answer.errors?.[0]?.message ?? contents(answer).find((x) => x.type === 'text' && x.text)?.text;
  return new PlainError(words ? `${NAME}: ${String(words).slice(0, 300)}` : `${NAME} finished but sent no ${kind}.`);
}

async function collect(handle: JobHandle, c: ProviderContext): Promise<MediaResult[]> {
  if (!/^[a-z0-9-]+$/i.test(handle.file ?? '')) throw new PlainError('This job cannot be collected any more.');
  const file = `${API}/files/${handle.file}`;
  await poll(NAME, c, 5, async () => {
    const { state, error } = await callJson(NAME, file, c, { headers: auth(c) });
    if (state === 'FAILED') throw new FinalError(`${NAME}: ${error?.message ?? 'the model could not make this one'}`);
    c.onStatus?.('Generating');
    return state === 'ACTIVE' || undefined;
  });
  return [{ kind: 'video', blob: await download(NAME, `${file}:download?alt=media`, c, auth(c)) }];
}

export const google: Provider = {
  id: 'google', name: NAME, about: 'Nano Banana pictures, Omni video with sound, and speech, straight from Google.', needs: 'key', local: false, inBrowser: true,
  keyPage: 'https://aistudio.google.com/apikey', makes: ['image', 'video', 'audio'],
  async models(c) {
    if (!c.key) throw new PlainError(`Add your ${NAME} key first.`);
    const models: ModelSpec[] = []; let page = '';
    do {
      const list = await callJson(NAME, `${API}/models?pageSize=1000${page && `&pageToken=${encodeURIComponent(page)}`}`, c, { headers: auth(c) });
      for (const m of list.models ?? []) { const model = readGeminiModel(m); if (model) models.push(model); }
      page = list.nextPageToken ?? '';
    } while (page);
    return models;
  },
  async generate(r, c) {
    const { model } = r; const kind = model.output;
    const format: Record<string, unknown> = { type: kind };
    const put = (choice: Choice | undefined, value: string | undefined, unit = '') => { if (choice && value && choice.values.includes(value)) format[choice.key] = value + unit; };
    put(model.aspect, r.aspect); put(model.resolution, r.resolution); put(model.duration, r.duration, 's');
    for (const extra of model.extras) put(extra, r.extras?.[extra.key]);

    const words = [r.prompt.trim()];
    if (kind === 'video') {
      if (r.end && !r.start) throw new PlainError(`${model.name} needs a start image to use an end image.`);
      if (r.end && Number(r.duration) > 10) throw new PlainError(`${model.name} makes up to 10 seconds between a start and an end image. Choose a shorter length.`);
      // The API takes pictures in one list and reads from the prompt what each one is for.
      if (r.start) words.push('Use the first image as the first frame of the video.');
      if (r.end) words.push('Use the second image as the last frame of the video.');
      if (r.start && r.references?.length) words.push('Use the other images only as references.');
    }
    const media = [r.start, r.end, ...(r.references ?? []).slice(0, model.slots.references?.max ?? 0)].filter((m) => m !== undefined);
    const input = [...await Promise.all(media.map(picture)), { type: 'text', text: words.join('\n') }];

    c.onStatus?.(kind === 'video' ? 'Sending' : 'Generating');
    const answer = await callJson(NAME, `${API}/interactions`, c, { headers: auth(c), paid: true, json: {
      model: model.id, input,
      // Google keeps a stored request for up to 55 days. Only a video that is collected later has to be stored.
      ...(kind === 'video' ? { response_format: { ...format, delivery: 'uri' } } : { response_format: format, store: false }),
      ...(kind === 'audio' ? { generation_config: { speech_config: [{ voice: r.voice ?? model.voice?.initial }] } } : {}),
    } });
    const made = contents(answer).filter((x) => x.type === kind);
    const file = made.map((x) => /\/files\/([a-z0-9-]+)/i.exec(x.uri ?? '')?.[1]).find(Boolean);
    if (kind === 'video' && file) { const handle = { file, kind }; c.onAccepted?.(handle); return collect(handle, c); }
    const results = made.filter((x) => x.data).map((x): MediaResult => ({ kind, blob: fromBase64(x.data, x.mime_type ?? { image: 'image/png', video: 'video/mp4', audio: 'audio/wav' }[kind]) }));
    if (!results.length) throw nothing(answer, kind);
    return results;
  },
  resume: collect,
};
