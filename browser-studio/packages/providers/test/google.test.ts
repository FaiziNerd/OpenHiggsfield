import { describe, expect, it, vi } from 'vitest';
import type { GenerateRequest, ModelSpec, ProviderContext } from '@openhiggsfield/contracts';
import { readGeminiModel } from '../src/adapters/google.ts';
import { providerById } from '../src/index.ts';

const API = 'https://generativelanguage.googleapis.com/v1beta';
const google = providerById('google')!;
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const answer = (...content: unknown[]) => json({ id: 'v1_x', status: 'completed', steps: [{ type: 'user_input', content: [{ type: 'image', data: 'bm8=' }] }, { type: 'thought' }, { type: 'model_output', content }] });
const context = (fetch: unknown, more: Partial<ProviderContext> = {}): ProviderContext => ({ key: 'test-key', url: '', pause: 0, fetch: fetch as typeof globalThis.fetch, ...more });
const model = (id: string): ModelSpec => readGeminiModel({ name: `models/${id}`, displayName: id })!;
const png = (byte: number) => ({ blob: new Blob([new Uint8Array([byte])], { type: 'image/png' }) });
const ask = (id: string, more: Partial<GenerateRequest> = {}): GenerateRequest => ({ model: model(id), prompt: ' a red boat ', ...more });
const sent = (fetch: any, call = 0) => JSON.parse(fetch.mock.calls[call][1].body);
const omni = 'gemini-omni-1.2-flash';

describe('Google Gemini models', () => {
  it('lists every page and keeps the models that make media', async () => {
    const fetch = vi.fn(async (url: any) => String(url).includes('pageToken=two')
      ? json({ models: [{ name: 'models/gemini-3.8-flash-tts' }] })
      : json({ models: [{ name: 'models/gemini-3.8-flash' }, { name: 'models/gemini-nano-banana-3', displayName: 'Nano Banana 3' }, { name: `models/${omni}` }, { name: 'models/gemini-2.5-flash-preview-tts' }, { name: 'models/gemini-embedding-2' }], nextPageToken: 'two' }));
    const models = await google.models(context(fetch));
    expect(models.map((m) => [m.id, m.output])).toEqual([['gemini-nano-banana-3', 'image'], [omni, 'video'], ['gemini-3.8-flash-tts', 'audio']]);
    expect(models[0]!.name).toBe('Nano Banana 3');
  });
  it('offers only the sizes a picture model takes', () => {
    expect(model('gemini-nano-banana-3').resolution!.values).toContain('8K');
    expect(model('gemini-3-pro-image').resolution!.values).not.toContain('8K');
    expect(model('gemini-3-pro-image').aspect!.values).not.toContain('8:1');
    expect(model('gemini-9-flash-image').resolution).toBeUndefined();
  });
  it('shows why a key was refused', async () => {
    const refused = [{ error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } }];
    await expect(google.models(context(async () => json(refused, 400)))).rejects.toThrow('API key not valid');
  });
});

describe('Google Gemini pictures and speech', () => {
  it('sends references before the prompt and does not store the request', async () => {
    const fetch = vi.fn(async () => answer({ type: 'image', mime_type: 'image/jpeg', data: 'AQI=' }));
    const [result] = await google.generate(ask('gemini-nano-banana-3', { aspect: '16:9', resolution: '2K', extras: { background: 'opaque' }, references: [png(1), png(2)] }), context(fetch));
    expect(result!.blob.type).toBe('image/jpeg'); expect(result!.blob.size).toBe(2);
    expect(sent(fetch)).toEqual({
      model: 'gemini-nano-banana-3', store: false,
      input: [{ type: 'image', mime_type: 'image/png', data: 'AQ==' }, { type: 'image', mime_type: 'image/png', data: 'Ag==' }, { type: 'text', text: 'a red boat' }],
      response_format: { type: 'image', aspect_ratio: '16:9', image_size: '2K', background: 'opaque' },
    });
  });
  it('sends only headers Google accepts from a web page', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => answer({ type: 'image', data: 'AQ==' }));
    await google.generate(ask('gemini-3-pro-image'), context(fetch));
    expect(Object.keys(fetch.mock.calls[0]![1].headers!).sort()).toEqual(['content-type', 'x-goog-api-key']);
  });
  it('passes on what the model says when it draws nothing', async () =>
    expect(google.generate(ask('gemini-3-pro-image'), context(async () => answer({ type: 'text', text: 'I cannot draw that.' })))).rejects.toThrow('I cannot draw that.'));
  it('speaks with the chosen voice', async () => {
    const fetch = vi.fn(async () => answer({ type: 'audio', mime_type: 'audio/wav', data: 'AQ==' }));
    const [result] = await google.generate(ask('gemini-3.8-flash-tts', { voice: 'Puck' }), context(fetch));
    expect(result).toMatchObject({ kind: 'audio' }); expect(result!.blob.type).toBe('audio/wav');
    expect(sent(fetch).generation_config).toEqual({ speech_config: [{ voice: 'Puck' }] });
  });
});

describe('Google Gemini video', () => {
  const video = (states: string[], uri = `${API}/files/abc-1:download?alt=media`) => vi.fn(async (url: string) => {
    if (url.endsWith('/interactions')) return answer({ type: 'video', mime_type: 'video/mp4', uri });
    if (url.endsWith(':download?alt=media')) return new Response('clip', { headers: { 'content-type': 'video/mp4' } });
    return json({ state: states.shift(), error: { message: 'It broke.' } });
  });
  it('hands over the job before waiting, then collects the file', async () => {
    const fetch = video(['PROCESSING', 'ACTIVE']); const order: string[] = [];
    const [result] = await google.generate(ask(omni, { aspect: '9:16', resolution: '1080p', duration: '8', start: png(1), end: png(2), references: [png(3)] }), context(fetch, { onAccepted: (h) => order.push(`${h.file} ${fetch.mock.calls.length}`) }));
    expect(order).toEqual(['abc-1 1']); expect(await result!.blob.text()).toBe('clip');
    const body = sent(fetch);
    expect(body.response_format).toEqual({ type: 'video', aspect_ratio: '9:16', resolution: '1080p', duration: '8s', delivery: 'uri' });
    expect(body.input.map((x: any) => x.data)).toEqual(['AQ==', 'Ag==', 'Aw==', undefined]);
    expect(body.input[3].text).toContain('second image as the last frame');
    expect(body.store).toBeUndefined();
  });
  it('collects a job again after the page was closed', async () => {
    const [result] = await google.resume!({ file: 'abc-1', kind: 'video' }, context(video(['ACTIVE'])));
    expect(result!.blob.size).toBe(4);
  });
  it('never sends the key to another address', async () => {
    const fetch = video(['ACTIVE'], 'https://evil.example/v1beta/files/abc-1:download');
    await google.generate(ask(omni), context(fetch));
    for (const [url] of fetch.mock.calls) expect(url.startsWith(`${API}/`)).toBe(true);
    await expect(google.resume!({ file: '../models' }, context(fetch))).rejects.toThrow('cannot be collected');
  });
  it('stops at a failed job', async () => expect(google.generate(ask(omni), context(video(['FAILED'])))).rejects.toThrow('It broke.'));
  it('refuses frames Google would reject before it sends anything', async () => {
    const fetch = vi.fn();
    await expect(google.generate(ask(omni, { end: png(1) }), context(fetch))).rejects.toThrow('needs a start image');
    await expect(google.generate(ask(omni, { start: png(1), end: png(2), duration: '12' }), context(fetch))).rejects.toThrow('10 seconds');
    expect(fetch).not.toHaveBeenCalled();
  });
});
