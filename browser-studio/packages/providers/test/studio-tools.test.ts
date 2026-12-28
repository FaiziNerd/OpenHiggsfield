import { expect, it, vi } from 'vitest';
import { train, trainingGraph } from '../src/adapters/training.ts';
import { fill, LOCAL_MODELS } from '../src/adapters/comfyui.ts';
import { dub } from '../src/adapters/dubbing.ts';

it('checks LoRA inputs and trains on one batch of approved images with a safe output prefix', async () => {
  expect(() => trainingGraph('sd', '../bad', 'a cup', 100, [])).toThrow(/name/);
  expect(() => trainingGraph('sd', 'cups', 'a cup', 100, [])).toThrow(/10 to 30/);
  let uploads = 0;
  const fetcher: typeof fetch = async (path, options) => {
    const url = new URL(String(path));
    const name = url.pathname.split('/').pop()!;
    if (url.pathname.startsWith('/object_info/')) return Response.json({ [name]: { input: { required: { ckpt_name: [['sd.safetensors']] } } } });
    if (name === 'image') return Response.json({ name: ++uploads + '.png' });
    if (name === 'prompt') {
      const graph = JSON.parse(String(options?.body)).prompt;
      expect(graph.load9.inputs.image).toBe('10.png');
      expect(graph.train.inputs.steps).toBe(100);
      expect(graph.train.inputs.latents).toEqual(['encode', 0]);
      expect(graph.encode.inputs.pixels).toEqual(['batch9', 0]);
      expect(graph.save.inputs.prefix).toBe('loras/cups');
      return Response.json({ prompt_id: 'job' });
    }
    expect(url.pathname).toBe('/history/job');
    return Response.json({ job: { status: { completed: true } } });
  };
  const files = Array.from({ length: 10 }, () => new File(['x'], 'photo.png', { type: 'image/png' }));
  const result = await train({ key: '', url: 'http://localhost:8188', fetch: fetcher }, 'sd.safetensors', 'cups', 'ceramic cup', 100, files);
  expect(result).toContain('output/loras/cups_100');
});

it('conditions LTX on the recording and puts the original voice on the output', async () => {
  const model = LOCAL_MODELS.find(m => m.id === 'lip-sync')!;
  const graph = await fill({ model, prompt: 'hello', duration: '3', start: { blob: new Blob(), name: 'face.png' },
    audio: { blob: new Blob(), name: 'speech.wav' } }, async file => file!.name!);
  expect(graph.voice!.inputs.audio).toBe('speech.wav');
  expect(graph['15']!.class_type).toBe('SetLatentNoiseMask');
  expect(graph['25']!.inputs.audio).toEqual(['trim', 0]);
  expect(graph['6']!.inputs.length).toBe(73);
});

it('sends only one paid dub request and downloads the completed audio without the key', async () => {
  const request = vi.fn<typeof fetch>(async (url, options) => {
    if (String(url).includes('storage.googleapis.com')) {
      expect(options?.headers).toBeUndefined();
      return new Response('audio');
    }
    expect(options?.headers).toMatchObject({ 'xi-api-key': 'fixture' });
    if (options?.method === 'POST') {
      expect((options.body as FormData).get('target_language')).toBe('es');
      return Response.json({ project_id: 'proj', language_ids: ['lang'] });
    }
    expect(String(url)).toMatch(/project\/proj\/language\/lang$/);
    return Response.json({ status: 'completed', outputs: { lossless_audio: 'https://storage.googleapis.com/out.flac' } });
  });
  expect(await (await dub({ key: 'fixture', url: '', fetch: request }, new Blob(), 'es')).text()).toBe('audio');
  expect(request).toHaveBeenCalledTimes(3);
});
