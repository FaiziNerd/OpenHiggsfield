import { describe, expect, it } from 'vitest';
import { fitRuntime, MAX_SHOT_SEC, MIN_SHOT_SEC, parseRuntimeInput } from './runtime.ts';

describe('parseRuntimeInput', () => {
  it('accepts positive whole seconds and rejects empty, zero, negative, and fractional input', () => {
    expect(parseRuntimeInput('15')).toEqual({ valid: true, value: 15 });
    expect(parseRuntimeInput(' 30 ')).toEqual({ valid: true, value: 30 });
    expect(parseRuntimeInput('')).toEqual({ valid: false, reason: 'empty' });
    expect(parseRuntimeInput('   ')).toEqual({ valid: false, reason: 'empty' });
    expect(parseRuntimeInput('0')).toEqual({ valid: false, reason: 'non-positive' });
    expect(parseRuntimeInput('-10')).toEqual({ valid: false, reason: 'non-positive' });
    expect(parseRuntimeInput('15.5')).toEqual({ valid: false, reason: 'non-integer' });
    expect(parseRuntimeInput('abc')).toEqual({ valid: false, reason: 'non-positive' });
  });
});

describe('fitRuntime', () => {
  it('scales shot lengths proportionally to hit presets (15s, 30s, 60s) exactly', () => {
    const res15 = fitRuntime([2, 4, 3, 3], 15);
    expect(res15.status).toBe('ok');
    expect(res15.reachable).toBe(true);
    expect(res15.effectiveTarget).toBe(15);
    expect(res15.lengths).toEqual([2, 5, 4, 4]);
    expect(res15.lengths.reduce((a, b) => a + b, 0)).toBe(15);

    const res30 = fitRuntime([2, 4, 3, 3], 30);
    expect(res30.status).toBe('ok');
    expect(res30.lengths).toEqual([5, 10, 8, 7]);
    expect(res30.lengths.reduce((a, b) => a + b, 0)).toBe(30);

    const res60 = fitRuntime([2, 4, 3, 3, 4, 4], 60);
    expect(res60.status).toBe('ok');
    expect(res60.lengths).toEqual([6, 12, 9, 9, 12, 12]);
    expect(res60.lengths.reduce((a, b) => a + b, 0)).toBe(60);
  });

  it('redistributes excess when clamping to the 12s max or 1s min', () => {
    // [1, 1, 10] scaled to 18s: raw [1.5, 1.5, 15] -> shot 3 clamps to 12, remaining 6s splits [3, 3]
    const up = fitRuntime([1, 1, 10], 18);
    expect(up.status).toBe('ok');
    expect(up.lengths).toEqual([3, 3, 12]);
    expect(up.clampedCount).toBe(1);
    expect(up.shots[2]!.clamped).toBe('max');

    // [1, 1, 10] scaled to 6s: raw [0.5, 0.5, 5] -> shots 1 & 2 clamp to 1, remaining 4s goes to shot 3
    const down = fitRuntime([1, 1, 10], 6);
    expect(down.status).toBe('ok');
    expect(down.lengths).toEqual([1, 1, 4]);
    expect(down.clampedCount).toBe(2);
    expect(down.shots[0]!.clamped).toBe('min');
    expect(down.shots[1]!.clamped).toBe('min');

    // Simultaneous min and max candidate edge case: [1, 1, 1, 100] -> 14s
    const both = fitRuntime([1, 1, 1, 100], 14);
    expect(both.status).toBe('ok');
    expect(both.lengths).toEqual([1, 1, 1, 11]);
    expect(both.lengths.reduce((a, b) => a + b, 0)).toBe(14);
  });

  it('handles impossible targets cleanly with closest achievable fit and frame delta hint', () => {
    // 4 shots max out at 48s; 60s needs 1 more frame
    const tooLong = fitRuntime([3, 3, 3, 3], 60);
    expect(tooLong.status).toBe('too-long');
    expect(tooLong.reachable).toBe(false);
    expect(tooLong.effectiveTarget).toBe(48);
    expect(tooLong.lengths).toEqual([12, 12, 12, 12]);
    expect(tooLong.shotDeltaNeeded).toBe(1);
    expect(tooLong.changed).toBe(true);

    // 4 shots need at least 4s; 2s needs 2 fewer frames
    const tooShort = fitRuntime([3, 3, 3, 3], 2);
    expect(tooShort.status).toBe('too-short');
    expect(tooShort.reachable).toBe(false);
    expect(tooShort.effectiveTarget).toBe(4);
    expect(tooShort.lengths).toEqual([1, 1, 1, 1]);
    expect(tooShort.shotDeltaNeeded).toBe(-2);
    expect(tooShort.changed).toBe(true);
  });

  it('handles a single shot across reachable, too-long, and unchanged targets', () => {
    const ok = fitRuntime([4], 9);
    expect(ok.status).toBe('ok');
    expect(ok.lengths).toEqual([9]);
    expect(ok.changed).toBe(true);

    const same = fitRuntime([4], 4);
    expect(same.status).toBe('ok');
    expect(same.lengths).toEqual([4]);
    expect(same.changed).toBe(false);

    const over = fitRuntime([4], 15);
    expect(over.status).toBe('too-long');
    expect(over.effectiveTarget).toBe(12);
    expect(over.lengths).toEqual([12]);
    expect(over.shotDeltaNeeded).toBe(1);
  });

  it('rejects zero, negative, non-finite, fractional targets, and empty shot lists', () => {
    expect(fitRuntime([], 30).status).toBe('empty');
    for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, 15.5]) {
      const res = fitRuntime([3, 3, 3], bad);
      expect(res.status).toBe('invalid');
      expect(res.reachable).toBe(false);
      expect(res.changed).toBe(false);
      expect(res.lengths).toEqual([3, 3, 3]);
    }
  });

  it('handles very many shots and preserves exact sum and bounds across every reachable target', () => {
    const many = Array.from({ length: 60 }, (_, i) => (i % 12) + 1);
    for (const target of [60, 100, 250, 500, 720]) {
      const res = fitRuntime(many, target);
      expect(res.status).toBe('ok');
      expect(res.lengths).toHaveLength(60);
      expect(res.lengths.reduce((a, b) => a + b, 0)).toBe(target);
      for (const len of res.lengths) {
        expect(Number.isInteger(len)).toBe(true);
        expect(len).toBeGreaterThanOrEqual(MIN_SHOT_SEC);
        expect(len).toBeLessThanOrEqual(MAX_SHOT_SEC);
      }
    }
  });

  it('falls back gracefully when existing shot durations are zero or invalid', () => {
    const res = fitRuntime([0, -2, Number.NaN, 0], 15);
    expect(res.status).toBe('ok');
    expect(res.lengths.reduce((a, b) => a + b, 0)).toBe(15);
    expect(res.lengths).toEqual([4, 4, 4, 3]);
  });
});
