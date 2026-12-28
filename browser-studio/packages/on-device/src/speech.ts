/** Whisper tiny.en, Apache-2.0. The worker supplies its verified downloader and ONNX Runtime. */
import type { Progress } from './stage.ts';

const root = 'https://huggingface.co/Xenova/whisper-tiny.en/resolve/79fb389fc764e7c395bd330e9531d9d32ada7049/';
const encoderFile = { url: root + 'onnx/encoder_model_quantized.onnx', size: 10124913, sha256: '8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90' };
const decoderFile = { url: root + 'onnx/decoder_model_quantized.onnx', size: 30459718, sha256: '62b1761a6c23961cdabbf7caa25495525d78528a64baacf7e4283c83cb2941f1' };
const vocabFile = { url: root + 'vocab.json', size: 999186, sha256: 'f6bd25a65e4e63ca31360e9fb11c7e4f9a391a78385d640acd814092dd6eee4f' };
const configFile = { url: root + 'generation_config.json', size: 1590, sha256: '132c95ba9db45f4498f2eab3fea7c1d6a174005010f8f6b7d20cfd5e9795996b' };
type Download = (file: typeof encoderFile) => Promise<ArrayBuffer>;
interface Tensor { data: Float32Array; dims: number[]; dispose(): void }
interface Session { run(inputs: Record<string, Tensor>, names: string[]): Promise<Record<string, Tensor>>; release(): Promise<void> }
interface Runtime {
  Tensor: new (type: string, data: Float32Array | BigInt64Array, dims: number[]) => Tensor;
  InferenceSession: { create(bytes: Uint8Array, options: { executionProviders: string[] }): Promise<Session> };
}
export interface SpeechLine { start: number; length: number; text: string }

const rate = 16000; const frames = 3000; const hop = 160;
// 25 ms periodic Hann window. Precompute the real and imaginary coefficients once.
function spectrum() {
  const re = new Float32Array(201 * 400); const im = new Float32Array(re.length);
  for (let i = 0; i < 400; i++) {
    const phase = 2 * Math.PI * i / 400; const w = (1 - Math.cos(phase)) / 2;
    for (let k = 0; k <= 200; k++) { re[k * 400 + i] = w * Math.cos(k * phase); im[k * 400 + i] = w * Math.sin(k * phase); }
  }
  // Slaney mel scale, 80 triangular bands, area normalized.
  const mel = 15 + 27 * Math.log(8) / Math.log(6.4);
  const edges = Array.from({ length: 82 }, (_, i) => { const m = i * mel / 81; return m < 15 ? m * 1000 / 15 : 1000 * 6.4 ** ((m - 15) / 27); });
  const bands = Array.from({ length: 80 }, (_, b) => {
    const a = edges[b]!; const mid = edges[b + 1]!; const end = edges[b + 2]!; const weights = [];
    for (let k = Math.ceil(a / 40); k * 40 < end && k <= 200; k++) weights.push({ k, w: 2 / (end - a) * Math.min((k * 40 - a) / (mid - a), (end - k * 40) / (end - mid)) });
    return weights;
  });
  return { re, im, bands };
}
let tables: ReturnType<typeof spectrum> | undefined;
export function logMel(audio: Float32Array) {
  const { re, im, bands } = tables ??= spectrum(); const power = new Float32Array(201);
  const out = new Float32Array(frames * 80).fill(-10); const window = new Float32Array(400); let peak = -10;
  for (let f = 0; f < frames && f * hop < audio.length + 200; f++) {
    for (let i = 0; i < 400; i++) window[i] = audio[Math.abs(f * hop + i - 200)] ?? 0;
    for (let k = 0; k <= 200; k++) {
      let x = 0; let y = 0;
      for (let i = 0, j = k * 400; i < 400; i++, j++) { x += window[i]! * re[j]!; y += window[i]! * im[j]!; }
      power[k] = x * x + y * y;
    }
    bands.forEach((weights, b) => {
      let sum = 0; for (const { k, w } of weights) sum += power[k]! * w;
      const value = Math.log10(Math.max(1e-10, sum)); peak = Math.max(peak, value); out[b * frames + f] = value;
    });
  }
  return out.map((v) => (Math.max(peak - 8, v) + 4) / 4);
}

/** Undo the byte alphabet used by the English tokenizer before decoding UTF-8. */
export function tokenizer(vocab: Record<string, number>) {
  const bytes = new Map<string, number>(); let extra = 256;
  for (let i = 0; i < 256; i++) bytes.set(String.fromCharCode(i < 33 || (i > 126 && i < 161) || i === 173 ? extra++ : i), i);
  const tokens: string[] = []; for (const [word, id] of Object.entries(vocab)) tokens[id] = word;
  return (ids: number[]) => new TextDecoder().decode(Uint8Array.from([...ids.map((id) => tokens[id]).join('')], (c) => bytes.get(c)!)).trim();
}

const eos = 50256; const startToken = 50257; const silence = 50361; const stamp = 50363;
// Timestamps are 20 ms ticks. Generate a start, words, an end, then another start or EOS.
function predict(scores: Float32Array, ids: number[], minimum: number, suppress: number[]) {
  const last = ids.at(-1)!; const first = ids.length === 1; const afterEnd = last >= stamp && ids.at(-2)! < eos;
  if (first) {
    const blank = scores[silence]!; let sum = 0; for (const x of scores) sum += Math.exp(x - blank);
    if (1 / sum > 0.6) return eos;
  }
  for (const i of suppress) scores[i] = -Infinity;
  let word = eos;
  if (!first && !afterEnd) {
    if (last >= stamp) scores[220] = -Infinity;
    for (let i = 0; i < eos; i++) if (scores[i]! > scores[word]!) word = i;
    if (last >= stamp) return word;
  }
  const low = minimum + (last < eos ? 1 : 0); const high = first ? stamp + 2 : scores.length;
  let tick = low; let mass = 0;
  if (low >= high) return eos;
  for (let i = low; i < high; i++) {
    if (scores[i]! > scores[tick]!) tick = i;
    mass += Math.exp(scores[i]! - scores[word]!);
  }
  return first || mass > 1 ? tick : word;
}

async function decode(ort: Runtime, decoder: Session, hidden: Tensor, textOf: (ids: number[]) => string, suppress: number[], offset: number, duration: number) {
  const ids = [startToken]; const lines: SpeechLine[] = []; let words: number[] = []; let tick = stamp;
  while (ids.length < 448) {
    const input = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
    const result = await decoder.run({ input_ids: input, encoder_hidden_states: hidden }, ['logits']);
    const logits = result.logits!; const scores = logits.data.subarray(-logits.dims.at(-1)!);
    const id = predict(scores, ids, tick, suppress); logits.dispose(); input.dispose();
    if (id < eos) words.push(id);
    else {
      const start = (tick - stamp) / 50; const end = id === eos ? duration : Math.min(duration, (id - stamp) / 50);
      const text = textOf(words);
      if (text && end > start) lines.push({ start: offset + start, length: end - start, text });
      if (id === eos || end >= duration) break;
      words = []; tick = id;
    }
    ids.push(id);
  }
  return lines;
}

/** Use quiet gaps near the end of each window to avoid cutting a word in half. */
export function speechWindows(samples: Float32Array) {
  const windows = []; const step = rate / 50; let start = 0;
  const level = (at: number) => { let sum = 0; for (let i = at; i < Math.min(samples.length, at + step); i++) sum += samples[i]! ** 2; return sum / step; };
  while (start < samples.length) {
    if (level(start) < 1e-7) { start += step; continue; }
    let end = start + 30 * rate;
    if (end < samples.length) {
      let best = Infinity;
      for (let at = end - step; at > start + 25 * rate; at -= step) {
        const energy = level(at - step) + level(at) + level(at + step);
        if (energy < best) { best = energy; end = at; }
      }
    } else end = samples.length;
    const next = end;
    while (end - start > step && level(end - step) < 1e-7) end -= step;
    windows.push({ start, end }); start = next;
  }
  return windows;
}
export async function recognize(samples: Float32Array, ort: Runtime, download: Download, progress: Progress) {
  const windows = speechWindows(samples); const lines: SpeechLine[] = [];
  if (!windows.length) return lines;
  const json = async (file: typeof vocabFile) => JSON.parse(new TextDecoder().decode(await download(file)));
  const textOf = tokenizer(await json(vocabFile)); const { suppress_tokens } = await json(configFile);
  const create = async (file: typeof encoderFile) => ort.InferenceSession.create(new Uint8Array(await download(file)), { executionProviders: ['wasm'] });
  const encoder = await create(encoderFile); let decoder: Session | undefined;
  try {
    decoder = await create(decoderFile);
    for (const [i, { start, end }] of windows.entries()) {
      progress(i / windows.length, `Listening · ${i + 1} of ${windows.length}`);
      const features = new ort.Tensor('float32', logMel(samples.subarray(start, end)), [1, 80, frames]);
      const result = await encoder.run({ input_features: features }, ['last_hidden_state']); features.dispose();
      const hidden = result.last_hidden_state!;
      try { lines.push(...await decode(ort, decoder, hidden, textOf, suppress_tokens, start / rate, (end - start) / rate)); }
      finally { hidden.dispose(); }
    }
  } finally { await encoder.release(); await decoder?.release(); }
  return lines;
}
