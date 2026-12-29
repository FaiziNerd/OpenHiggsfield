import { afterEach, expect, it, vi } from 'vitest';
import { deviceModels, installModel, isTurbo, providerById, turbo, type Device } from '../src/index.ts';

const recommendation = {
  id: 'z-image', name: turbo, license: 'Apache-2.0', gb: 12.2,
  url: 'https://huggingface.co/Comfy-Org/z_image_turbo', installed: true
};
const status: Device = {
  memoryGB: 24, vramGB: 24, gpu: 'Apple Silicon', diskGB: 78, comfy: true,
  installing: false, progress: 0, models: ['test.ckpt', turbo], recommendation, reason: ''
};
afterEach(() => vi.unstubAllGlobals());

it('only treats the exact permissive package as a suggested automatic installation', async () => {
  expect(isTurbo(recommendation)).toBe(true);
  expect(isTurbo({ ...recommendation, license: 'OpenRAIL' })).toBe(false);
  expect(isTurbo({ ...recommendation, name: 'other' })).toBe(false);
  const send = vi.fn(async () => Response.json({ installing: true }));
  vi.stubGlobal('fetch', send);
  expect(() => installModel('test', 'sdxl')).toThrow('manually');
  expect(send).not.toHaveBeenCalled();
  await installModel('test', 'z-image', 'http://127.0.0.1:43567');
  expect(send).toHaveBeenCalledExactlyOnceWith('http://127.0.0.1:43567/install', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ id: 'z-image' })
  }));
  await installModel('test', 'sdxl', 'http://127.0.0.1:43567', 'manual');
  expect(send).toHaveBeenLastCalledWith('http://127.0.0.1:43567/install', expect.objectContaining({
    body: JSON.stringify({ id: 'sdxl', acceptLicense: true, manual: true })
  }));
});

it('requests the exact installed name, modest dimensions and one optional reference through the paired adapter', async () => {
  const [model] = deviceModels(status);
  expect(model?.id).toBe('Z-Image Turbo');
  const fetch = vi.fn(async () => Response.json({ image: 'data:image/png;base64,AQ==' }));
  const context = { url: 'http://127.0.0.1:43567', key: 'test', fetch };
  const adapter = providerById('device')!;
  await adapter.generate({ model: model!, prompt: 'Sunlit snow', seed: 7, aspect: '1:1' }, context);
  expect(fetch).toHaveBeenCalledWith(context.url + '/generate', expect.objectContaining({
    body: JSON.stringify({ provider: 'comfyui', model: 'Z-Image Turbo', prompt: 'Sunlit snow', seed: 7, width: 512, height: 512 })
  }));
  await adapter.generate({ model: model!, prompt: 'Snow', aspect: '9:16', references: [
    { blob: new Blob([Uint8Array.of(1)], { type: 'image/png' }) }
  ] }, context);
  expect(fetch).toHaveBeenLastCalledWith(context.url + '/generate', expect.objectContaining({
    body: JSON.stringify({ provider: 'comfyui', model: 'Z-Image Turbo', prompt: 'Snow', width: 288, height: 512, image: 'data:image/png;base64,AQ==' })
  }));
});
