import FlowCalculator from 'oflow/src/flowCalculator.js';
import { mediaEvent } from './convert.ts';
import { luma } from './interpolate.ts';

type XY = { x: number; y: number };
type Point = XY & { time: number; cut?: boolean; manual?: boolean; lost?: boolean };
type Picture = { data: Uint8ClampedArray; gray: Uint8ClampedArray };
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Use oflow's Lucas–Kanade zones to predict where the selected patch moved.
 * Refine the prediction against the last seen patch and the user's reference.
 * Search the full frame after a scene change or a lost match. */
export function patchTracker(width: number, height: number) {
  const radius = Math.max(3, Math.round(Math.min(width, height) * .055));
  const step = 5;
  const calculator = new FlowCalculator(step);
  const offset = (x: number, y: number) => 4 * (clamp(y, height - 1) * width + clamp(x, width - 1));
  let previous: Picture | undefined;
  let original: Picture | undefined;
  let anchor: XY = { x: 0, y: 0 };
  let center = anchor;
  let lost = false;

  function prediction(a: Picture, b: Picture) {
    const { zones } = calculator.calculate(a.gray, b.gray, width, height);
    let x = 0, y = 0, weight = 0;
    for (const zone of zones) {
      const distance = Math.hypot(zone.x - center.x, zone.y - center.y);
      if (distance > radius * 2) continue;
      const local = 1 / (1 + distance);
      x += zone.u * local;
      y += zone.v * local;
      weight += local;
    }
    return weight ? { x: Math.round(center.x + x * 2 / step / weight), y: Math.round(center.y + y * 2 / step / weight) } : center;
  }

  function match(next: Picture, global: boolean) {
    const predicted = global ? center : prediction(previous!, next);
    const initial = original!.data;
    const before = previous!.data;
    const offsets: { dx: number; dy: number; a: number; b: number }[] = [];
    const stride = Math.max(1, Math.floor(radius / 3));
    for (let dy = -radius; dy <= radius; dy += stride) for (let dx = -radius; dx <= radius; dx += stride) {
      offsets.push({ dx, dy, a: offset(anchor.x + dx, anchor.y + dy), b: offset(center.x + dx, center.y + dy) });
    }
    let best = Infinity;
    let point = predicted;
    const score = (x: number, y: number) => {
      let total = 0;
      for (const sample of offsets) {
        const target = offset(x + sample.dx, y + sample.dy);
        for (let k = 0; k < 3; k++) {
          const value = next.data[target + k]!;
          const reference = Math.abs(value - initial[sample.a + k]!);
          total += global ? reference : reference * .25 + Math.abs(value - before[sample.b + k]!) * .75;
        }
        if (total > best * offsets.length * 3) return;
      }
      const distance = Math.hypot(x - predicted.x, y - predicted.y);
      const value = total / (offsets.length * 3) + distance * (global ? .01 : .15);
      if (value < best) { best = value; point = { x, y }; }
    };
    const scan = (x: number, y: number, endX: number, endY: number, by: number) => {
      for (let row = Math.max(0, y); row <= Math.min(endY, height - 1); row += by)
        for (let col = Math.max(0, x); col <= Math.min(endX, width - 1); col += by) score(col, row);
    };
    if (global) scan(0, 0, width - 1, height - 1, 3);
    else scan(predicted.x - 14, predicted.y - 14, predicted.x + 14, predicted.y + 14, 2);
    scan(point.x - 3, point.y - 3, point.x + 3, point.y + 3, 1);
    return { point, best };
  }

  return (data: Uint8ClampedArray, time: number, manual?: XY): Point => {
    const next = { data, gray: luma(data) };
    let change = 0;
    if (previous) for (let i = 0; i < data.length; i += 4) change += Math.abs(next.gray[i]! - previous.gray[i]!);
    const cut = change / (width * height) > 36;
    if (manual) {
      anchor = { x: Math.round(manual.x / 100 * (width - 1)), y: Math.round(manual.y / 100 * (height - 1)) };
      center = anchor;
      original = next;
      previous = next;
      lost = false;
      return { time, x: manual.x, y: manual.y, manual: true, ...(cut && { cut: true }) };
    }
    if (!previous || !original) throw Error('Select the subject in the first frame.');
    const global = cut || lost;
    let matchResult = match(next, global);
    if (!global && matchResult.best > 32) matchResult = match(next, true);
    lost = matchResult.best > 36;
    if (!lost) center = matchResult.point;
    previous = next;
    return { time, x: round(100 * center.x / (width - 1)), y: round(100 * center.y / (height - 1)),
      ...(cut && { cut: true }), ...(lost && { lost: true }) };
  };
}

/** Decode one small frame at a time, retaining only the reference and previous
 * frame. No cloud, model, camera permission or full-resolution frame cache. */
export async function followSubject(file: Blob, marks: Point[], signal: AbortSignal, progress: (n: number) => void) {
  if (!marks.some(p => p.time === 0)) throw Error('Choose a subject at the start of the clip.');
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const ready = mediaEvent(video, 'loadeddata', signal);
    video.src = url;
    await ready;
    const { duration, videoWidth, videoHeight } = video;
    if (!Number.isFinite(duration) || duration <= 0 || !videoWidth || !videoHeight)
      throw Error('Choose a video with a known duration.');
    const scale = Math.min(1, 224 / Math.max(videoWidth, videoHeight));
    const width = Math.max(2, Math.round(videoWidth * scale));
    const height = Math.max(2, Math.round(videoHeight * scale));
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const track = patchTracker(width, height);
    const manual = new Map(marks.map(point => [point.time, point]));
    const frames = Math.min(18000, Math.ceil(duration * 12));
    const times = new Set(manual.keys());
    for (let i = 0; i < frames; i++) times.add(round(i * duration / frames));
    if (times.size > 20000) throw Error('Trim the clip or use fewer corrections.');
    const points: Point[] = [];
    for (const time of [...times].sort((a, b) => a - b)) {
      signal.throwIfAborted();
      if (time) {
        const loaded = mediaEvent(video, 'seeked', signal);
        video.currentTime = Math.min(time, Math.max(0, duration - .001));
        await loaded;
      }
      ctx.drawImage(video, 0, 0, width, height);
      points.push(track(ctx.getImageData(0, 0, width, height).data, time, manual.get(time)));
      progress(points.length / times.size);
    }
    return points;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
