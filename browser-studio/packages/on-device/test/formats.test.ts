import { afterEach, expect, it, vi } from 'vitest';
import { chooseSound, chooseVideo, movieFormats } from '../src/formats.ts';
import { writeMovie } from '../src/movie.ts';

afterEach(() => vi.unstubAllGlobals());
const hd = { width: 1920, height: 1080, fps: 24, bitrate: 10_000_000 };
/** A browser that can encode only the codecs starting with these names. */
function browser(...known: string[]) {
  const isConfigSupported = async ({ codec }: { codec: string }) => ({ supported: known.some(name => codec.startsWith(name)) });
  vi.stubGlobal('VideoEncoder', { isConfigSupported });
  vi.stubGlobal('AudioEncoder', { isConfigSupported });
  vi.stubGlobal('document', { createElement: () => ({ canPlayType: () => 'probably' }) });
}
const canvas = { width: 1920, height: 1080 } as HTMLCanvasElement;

it('uses H.264 unless the browser has none, then VP9', async () => {
  browser('avc1', 'vp09', 'av01', 'mp4a');
  expect(await chooseVideo(hd)).toMatchObject({ family: 'avc', config: { bitrate: 10_000_000, avc: { format: 'avc' } } });
  expect(await movieFormats(hd)).toEqual({ ready: ['h264', 'av1'], automatic: 'H.264' });
  browser('vp09', 'opus');
  expect(await chooseVideo(hd)).toMatchObject({ family: 'vp9', config: { bitrate: 7_000_000 } });
  expect(await movieFormats(hd)).toEqual({ ready: ['webm'], automatic: 'VP9' });
});
it('tries a higher level when the first is refused', async () => {
  browser('vp09.00.51', 'opus');
  expect((await chooseVideo({ ...hd, width: 3840, height: 2160 }, 'webm'))?.config.codec).toBe('vp09.00.51.08');
});
it('only ever puts Opus in a WebM file', async () => {
  browser('mp4a', 'opus');
  const sound = { sampleRate: 48000, numberOfChannels: 2 };
  expect((await chooseSound(sound))?.name).toBe('aac');
  expect((await chooseSound(sound, { format: 'webm' }))?.name).toBe('opus');
  browser('mp4a');
  expect(await chooseSound(sound, { format: 'webm' })).toBeNull();
});
it('reports nothing for a browser without frame encoders', async () => {
  vi.stubGlobal('VideoEncoder', undefined);
  vi.stubGlobal('AudioEncoder', undefined);
  expect(await movieFormats(hd)).toEqual({ ready: [], automatic: '' });
});
it('refuses a chosen format that is missing instead of writing another one', async () => {
  browser('avc1', 'mp4a');
  await expect(writeMovie({ canvas, seconds: 1, format: 'av1', draw() {} })).rejects.toThrow('cannot save MP4 · AV1');
});
