import { expect, it, vi } from 'vitest';
import { pixelArt, providerById, missing } from '../src/index.ts';
import type { ProviderContext } from '@openhiggsfield/contracts';

const provider = providerById(pixelArt.provider)!;
const input = { model: pixelArt, prompt: 'Purple lantern', seed: 137 };
const context: ProviderContext = { url: '', key: '' };

it('lists a local prompt-only sprite model without a server and keeps media private', async () => {
  const fetch = vi.fn();
  expect(await provider.models({ ...context, fetch }, vi.fn())).toEqual([pixelArt]);
  expect(provider).toMatchObject({ local: true, inBrowser: true, needs: 'none' });
  const blob = new Blob(['fixture'], { type: 'image/png' });
  const onStatus = vi.fn();
  const makeSprite = vi.fn<NonNullable<ProviderContext['makeSprite']>>(async options => {
    options.onProgress(75, 'Drawing');
    return blob;
  });
  expect(await provider.generate(input, { ...context, fetch, makeSprite, onStatus })).toEqual([{ kind: 'image', blob }]);
  expect(makeSprite).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Purple lantern', seed: 137 }));
  expect(fetch).not.toHaveBeenCalled();
  expect(onStatus).toHaveBeenCalledWith('Drawing · 75%');
  expect(missing({ ...input, references: [{ blob }] })).toBeTruthy();
});

it('rejects an empty or overlong caption, invalid seed, missing runtime and pre-cancelled jobs', async () => {
  const makeSprite = vi.fn();
  await expect(provider.generate(input, context)).rejects.toThrow('browser');
  for (const patch of [{ prompt: '' }, { prompt: 'cat '.repeat(13) }, { seed: -1 }, { seed: 0.9 }]) {
    await expect(provider.generate({ ...input, ...patch }, { ...context, makeSprite })).rejects.toThrow();
  }
  await expect(provider.generate(input, { ...context, makeSprite, signal: AbortSignal.abort() })).rejects.toThrow('Stopped');
  expect(makeSprite).not.toHaveBeenCalled();
});
