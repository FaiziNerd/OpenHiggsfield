import type { Provider, ProviderContext, ModelSpec } from '@openhiggsfield/contracts';
import { callJson, toDataUrl } from '../http.ts';

export interface DeviceChoice {
  id: string; name: string; url: string; license: string; gb: number; installed: boolean;
}
export interface Device {
  gpu: string; memoryGB: number; vramGB: number; diskGB: number | null; reason: string;
  comfy: boolean; installing: boolean; progress: number; error?: string; models: string[];
  recommendation: DeviceChoice | null;
  manualOptions?: DeviceChoice[];
}

export const turbo = 'Z-Image Turbo';
export const isTurbo = (choice?: DeviceChoice | null) =>
  choice?.id === 'z-image' && choice.name === turbo && choice.license === 'Apache-2.0';

const address = 'http://127.0.0.1:8789';
function request(c: ProviderContext, path: string, json?: object) {
  const origin = c.url || address;
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || new URL(origin).origin !== origin) {
    throw new Error('The image runner must be on this computer.');
  }
  return callJson('the image runner', origin + path, c, {
    headers: { Authorization: 'Bearer ' + c.key }, ...(json && { json })
  });
}
export const inspectDevice = (key: string, url = '', signal?: AbortSignal): Promise<Device> => request({ key, url, signal }, '/status');
export function installModel(key: string, id: string, url = '', mode: 'automatic' | 'manual' | 'legacy' = 'automatic') {
  if (id === 'z-image') return request({ key, url }, '/install', { id });
  if (mode === 'automatic') throw Error('Choose a model manually and review its license first.');
  return request({ key, url }, '/install', { id, acceptLicense: true, ...(mode === 'manual' && { manual: true }) });
}

export function deviceModels(s: Device): ModelSpec[] {
  const names = s.models.slice().sort((a,b) => Number(b === s.recommendation?.name) - Number(a === s.recommendation?.name));
  return names.map((name): ModelSpec => ({
    id: name, provider: 'device', name, maker: 'ComfyUI', output: 'image',
    about: name === turbo ? 'Local image generation and variations · Apache-2.0' : 'Manual checkpoint · Review the model’s use restrictions.',
    promptKey: 'prompt', promptRequired: true, seed: 'seed',
    aspect: { key: 'aspect', values: ['1:1','16:9','9:16'], initial: '1:1' },
    extras: [], slots: { references: { key: 'image', accept: 'image', max: 1, list: false, required: false } }
  }));
}

export const device: Provider = {
  id: 'device', name: 'Model setup', needs: 'runner', local: true, inBrowser: true,
  about: 'Choose a local image checkpoint for this computer.', makes: ['image'],
  async models(c) { return deviceModels(await request(c, '/status')); },
  async generate({ model, prompt, aspect, seed, references }, c) {
    const ref = references?.[0];
    const size = model.id === turbo ? 512 : 1024;
    const result = await request(c, '/generate', {
      provider: 'comfyui', model: model.id, prompt, seed,
      width: aspect === '9:16' ? size * 9 / 16 : size, height: aspect === '16:9' ? size * 9 / 16 : size,
      ...(ref && { image: await toDataUrl(ref.blob) })
    });
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(result.image)) throw Error('No image received.');
    return [{ kind: 'image', blob: await (await fetch(result.image)).blob() }];
  }
};
