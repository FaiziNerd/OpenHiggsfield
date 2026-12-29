import { PlainError, type ModelSpec, type Provider } from '@openhiggsfield/contracts';

export const pixelArt: ModelSpec = {
  id: 'mini-pixel-art', name: 'Mini Pixel Art', maker: 'AnticPan', provider: 'browser-image', output: 'image',
  about: 'Draw a 16 × 16 pixel sprite from a few English words. Runs on this device. First use needs up to 50 MB.',
  promptKey: 'prompt', promptRequired: true, promptMax: 120, slots: {}, extras: [], seed: 'seed',
  aspect: { key: 'aspect', values: ['1:1'], initial: '1:1' },
};
export const browserImage: Provider = {
  id: pixelArt.provider, name: 'Browser image', about: pixelArt.about, needs: 'none', local: true, inBrowser: true, makes: ['image'],
  async models() { return [pixelArt]; },
  async generate({ prompt, seed = 42 }, { makeSprite, signal, onStatus }) {
    if (!makeSprite) throw new PlainError('Reopen the studio in a recent browser to use Mini Pixel Art.');
    const words = prompt.trim().match(/[a-z0-9]+(?:[-'][a-z0-9]+)*/gi);
    if (!words?.length || words.length > 12) throw new PlainError('Describe a single object in up to 12 English words.');
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new PlainError('Enter a positive whole number for the seed.');
    try {
      signal?.throwIfAborted();
      const blob = await makeSprite({ prompt, seed, signal, onProgress: (percent, label) => onStatus?.(label + ' · ' + percent + '%') });
      signal?.throwIfAborted();
      if (blob.type !== 'image/png' || !blob.size) throw new PlainError('No image was saved. Choose a new seed and try again.');
      return [{ kind: 'image', blob }];
    } catch (error) {
      if (signal?.aborted) throw new PlainError('Stopped.');
      throw error;
    }
  }
};
