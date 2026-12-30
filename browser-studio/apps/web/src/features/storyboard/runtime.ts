export const MIN_SHOT_SEC = 1;
export const MAX_SHOT_SEC = 12;
export const RUNTIME_PRESETS = [15, 30, 60] as const;

export type RuntimeFitStatus = 'ok' | 'too-short' | 'too-long' | 'invalid' | 'empty';

export interface RuntimeFitShot {
  index: number;
  previous: number;
  next: number;
  delta: number;
  clamped: 'min' | 'max' | null;
}

export interface RuntimeFitResult {
  status: RuntimeFitStatus;
  reachable: boolean;
  currentTotal: number;
  requestedTarget: number;
  effectiveTarget: number;
  minTotal: number;
  maxTotal: number;
  lengths: number[];
  shots: RuntimeFitShot[];
  changed: boolean;
  clampedCount: number;
  /** Positive: frames to add to reach requestedTarget. Negative: frames to remove. */
  shotDeltaNeeded: number;
}

export type ParsedRuntimeInput =
  | { valid: true; value: number }
  | { valid: false; reason: 'empty' | 'non-positive' | 'non-integer' };

export function parseRuntimeInput(raw: string): ParsedRuntimeInput {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, reason: 'empty' };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return { valid: false, reason: 'non-positive' };
  if (!Number.isInteger(value)) return { valid: false, reason: 'non-integer' };
  return { valid: true, value };
}

function makeShots(
  durations: readonly number[],
  lengths: readonly number[],
  clamped: readonly ('min' | 'max' | null)[],
): RuntimeFitShot[] {
  return durations.map((previous, index) => {
    const next = lengths[index]!;
    return {
      index,
      previous,
      next,
      delta: next - previous,
      clamped: clamped[index] ?? null,
    };
  });
}

/**
 * Scale shot durations proportionally to fit a target total runtime in whole
 * seconds, keeping every shot within [min, max] and redistributing excess when
 * shots hit a bound.
 */
export function fitRuntime(
  durations: readonly number[],
  targetSec: number,
  bounds?: { min?: number; max?: number },
): RuntimeFitResult {
  const min = bounds?.min ?? MIN_SHOT_SEC;
  const max = bounds?.max ?? MAX_SHOT_SEC;
  const currentTotal = durations.reduce(
    (sum, sec) => sum + (Number.isFinite(sec) && sec > 0 ? sec : 0),
    0,
  );
  const count = durations.length;
  const minTotal = count * min;
  const maxTotal = count * max;

  if (count === 0) {
    return {
      status: 'empty',
      reachable: false,
      currentTotal: 0,
      requestedTarget: targetSec,
      effectiveTarget: 0,
      minTotal: 0,
      maxTotal: 0,
      lengths: [],
      shots: [],
      changed: false,
      clampedCount: 0,
      shotDeltaNeeded: 0,
    };
  }

  if (!Number.isFinite(targetSec) || !Number.isInteger(targetSec) || targetSec <= 0 || min <= 0 || max < min) {
    const lengths = [...durations];
    const clamped = durations.map(() => null);
    return {
      status: 'invalid',
      reachable: false,
      currentTotal,
      requestedTarget: targetSec,
      effectiveTarget: currentTotal,
      minTotal,
      maxTotal,
      lengths,
      shots: makeShots(durations, lengths, clamped),
      changed: false,
      clampedCount: 0,
      shotDeltaNeeded: 0,
    };
  }

  if (targetSec < minTotal) {
    const lengths = durations.map(() => min);
    const clamped = durations.map(() => 'min' as const);
    const maxShotsForTarget = Math.floor(targetSec / min);
    return {
      status: 'too-short',
      reachable: false,
      currentTotal,
      requestedTarget: targetSec,
      effectiveTarget: minTotal,
      minTotal,
      maxTotal,
      lengths,
      shots: makeShots(durations, lengths, clamped),
      changed: lengths.some((len, i) => len !== durations[i]),
      clampedCount: count,
      shotDeltaNeeded: maxShotsForTarget >= 1 ? maxShotsForTarget - count : 0,
    };
  }

  if (targetSec > maxTotal) {
    const lengths = durations.map(() => max);
    const clamped = durations.map(() => 'max' as const);
    return {
      status: 'too-long',
      reachable: false,
      currentTotal,
      requestedTarget: targetSec,
      effectiveTarget: maxTotal,
      minTotal,
      maxTotal,
      lengths,
      shots: makeShots(durations, lengths, clamped),
      changed: lengths.some((len, i) => len !== durations[i]),
      clampedCount: count,
      shotDeltaNeeded: Math.ceil(targetSec / max) - count,
    };
  }

  // Water-filling proportional allocation within [min, max].
  const weights = durations.map(sec => (Number.isFinite(sec) && sec > 0 ? sec : 1));
  const fixed = new Array<number | null>(count).fill(null);
  const clamped = new Array<'min' | 'max' | null>(count).fill(null);
  let remainingTarget = targetSec;
  let free = durations.map((_, i) => i);

  while (free.length > 0) {
    const weightSum = free.reduce((sum, i) => sum + weights[i]!, 0);
    const raw = free.map(i => (weights[i]! / weightSum) * remainingTarget);
    const lowIndices: number[] = [];
    const highIndices: number[] = [];
    let clampedSum = 0;

    for (let k = 0; k < free.length; k++) {
      const val = raw[k]!;
      if (val <= min + 1e-9) {
        lowIndices.push(k);
        clampedSum += min;
      } else if (val >= max - 1e-9) {
        highIndices.push(k);
        clampedSum += max;
      } else {
        clampedSum += val;
      }
    }

    if (lowIndices.length === 0 && highIndices.length === 0) {
      // Every remaining shot lies strictly inside (min, max).
      // Allocate exact whole seconds using the largest-remainder (Hamilton) method.
      const floors = raw.map(v => Math.max(min, Math.min(max, Math.floor(v + 1e-9))));
      const diff = remainingTarget - floors.reduce((sum, v) => sum + v, 0);
      if (diff > 0) {
        const order = free
          .map((idx, k) => ({ idx, k, rem: raw[k]! - floors[k]!, weight: weights[idx]! }))
          .filter(item => floors[item.k]! < max)
          .sort((a, b) => (b.rem - a.rem) || (b.weight - a.weight) || (a.idx - b.idx));
        for (let r = 0; r < diff && r < order.length; r++) {
          floors[order[r]!.k]! += 1;
        }
      } else if (diff < 0) {
        const order = free
          .map((idx, k) => ({ idx, k, rem: raw[k]! - floors[k]!, weight: weights[idx]! }))
          .filter(item => floors[item.k]! > min)
          .sort((a, b) => (a.rem - b.rem) || (a.weight - b.weight) || (b.idx - a.idx));
        for (let r = 0; r < -diff && r < order.length; r++) {
          floors[order[r]!.k]! -= 1;
        }
      }
      for (let k = 0; k < free.length; k++) {
        fixed[free[k]!] = floors[k]!;
      }
      break;
    }

    // Clamp only the side guaranteed to remain active at the exact optimum.
    const lockLow = clampedSum >= remainingTarget - 1e-9;
    const lockHigh = clampedSum <= remainingTarget + 1e-9;
    const locked = new Set<number>();

    if (lockLow) {
      for (const k of lowIndices) {
        const idx = free[k]!;
        fixed[idx] = min;
        clamped[idx] = 'min';
        remainingTarget -= min;
        locked.add(k);
      }
    }
    if (lockHigh) {
      for (const k of highIndices) {
        const idx = free[k]!;
        fixed[idx] = max;
        clamped[idx] = 'max';
        remainingTarget -= max;
        locked.add(k);
      }
    }

    free = free.filter((_, k) => !locked.has(k));
  }

  const lengths = fixed.map(v => v ?? min);
  const shots = makeShots(durations, lengths, clamped);
  return {
    status: 'ok',
    reachable: true,
    currentTotal,
    requestedTarget: targetSec,
    effectiveTarget: targetSec,
    minTotal,
    maxTotal,
    lengths,
    shots,
    changed: lengths.some((len, i) => len !== durations[i]),
    clampedCount: clamped.filter(Boolean).length,
    shotDeltaNeeded: 0,
  };
}
