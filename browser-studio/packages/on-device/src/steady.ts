// Steady a handheld clip on this device. Each pair of neighbouring frames is
// aligned on brightness alone, the camera's path is smoothed, and every frame
// is redrawn on the smooth path. One fixed zoom hides the moving borders.
import { processClip, showFrame, withClip } from './frames.ts';
import type { Progress } from './stage.ts';

/** Where a centred point lands: z → (1 + a + bi)·z + (x + yi). Distances are
 * fractions of the frame's width, so one result fits every resolution. */
export interface Move { x: number; y: number; a: number; b: number }
export type Strength = 'light' | 'standard' | 'strong';
/** `hold` is how long the smoothing looks either way, in seconds. */
export const STRENGTHS: Record<Strength, { hold: number; zoom: number }> = {
  light: { hold: .25, zoom: 1.1 },
  standard: { hold: .5, zoom: 1.2 },
  strong: { hold: 1, zoom: 1.35 },
};
export interface SteadyPlan {
  /** One correction per frame. */
  fixes: Move[];
  zoom: number;
  /** Frame-to-frame jolts, as a fraction of the frame's width. */
  before: number;
  after: number;
}

const still: Move = { x: 0, y: 0, a: 0, b: 0 };
/** Apply `first`, then `then`. */
export function join(then: Move, first: Move): Move {
  const a = 1 + then.a, b = then.b;
  return {
    x: a * first.x - b * first.y + then.x, y: b * first.x + a * first.y + then.y,
    a: a * (1 + first.a) - b * first.b - 1, b: a * first.b + b * (1 + first.a),
  };
}
export function undo(m: Move): Move {
  const size = (1 + m.a) ** 2 + m.b ** 2;
  const a = (1 + m.a) / size, b = -m.b / size;
  return { x: -(a * m.x - b * m.y), y: -(b * m.x + a * m.y), a: a - 1, b };
}
const part = (m: Move, n: number): Move => ({ x: m.x * n, y: m.y * n, a: m.a * n, b: m.b * n });

// ---- How did the camera move between two frames? ----

interface Level { w: number; h: number; cx: number; cy: number; gray: Float32Array }
/** Each level halves the last. The centre is carried over exactly, because an
 * odd row or column dropped here would otherwise read as movement. */
export function pyramid(rgba: Uint8ClampedArray, w: number, h: number): Level[] {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = .299 * rgba[i * 4]! + .587 * rgba[i * 4 + 1]! + .114 * rgba[i * 4 + 2]!;
  const levels: Level[] = [{ w, h, cx: (w - 1) / 2, cy: (h - 1) / 2, gray }];
  while (Math.min(levels[0]!.w, levels[0]!.h) >= 32) {
    const big = levels[0]!;
    const sw = big.w >> 1, sh = big.h >> 1, small = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = y * 2 * big.w + x * 2;
      small[y * sw + x] = (big.gray[i]! + big.gray[i + 1]! + big.gray[i + big.w]! + big.gray[i + big.w + 1]!) / 4;
    }
    levels.unshift({ w: sw, h: sh, cx: (big.cx - .5) / 2, cy: (big.cy - .5) / 2, gray: small });
  }
  return levels;
}

/** The best whole-pixel shift at the smallest size, for jolts too large to follow. */
function roughShift(a: Level, b: Level): [number, number] {
  const reach = Math.max(2, Math.round(a.w * .15));
  let best = Infinity, at: [number, number] = [0, 0];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    if (Math.abs(dy) > a.h * .3) continue;
    let sum = 0, square = 0, n = 0;
    for (let y = Math.max(0, -dy); y < Math.min(a.h, a.h - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(a.w, a.w - dx); x++) {
      const d = b.gray[(y + dy) * b.w + x + dx]! - a.gray[y * a.w + x]!;
      sum += d; square += d * d; n++;
    }
    // Ignore an overall change in brightness. Prefer the smaller of two equal shifts.
    const score = square / n - (sum / n) ** 2 + .02 * Math.hypot(dx, dy);
    if (score < best) { best = score; at = [dx, dy]; }
  }
  return at;
}

/** Solve a small symmetric system. Undefined when the picture has too little detail. */
function solve(m: number[][], v: number[]) {
  const n = v.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[p]![i]!)) p = r;
    if (Math.abs(m[p]![i]!) < 1e-6) return;
    [m[i], m[p]] = [m[p]!, m[i]!]; [v[i], v[p]] = [v[p]!, v[i]!];
    for (let r = i + 1; r < n; r++) {
      const f = m[r]![i]! / m[i]![i]!;
      for (let c = i; c < n; c++) m[r]![c]! -= f * m[i]![c]!;
      v[r]! -= f * v[i]!;
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let c = i + 1; c < n; c++) v[i]! -= m[i]![c]! * v[c]!;
    v[i]! /= m[i]![i]!;
  }
  return v;
}

/** Gauss–Newton image alignment, after Baker and Matthews' inverse
 * compositional method. Pixels that disagree with the rest, such as a person
 * walking past, lose their say. `match` is the correlation once aligned. */
export function cameraMove(before: Level[], after: Level[]): { move: Move; match: number } {
  const [dx, dy] = roughShift(before[0]!, after[0]!);
  // Distances are in this level's pixels until the end.
  let move: Move = { x: dx, y: dy, a: 0, b: 0 }, match = 0;
  for (let k = 0; k < before.length; k++) {
    const p = before[k]!, q = after[k]!, { w, h, cx, cy } = p;
    if (k) move = { ...move, x: move.x * 2, y: move.y * 2 };
    const step = w > 200 ? 2 : 1;
    let spread = Infinity, bias = 0;
    for (let turn = 0; turn < 12; turn++) {
      const m = Array.from({ length: 5 }, () => Array<number>(5).fill(0)), v = Array<number>(5).fill(0);
      const counts = new Uint32Array(256);
      let n = 0, sp = 0, sq = 0, spp = 0, sqq = 0, spq = 0;
      for (let y = 1; y < h - 1; y += step) for (let x = 1; x < w - 1; x += step) {
        const u = x - cx, s = y - cy;
        const X = (1 + move.a) * u - move.b * s + move.x + cx, Y = move.b * u + (1 + move.a) * s + move.y + cy;
        const ix = Math.floor(X), iy = Math.floor(Y);
        if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) continue;
        const fx = X - ix, fy = Y - iy, j = iy * w + ix, i = y * w + x;
        const there = (q.gray[j]! * (1 - fx) + q.gray[j + 1]! * fx) * (1 - fy) + (q.gray[j + w]! * (1 - fx) + q.gray[j + w + 1]! * fx) * fy;
        const here = p.gray[i]!, r = there - here;
        n++; sp += here; sq += there; spp += here * here; sqq += there * there; spq += here * there;
        counts[Math.min(255, Math.floor(Math.abs(r - bias) * 2))]!++;
        const far = ((r - bias) / (4.7 * spread)) ** 2;
        if (far >= 1) continue;
        const weight = (1 - far) ** 2;
        const gx = (p.gray[i + 1]! - p.gray[i - 1]!) / 2, gy = (p.gray[i + w]! - p.gray[i - w]!) / 2;
        // Turning terms are scaled by the width to keep the system balanced.
        const row = [gx, gy, (gx * u + gy * s) / w, (gy * u - gx * s) / w, 1];
        for (let c = 0; c < 5; c++) { const f = weight * row[c]!; v[c]! += f * r; for (let d = 0; d < 5; d++) m[c]![d]! += f * row[d]!; }
      }
      if (n < w * h / (step * step) * .3) return { move: still, match: 0 };
      spread = widthOf(counts, n);
      const pa = spp / n - (sp / n) ** 2, qa = sqq / n - (sq / n) ** 2;
      // A flat frame (black, or a wall of one colour) says nothing about the camera.
      if (pa < 4 && qa < 4) return { move: still, match: 1 };
      match = (spq / n - sp * sq / n / n) / Math.sqrt(Math.max(pa, 1e-6) * Math.max(qa, 1e-6));
      for (let c = 0; c < 4; c++) m[c]![c]! += 1e-3 * n;
      const d = solve(m, v);
      if (!d || d.some(value => !Number.isFinite(value))) break;
      bias = d[4]!;
      move = join(move, undo({ x: d[0]!, y: d[1]!, a: d[2]! / w, b: d[3]! / w }));
      if (Math.abs(move.a) > .3 || Math.abs(move.b) > .3) return { move: still, match: 0 };
      if (Math.hypot(d[0]!, d[1]!) < .01 && Math.hypot(d[2]!, d[3]!) < .01) break;
    }
  }
  const w = before.at(-1)!.w;
  return { move: { ...move, x: move.x / w, y: move.y / w }, match };
}
/** A robust estimate of ordinary noise from half-level counts. */
function widthOf(counts: Uint32Array, n: number) {
  let i = 0, seen = counts[0]!;
  while (i < 255 && seen < n / 2) seen += counts[++i]!;
  return Math.max(1, 1.4826 * (i + .5) / 2);
}

// ---- What should the camera have done? ----

/** The zoom that keeps a corrected frame over the whole picture. */
export function zoomFor(fix: Move, ratio: number) {
  const back = undo(fix);
  // Output corner c shows source point back(c / zoom). Each side gives a limit.
  let shrink = 1;
  for (const sx of [-.5, .5]) for (const sy of [-.5, .5]) {
    const x = (1 + back.a) * sx - back.b * sy * ratio, y = back.b * sx + (1 + back.a) * sy * ratio;
    for (const [reach, shift, edge] of [[x, back.x, .5], [y, back.y, ratio / 2]] as const) {
      const room = reach > 0 ? edge - shift : edge + shift;
      shrink = Math.min(shrink, Math.max(0, room) / Math.max(Math.abs(reach), 1e-9));
    }
  }
  return shrink > 0 ? 1 / shrink : Infinity;
}

/** Average frame-to-frame change in movement, measured at the frame's edge. */
function jolts(moves: (Move | undefined)[]) {
  let sum = 0, n = 0;
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1], b = moves[i];
    if (!a || !b) continue;
    sum += (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + ((b.a - a.a) ** 2 + (b.b - a.b) ** 2) / 4; n++;
  }
  return n ? Math.sqrt(sum / n) : 0;
}

/** `moves[i]` leads from frame i − 1 to frame i. Leave it undefined at a cut,
 * so smoothing never drags one shot into the next. */
export function planSteady(moves: (Move | undefined)[], times: number[], ratio: number, strength: Strength): SteadyPlan {
  const { hold, zoom: most } = STRENGTHS[strength], count = moves.length;
  const fixes: Move[] = [];
  for (let i = 0; i < count; i++) {
    // Express neighbouring cameras in this frame's own coordinates, then fit a
    // weighted straight line through them. An average would lag behind a pan at
    // the ends of a shot.
    const near: { t: number; w: number; at: Move }[] = [{ t: 0, w: 1, at: still }];
    for (const way of [-1, 1]) {
      let at = still;
      for (let j = i + way; j >= 0 && j < count; j += way) {
        const link = way < 0 ? moves[j + 1] : moves[j];
        const t = times[j]! - times[i]!;
        if (!link || Math.abs(t) > hold * 2.5) break;
        // at maps a point in frame i to where frame j shows it.
        at = join(way < 0 ? undo(link) : link, at);
        near.push({ t, w: Math.exp(-.5 * (t / hold) ** 2), at });
      }
    }
    let s0 = 0, s1 = 0, s2 = 0;
    for (const { t, w } of near) { s0 += w; s1 += w * t; s2 += w * t * t; }
    const det = s0 * s2 - s1 * s1, line = near.length > 2 && det > 1e-12;
    const fix = { ...still };
    for (const { t, w, at } of near) {
      const share = line ? w * (s2 - s1 * t) / det : w / s0;
      for (const key of ['x', 'y', 'a', 'b'] as const) fix[key] += share * at[key];
    }
    fixes.push(fix);
  }
  // Ease off where a correction would need more zoom than allowed. Take the
  // lowest share nearby and average it, so easing off is never itself a jolt.
  const shares = fixes.map(fix => {
    if (zoomFor(fix, ratio) <= most) return 1;
    let low = 0, high = 1;
    for (let n = 0; n < 20; n++) { const mid = (low + high) / 2; if (zoomFor(part(fix, mid), ratio) <= most) low = mid; else high = mid; }
    return low;
  });
  const reach = Math.max(1, Math.round(hold * (count - 1) / Math.max(1e-6, times.at(-1)! - times[0]!)));
  const around = (list: number[], i: number) => {
    let from = i, until = i;
    while (from > 0 && i - from < reach && moves[from]) from--;
    while (until < count - 1 && until - i < reach && moves[until + 1]) until++;
    return list.slice(from, until + 1);
  };
  const lowest = shares.map((_, i) => Math.min(...around(shares, i)));
  const eased = fixes.map((fix, i) => { const list = around(lowest, i); return part(fix, list.reduce((n, v) => n + v, 0) / list.length); });
  const after = moves.map((move, i) => move && i ? join(eased[i]!, join(move, undo(eased[i - 1]!))) : undefined);
  return { fixes: eased, zoom: Math.max(1, ...eased.map(fix => zoomFor(fix, ratio))), before: jolts(moves), after: jolts(after) };
}

// ---- Read, plan and redraw a clip ----

/** Below this, a correction would only cost sharpness. About a third of a pixel in 1080p. */
const steadyAlready = .0002;

async function readMoves(file: Blob, signal: AbortSignal, report: Progress) {
  return withClip(file, signal, async (info, video, times) => {
    const scale = Math.min(1, 320 / Math.max(info.width, info.height));
    const width = Math.max(16, Math.round(info.width * scale)), height = Math.max(16, Math.round(info.height * scale));
    const ctx = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true })!;
    const moves: (Move | undefined)[] = [];
    let last: Level[] | undefined;
    for (let i = 0; i < times.length; i++) {
      await showFrame(video, times, i, info.seconds, signal);
      ctx.drawImage(video, 0, 0, width, height);
      const next = pyramid(ctx.getImageData(0, 0, width, height).data, width, height);
      const found = last && cameraMove(last, next);
      moves.push(found && found.match >= .5 ? found.move : undefined);
      last = next;
      report((i + 1) / times.length, 'Reading movement · frame ' + (i + 1) + ' of ' + times.length);
    }
    return { moves, times, ratio: info.height / info.width };
  });
}

export async function steadyClip(file: Blob, strength: Strength, signal: AbortSignal, report: Progress) {
  const { moves, times, ratio } = await readMoves(file, signal, (at, words) => report(at / 2, words));
  const plan = planSteady(moves, times, ratio, strength);
  if (plan.before < steadyAlready) throw Error('This clip is already steady. Your original is unchanged.');
  const blob = await processClip(file, signal, {
    // H.264 stores even dimensions.
    size: ({ width, height }) => ({ width: Math.max(2, width & ~1), height: Math.max(2, height & ~1) }),
    async draw(output, video, index, { width, height, frames }) {
      const { x, y, a, b } = plan.fixes[index]!, { zoom } = plan, { canvas } = output;
      output.imageSmoothingQuality = 'high';
      output.setTransform(zoom * (1 + a), zoom * b, -zoom * b, zoom * (1 + a), canvas.width / 2 + zoom * x * width, canvas.height / 2 + zoom * y * width);
      output.drawImage(video, -width / 2, -height / 2, width, height);
      output.resetTransform();
      report(.5 + (index + 1) / frames / 2, 'Drawing · frame ' + (index + 1) + ' of ' + frames);
    },
  });
  return { blob, zoom: plan.zoom, before: plan.before, after: plan.after };
}
