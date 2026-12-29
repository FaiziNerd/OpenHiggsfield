import { newId } from './store.ts';

export const momentKinds = ['light', 'colour', 'focus', 'camera', 'angle'] as const;
export type MomentKind = typeof momentKinds[number];
/** Absolute timeline seconds, independent of cuts, trims and transitions. */
export interface Moment {
  id: string;
  kind: MomentKind;
  start: number;
  length: number;
  strength: number;
  x: number;
  y: number;
  fade: number;
}
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Clamp a dragged handle to the picture track, preserving the other handle. */
export function trimMoment(m: Moment, side: 'start' | 'end' | 'move', at: number, duration: number): Moment {
  const min = Math.min(0.05, duration);
  const length = Math.min(duration, m.length);
  if (side === 'move') return { ...m, start: round(clamp(at, 0, duration - length)), length: round(length) };
  const end = clamp(m.start + m.length, min, duration);
  const start = clamp(m.start, 0, end - min);
  if (side === 'start') {
    const value = round(clamp(at, 0, end - min));
    return { ...m, start: value, length: round(end - value) };
  }
  return { ...m, start: round(start), length: round(clamp(at, start + min, duration) - start) };
}
export function newMoment(kind: MomentKind, time: number, duration: number): Moment {
  const start = clamp(time, 0, Math.max(0, duration - 0.25));
  return { id: newId('moment'), kind, start: round(start), length: round(Math.min(3, duration - start)),
    strength: kind === 'colour' ? -100 : 50, x: 50, y: 50, fade: 0 };
}

export function momentAt(m: Moment, time: number) {
  if (time < m.start || time >= m.start + m.length || m.length <= 0) return;
  const progress = (time - m.start) / m.length;
  const weight = m.fade ? Math.min(1, Math.min(progress, 1 - progress) * 100 / m.fade) : 1;
  const strength = m.strength / 100;
  const eased = progress * progress * (3 - 2 * progress);
  const power = m.kind === 'camera' ? (strength < 0 ? 1 - eased : eased) * Math.abs(strength) : strength;
  return { kind: m.kind, power: weight * power, x: m.x / 100, y: m.y / 100 };
}
