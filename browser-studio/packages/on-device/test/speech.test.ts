import { expect, test, vi } from 'vitest';
import { logMel, recognize, speechWindows, tokenizer } from '../src/speech.ts';

test('decodes spaces and UTF-8 across byte tokens', () => {
  const decode = tokenizer({ Hello: 0, 'ĠcafÃ': 1, '©': 2 });
  expect(decode([0, 1, 2])).toBe('Hello café');
});
test('skips silence and keeps absolute offsets in long edits', () => {
  const audio = new Float32Array(34 * 16000); expect(speechWindows(audio)).toEqual([]);
  audio.fill(0.5, 16000, 32000); audio.fill(0.5, 32 * 16000);
  expect(speechWindows(audio)).toEqual([{ start: 16000, end: 32000 }, { start: 32 * 16000, end: 34 * 16000 }]);
});
test('computes a frequency-selective, padded Whisper input', () => {
  const features = logMel(Float32Array.from({ length: 1600 }, (_, i) => Math.sin(2 * Math.PI * i / 16)));
  expect(features.length).toBe(80 * 3000);
  const bands = features.filter((_, i) => i % 3000 === 5);
  expect(bands.indexOf(Math.max(...bands))).toBe(26);
  expect(features.at(-1)).toBeCloseTo(Math.max(...bands) - 2);
});
test('runs the encoder once, pairs timestamp tokens and releases both sessions', async () => {
  const release = vi.fn(); const ids = [50363, 1, 50413, 50418, 2, 50438, 50256];
  class Tensor { data = new Float32Array(51864); dims = [1, 1, 51864]; dispose() {} }
  const run = vi.fn(async () => {
    const logits = new Tensor(); logits.data[ids.shift()!] = 30; return { logits };
  });
  const encoder = vi.fn(async () => ({ last_hidden_state: new Tensor() }));
  const create = vi.fn().mockResolvedValueOnce({ run: encoder, release }).mockResolvedValueOnce({ run, release });
  const audio = new Float32Array(48000); audio.fill(0.5, 16000);
  const download = async (f: { url: string }) => new TextEncoder().encode(JSON.stringify(f.url.endsWith('vocab.json') ? { Hello: 1, Bye: 2 } : { suppress_tokens: [] })).buffer;
  const lines = await recognize(audio, { Tensor, InferenceSession: { create } }, download, vi.fn());
  expect(lines.map((l) => [l.start, l.text])).toEqual([[1, 'Hello'], [2.1, 'Bye']]); expect(lines[1]!.length).toBeCloseTo(0.4);
  expect(encoder).toHaveBeenCalledTimes(1); expect(run).toHaveBeenCalledTimes(7); expect(release).toHaveBeenCalledTimes(2);
});
