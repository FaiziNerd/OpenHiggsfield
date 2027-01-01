import { describe, expect, it } from 'vitest';
import { cameraMove, join, planSteady, pyramid, undo, zoomFor, STRENGTHS, type Move } from '../src/steady.ts';

const W = 320, H = 180, ratio = H / W;
// A smooth, non-repeating scene that can be sampled anywhere.
const scene = (x: number, y: number) => 120 + 30 * Math.sin(x * 31 + Math.sin(y * 13) * 2) + 30 * Math.sin(y * 37 + x * 9) + 25 * Math.sin(x * 83 - y * 47);
/** What the camera sees after `move`, with optional extras painted on top. */
function shot(move: Move, { light = 0, blob }: { light?: number; blob?: number } = {}) {
  const back = undo(move), data = new Uint8ClampedArray(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + .5 - W / 2) / W, y = (j + .5 - H / 2) / W;
    let value = scene((1 + back.a) * x - back.b * y + back.x, back.b * x + (1 + back.a) * y + back.y) + light;
    if (blob !== undefined && Math.abs(i - blob) < 40 && j > 50) value = ((i - blob) * 7 + j * 5) & 127;
    data.fill(value, (j * W + i) * 4, (j * W + i) * 4 + 4);
  }
  return pyramid(data, W, H);
}
const none: Move = { x: 0, y: 0, a: 0, b: 0 };
const off = (a: Move, b: Move) => Math.hypot(a.x - b.x, a.y - b.y) * W + Math.hypot(a.a - b.a, a.b - b.b) * W / 2;

describe('reading camera movement', () => {
  it('measures a shift, turn and zoom to a fraction of a pixel', () => {
    for (const move of [{ x: 4.3 / W, y: -2.6 / W, a: 0, b: 0 }, { x: -.01, y: .02, a: .012, b: .02 }, { x: .07, y: .03, a: 0, b: -.01 }]) {
      const found = cameraMove(shot(none), shot(move));
      expect(off(found.move, move)).toBeLessThan(.3);
      expect(found.match).toBeGreaterThan(.95);
    }
  });
  it('follows the background when a subject crosses and the exposure changes', () => {
    const move = { x: .008, y: .005, a: 0, b: .004 };
    const found = cameraMove(shot(none, { blob: 120 }), shot(move, { blob: 134, light: 14 }));
    expect(off(found.move, move)).toBeLessThan(.5);
  });
  it('treats black frames as still and a new scene as a cut', () => {
    const black = pyramid(new Uint8ClampedArray(W * H * 4), W, H);
    expect(cameraMove(black, black)).toEqual({ move: none, match: 1 });
    const other = new Uint8ClampedArray(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) other.fill(128 + 90 * Math.sin(i / 23) * Math.cos(j / 9), (j * W + i) * 4, (j * W + i) * 4 + 4);
    expect(cameraMove(shot(none), pyramid(other, W, H)).match).toBeLessThan(.5);
  });
});

describe('planning a steady path', () => {
  const times = Array.from({ length: 90 }, (_, i) => i / 30);
  // Repeatable handheld wobble.
  const wobble = (i: number, size: number): Move => ({ x: size * Math.sin(i * 2.1), y: size * Math.sin(i * 1.7 + 1), a: 0, b: size / 2 * Math.sin(i * 2.6) });
  const between = (path: Move[]) => path.map((at, i) => i ? join(at, undo(path[i - 1]!)) : undefined);

  it('undoes and joins movements', () => {
    const m = { x: .1, y: -.2, a: .05, b: .1 };
    expect(off(join(m, undo(m)), none)).toBeLessThan(1e-9);
  });
  it('removes wobble, keeps a pan and never shows a border', () => {
    const pan = times.map((_, i): Move => ({ ...wobble(i, .006), x: .004 * i + .006 * Math.sin(i * 2.1) }));
    for (const strength of ['light', 'standard', 'strong'] as const) {
      const plan = planSteady(between(pan), times, ratio, strength);
      expect(plan.after).toBeLessThan(plan.before * .25);
      expect(plan.zoom).toBeLessThanOrEqual(STRENGTHS[strength].zoom + 1e-3);
      for (const fix of plan.fixes) {
        expect(zoomFor(fix, ratio)).toBeLessThanOrEqual(plan.zoom);
        // The pan itself must not be read as shake, even at either end.
        expect(Math.abs(fix.x)).toBeLessThan(.02);
      }
    }
  });
  it('leaves a clean pan alone', () => {
    const plan = planSteady(between(times.map((_, i) => ({ ...none, x: .005 * i }))), times, ratio, 'strong');
    expect(plan.before).toBeLessThan(1e-9);
    expect(plan.zoom).toBeCloseTo(1, 6);
  });
  it('does not carry one shot into the next', () => {
    const path = times.map((_, i) => i < 45 ? none : wobble(i, .01));
    const moves = between(path);
    moves[45] = undefined;
    const plan = planSteady(moves, times, ratio, 'strong');
    for (const fix of plan.fixes.slice(0, 45)) expect(off(fix, none)).toBe(0);
    expect(off(plan.fixes[46]!, none)).toBeGreaterThan(0);
  });
  it('eases off a jolt that is larger than the allowed zoom', () => {
    const path = times.map((_, i) => i > 40 && i < 50 ? { ...none, x: .4 } : none);
    const plan = planSteady(between(path), times, ratio, 'light');
    expect(plan.zoom).toBeLessThanOrEqual(STRENGTHS.light.zoom + 1e-3);
  });
});
