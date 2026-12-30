/**
 * Measures and sets the loudness of a finished stereo or mono mix.
 * Loudness follows ITU-R BS.1770: K-weighting, 400 ms blocks, then the absolute and relative gates.
 * Peaks are read between samples as well (4x), because a decoder can overshoot the samples themselves.
 * Everything works in chunks, so a ten-minute film needs no second copy of its sound.
 */

/** `peak` only turns down a mix that would distort. A number is a loudness target in LUFS. */
export type LoudnessGoal = 'peak' | number;
/** `lufs` is null when the sound is silent or shorter than one 400 ms block. */
export interface Level { lufs: number | null; peak: number }
export interface LevelChange { before: Level; after: Level }

/** Leaves room for the overshoot that AAC and Opus add. */
export const PEAK_CEILING = -1;
/** Raising a near-silent recording further would mostly raise its noise. */
const MAX_BOOST = 20;
/** The limiter may shave this much off the highest peaks. More than that is audible, so the mix stays quieter instead. */
const MAX_LIMITING = 6;

const CHUNK = 8192;
const BEHIND = 7;
const AHEAD = 8;
const SEGMENT = 64;
const linear = (db: number) => 10 ** (db / 20);
const decibels = (value: number) => 20 * Math.log10(value);

/** Windowed sinc for the three points between two samples. */
const between = [1, 2, 3].map(step => {
  const taps = Array.from({ length: BEHIND + AHEAD + 1 }, (_, i) => {
    const x = i - BEHIND - step / 4;
    return Math.sin(Math.PI * x) / (Math.PI * x) * Math.cos(Math.PI * x / (2 * (AHEAD + .5))) ** 2;
  });
  const sum = taps.reduce((a, b) => a + b);
  return Float64Array.from(taps, tap => tap / sum);
});
/** No point between samples can exceed its neighbours by more than this. */
const REACH = Math.max(...between.map(taps => taps.reduce((sum, tap) => sum + Math.abs(tap), 0)));

/** The highest level from sample `i` up to, but not including, the next one. */
function peakAt(data: Float32Array, i: number) {
  const [first, second, third] = between as [Float64Array, Float64Array, Float64Array];
  let a = 0, b = 0, c = 0;
  const from = Math.max(0, BEHIND - i), to = Math.min(first.length, data.length + BEHIND - i);
  for (let t = from; t < to; t++) {
    const value = data[i + t - BEHIND]!;
    a += value * first[t]!; b += value * second[t]!; c += value * third[t]!;
  }
  return Math.max(Math.abs(data[i]!), Math.abs(a), Math.abs(b), Math.abs(c));
}
function highest(data: Float32Array, from: number, to: number) {
  let peak = 0;
  for (let i = Math.max(0, from); i < Math.min(data.length, to); i++) {
    const value = Math.abs(data[i]!);
    if (value > peak) peak = value;
  }
  return peak;
}

/** The two K-weighting filters for any sample rate. At 48 kHz these are the coefficients printed in BS.1770. */
function weighting(rate: number) {
  const shelf = Math.tan(Math.PI * 1681.974450955533 / rate);
  const q = .7071752369554196, high = 10 ** (3.999843853973347 / 20), band = high ** .4996667741545416;
  const a = 1 + shelf / q + shelf * shelf;
  const pass = Math.tan(Math.PI * 38.13547087602444 / rate);
  const p = .5003270373238773, b = 1 + pass / p + pass * pass;
  return [
    [(high + band * shelf / q + shelf * shelf) / a, 2 * (shelf * shelf - high) / a, (high - band * shelf / q + shelf * shelf) / a,
      2 * (shelf * shelf - 1) / a, (1 - shelf / q + shelf * shelf) / a],
    [1, -2, 1, 2 * (pass * pass - 1) / b, (1 - pass / p + pass * pass) / b],
  ] as const;
}

class Meter {
  private readonly filters;
  private readonly memory: Float64Array[];
  private readonly recent: Float32Array[];
  private readonly hop: number;
  /** Energy of each 100 ms. Four neighbours make one block, so blocks overlap by 75%. */
  private readonly hops: number[] = [];
  private energy = 0;
  private filled = 0;
  private peak = 0;

  constructor(channels: number, rate: number) {
    this.filters = weighting(rate);
    this.memory = Array.from({ length: channels }, () => new Float64Array(4));
    this.recent = Array.from({ length: channels }, () => new Float32Array(BEHIND + AHEAD));
    this.hop = Math.round(rate / 10);
  }

  push(parts: readonly Float32Array[]) {
    const [[b0, b1, b2, a1, a2], [, , , c1, c2]] = this.filters;
    const length = parts[0]!.length;
    for (let at = 0; at < length;) {
      const end = Math.min(length, at + this.hop - this.filled);
      parts.forEach((part, channel) => {
        const m = this.memory[channel]!;
        let [s1, s2, t1, t2] = m as unknown as [number, number, number, number];
        let sum = 0;
        for (let i = at; i < end; i++) {
          const x = part[i]!;
          const y = b0 * x + s1;
          s1 = b1 * x - a1 * y + s2;
          s2 = b2 * x - a2 * y;
          const z = y + t1;
          t1 = -2 * y - c1 * z + t2;
          t2 = y - c2 * z;
          sum += z * z;
        }
        m[0] = s1; m[1] = s2; m[2] = t1; m[3] = t2;
        this.energy += sum;
      });
      this.filled += end - at;
      at = end;
      if (this.filled === this.hop) {
        this.hops.push(this.energy / this.hop);
        this.energy = this.filled = 0;
      }
    }
    parts.forEach((part, channel) => this.findPeak(part, channel));
  }

  private findPeak(part: Float32Array, channel: number) {
    const old = this.recent[channel]!;
    const data = new Float32Array(old.length + part.length);
    data.set(old);
    data.set(part, old.length);
    this.peak = Math.max(this.peak, highest(part, 0, part.length));
    for (let at = BEHIND; at < data.length - AHEAD; at += SEGMENT) {
      const end = Math.min(data.length - AHEAD, at + SEGMENT);
      if (highest(data, at - BEHIND, end + AHEAD) * REACH <= this.peak) continue;
      for (let i = at; i < end; i++) this.peak = Math.max(this.peak, peakAt(data, i));
    }
    old.set(data.subarray(data.length - old.length));
  }

  level(): Level {
    this.recent.forEach((_, channel) => this.findPeak(new Float32Array(AHEAD), channel));
    const blocks: number[] = [];
    for (let i = 3; i < this.hops.length; i++)
      blocks.push((this.hops[i]! + this.hops[i - 1]! + this.hops[i - 2]! + this.hops[i - 3]!) / 4);
    const loudness = (energy: number) => -.691 + 10 * Math.log10(energy);
    const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
    const heard = blocks.filter(energy => loudness(energy) > -70);
    const gate = heard.length ? loudness(mean(heard)) - 10 : 0;
    return { lufs: heard.length ? loudness(mean(heard.filter(energy => loudness(energy) > gate))) : null, peak: decibels(this.peak) };
  }
}

/** Lets the page draw and a Stop button work during a long mix. */
function pauses(signal?: AbortSignal) {
  let last = performance.now();
  return async () => {
    signal?.throwIfAborted();
    if (performance.now() - last < 40) return;
    await new Promise<void>(resolve => setTimeout(resolve));
    signal?.throwIfAborted();
    last = performance.now();
  };
}

export async function measureLoudness(channels: readonly Float32Array[], rate: number, signal?: AbortSignal): Promise<Level> {
  const meter = new Meter(channels.length, rate);
  const pause = pauses(signal);
  for (let at = 0; at < channels[0]!.length; at += CHUNK) {
    meter.push(channels.map(data => data.subarray(at, at + CHUNK)));
    await pause();
  }
  return meter.level();
}

/**
 * Applies a gain and holds peaks under the ceiling. The gain starts to fall 5 ms before a peak and recovers over about 100 ms.
 * Without `write` this only measures what would come out. All channels share one gain, so the stereo picture stays in place.
 */
async function limit(channels: readonly Float32Array[], rate: number, gain: number, ceiling: number, write: boolean, signal?: AbortSignal) {
  const length = channels[0]!.length;
  const look = Math.max(BEHIND + AHEAD, Math.round(rate * .005));
  const release = Math.exp(-1 / (rate * .1));
  const meter = new Meter(channels.length, rate);
  const pause = pauses(signal);
  // The lowest gain of the last `look` samples: candidates in rising order, oldest first.
  // Rings with a power-of-two size, so a mask replaces the slower remainder.
  const size = 2 ** Math.ceil(Math.log2(look + 1)), mask = size - 1;
  const places = new Float64Array(size), values = new Float64Array(size);
  let head = 0, count = 0;
  // Averaging over the same span turns each step into a slope that still arrives in time.
  const span = new Float64Array(look).fill(1);
  let total = look, held = 1, previous = 0, spot = 0;
  // Samples since the limiter last had anything to do. After a full span the gain is exactly one again.
  let rest = look;
  const peaks = new Float64Array(SEGMENT);
  let parts = channels.map(() => new Float32Array(Math.min(CHUNK, length)));
  let done = 0, used = 0;
  for (let n = 0; n < length + look - 1; n++) {
    const slot = n & SEGMENT - 1;
    if (!slot) {
      peaks.fill(0);
      for (const data of channels) {
        if (highest(data, n - BEHIND, n + SEGMENT + AHEAD) * REACH * gain <= ceiling) continue;
        for (let i = 0; i < SEGMENT && n + i < length; i++) peaks[i] = Math.max(peaks[i]!, peakAt(data, n + i));
      }
    }
    const peak = peaks[slot]!;
    // A point between two samples depends on the gain at both of them.
    const wanted = Math.min(1, ceiling / (gain * Math.max(peak, previous)));
    previous = peak;
    if (wanted < 1 || rest < look) {
      while (count && values[head + count - 1 & mask]! >= wanted) count--;
      values[head + count & mask] = wanted;
      places[head + count & mask] = n;
      count++;
      if (places[head]! <= n - look) { head = head + 1 & mask; count--; }
      const lowest = values[head]!;
      held = Math.min(lowest, 1 - (1 - held) * release);
      if (lowest === 1 && held > .99999) held = 1;
      total += held - span[spot]!;
      span[spot] = held;
      if (++spot === look) spot = 0;
      rest = held === 1 ? rest + 1 : 0;
      if (rest >= look) { total = look; count = 0; }
    }
    const at = n - look + 1;
    if (at < 0) continue;
    const factor = gain * total / look;
    for (let c = 0; c < channels.length; c++) parts[c]![used] = channels[c]![at]! * factor;
    if (++used === parts[0]!.length) {
      meter.push(parts);
      if (write) parts.forEach((part, c) => channels[c]!.set(part, done));
      done += used;
      used = 0;
      if (length - done < parts[0]!.length) parts = parts.map(part => part.subarray(0, length - done));
      await pause();
    }
  }
  return meter.level();
}

/** Changes the samples in place. The result can stay below the target when only heavy limiting would reach it. */
export async function matchLoudness(channels: readonly Float32Array[], rate: number, goal: LoudnessGoal, signal?: AbortSignal): Promise<LevelChange> {
  const before = await measureLoudness(channels, rate, signal);
  if (before.peak === -Infinity) return { before, after: before };
  if (goal === 'peak' || before.lufs === null) return { before, after: await turn(Math.min(0, PEAK_CEILING - before.peak)) };
  const most = Math.min(MAX_BOOST, PEAK_CEILING + MAX_LIMITING - before.peak);
  let gain = Math.min(goal - before.lufs, most);
  if (before.peak + gain <= PEAK_CEILING) return { before, after: await turn(gain) };
  // Limiting takes some loudness away. Rehearse, correct and only then change the samples.
  const wanted = before.lufs + gain;
  let ceiling = PEAK_CEILING;
  for (let attempt = 0; attempt < 4; attempt++) {
    const heard = await limit(channels, rate, linear(gain), linear(ceiling), false, signal);
    const over = heard.peak - PEAK_CEILING;
    const missing = wanted - (heard.lufs ?? wanted);
    if (over < .01 && (Math.abs(missing) < .1 || gain >= most)) break;
    if (over >= .01) ceiling -= over;
    gain = Math.min(gain + missing, most);
  }
  return { before, after: await limit(channels, rate, linear(gain), linear(ceiling), true, signal) };

  async function turn(change: number): Promise<Level> {
    if (!change) return before;
    signal?.throwIfAborted();
    const factor = linear(change);
    for (const data of channels) for (let i = 0; i < data.length; i++) data[i] = data[i]! * factor;
    return { lufs: before.lufs === null ? null : before.lufs + change, peak: before.peak + change };
  }
}

/** The channels of a decoded or rendered sound. */
export const channelsOf = (sound: AudioBuffer) => Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
