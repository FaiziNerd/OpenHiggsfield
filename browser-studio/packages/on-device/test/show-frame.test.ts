// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { showFrame } from '../src/frames.ts';

afterEach(() => vi.unstubAllGlobals());

it('waits for the requested picture when the seek is reported early', async () => {
  const stale = [0, 0, 1e6 / 30];
  const seen: number[] = [];
  vi.stubGlobal('VideoFrame', class {
    timestamp = stale.shift()!;
    constructor() { seen.push(this.timestamp); }
    close() {}
  });
  let time = 0;
  const video = Object.assign(new EventTarget(), {}) as HTMLVideoElement;
  Object.defineProperty(video, 'currentTime', { get: () => time, set: (to: number) => { time = to; queueMicrotask(() => video.dispatchEvent(new Event('seeked'))); } });
  await showFrame(video, [0, 1 / 30, 2 / 30], 1, .1, new AbortController().signal);
  expect(time).toBeCloseTo(.05);
  expect(seen).toEqual([0, 0, 1e6 / 30]);
});
