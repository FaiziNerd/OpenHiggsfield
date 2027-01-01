import { frameKeys } from './project.ts';
import { bars, pose, type Design, type Layer, type Pose } from './paint.ts';

export const LIMITS = { x: [-75, 75], y: [-75, 75], size: [10, 200], rotation: [-360, 360], opacity: [0, 100] } as const;
const within = (key: keyof Pose, n: number) => Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], n));
const tidy = (n: number) => Math.round(n * 10) / 10 || 0;

/** How a layer stands at a frame, and the same layer after a change there.
 * A layer with keyframes records the change at this frame. Any other layer
 * keeps it for the whole scene. */
export function layerAt(layer: Layer, frame: number, count: number, values?: Record<string, number>) {
  const keys = frameKeys(layer.keys ?? [], count);
  const frameOf = (time: number) => Math.round(time * (count - 1));
  const key = keys.find(k => frameOf(k.time) === frame);
  const current: Pose = key
    ? { x: key.x, y: key.y, size: key.size, opacity: key.opacity, rotation: key.rotation }
    : pose(layer, values);
  const record = (patch: Partial<Pose>, time = frame / (count - 1)): Partial<Layer> =>
    ({ keys: [...keys.filter(k => k !== key), { ...current, ...patch, time }].sort((a, b) => a.time - b.time) });
  return {
    keys, key, current, frameOf, record,
    /** Animated values arrive from the worker. Until then there is nothing safe to change. */
    waiting: keys.length > 0 && !key && !values,
    move: (patch: Partial<Pose>): Partial<Layer> => keys.length ? record(patch) : patch,
  };
}

export interface Box { x: number; y: number; w: number; h: number }
export type Measure = (text: string, size: number, weight: number) => number;
/** Where `paint` puts a finished layer before it is moved, sized or turned. */
export function layerBox(d: Design, layer: Layer, w: number, h: number, measure: Measure, logo?: { width: number; height: number }): Box {
  const unit = Math.min(w, h);
  const line = (text: string, size: number, most: number, weight = 650) => Math.min(most, measure(text, size, weight));
  const flat = d.text.replaceAll('\n', ' ');
  const middle = (width: number, y: number, height: number): Box => ({ x: (w - width) / 2, y: y - height / 2, w: width, h: height });
  if (layer.kind === 'eyebrow') return { x: w * .066, y: h * .085 + unit * (.0125 - .018), w: unit * .05 + line(d.label, unit * .03, w * .76, 550), h: unit * .036 };
  if (layer.kind === 'line') return { x: w * .066, y: h * .94, w: w * .868, h: Math.max(2, unit * .006) };
  if (layer.kind === 'text') return middle(line(layer.text ?? '', unit * .07, w * .9), h * .5, unit * .084);
  if (layer.kind === 'graphic') {
    if (d.mode === 'chart') {
      let rows = [{ value: 0 }];
      try { rows = bars(d.rows); } catch { /* The form explains what to fix. */ }
      const step = h * .58 / rows.length, size = Math.min(step * .45, unit * .044);
      const numbers = rows.map(row => line(row.value.toLocaleString(undefined, { maximumFractionDigits: 2 }), size, w * .14));
      return { x: w * .066, y: h * .33 + step * .22, w: w * .744 + Math.max(...numbers), h: h * .58 - step * .44 };
    }
    if (!logo) return middle(unit * .35, h * .46, unit * .35);
    const scale = Math.min(w * .64 / logo.width, h * .36 / logo.height);
    return middle(logo.width * scale, h * .46, logo.height * scale);
  }
  if (d.mode === 'chart') return { x: w * .066, y: h * .21 - unit * .047, w: line(flat, unit * .078, w * .85), h: unit * .094 };
  if (d.mode === 'logo') return middle(line(flat, unit * .08, w * .82), h * .75, unit * .096);
  const lines = d.text.split('\n'), size = Math.min(unit * .195, h * .61 / lines.length);
  const height = lines.length * size * 1.06;
  return { x: w * .068, y: h * .5 - height / 2, w: Math.max(...lines.map(text => line(text, size, w * .85, 800))), h: height };
}
/** The same box once it is moved, sized and turned: its centre and size, as percentages of the frame. */
export function placed(box: Box, at: Pose, w: number, h: number) {
  const scale = at.size / 100, turn = at.rotation * Math.PI / 180;
  const dx = (box.x + box.w / 2 - w / 2) * scale, dy = (box.y + box.h / 2 - h / 2) * scale;
  return {
    x: 50 + at.x + 100 * (dx * Math.cos(turn) - dy * Math.sin(turn)) / w,
    y: 50 + at.y + 100 * (dx * Math.sin(turn) + dy * Math.cos(turn)) / h,
    w: 100 * box.w * scale / w, h: 100 * box.h * scale / h,
  };
}

/** The margins the templates use. */
const MARGIN = { x: 6.6, y: 8.5 };
/** Pull a dragged layer onto the middle of the frame, a margin or its first
 * place when it is close. `centre` and `length` describe the layer now, in percent. */
export function snap(axis: 'x' | 'y', wanted: number, now: number, centre: number, length: number, straight: boolean, reach = 1.2) {
  const moved = centre + wanted - now, edge = MARGIN[axis];
  const near: { by: number; guide?: number }[] = [{ by: 50 - moved, guide: 50 }, { by: -wanted }];
  if (straight) near.push({ by: edge - (moved - length / 2), guide: edge }, { by: 100 - edge - (moved + length / 2), guide: 100 - edge });
  const best = near.reduce((a, b) => Math.abs(b.by) < Math.abs(a.by) ? b : a);
  return Math.abs(best.by) <= reach ? { value: within(axis, tidy(wanted + best.by)), guide: best.guide } : { value: within(axis, tidy(wanted)), guide: undefined };
}
export const resized = (size: number, from: number, to: number) => within('size', Math.round(size * to / Math.max(from, 1)));
/** Turning rests at each quarter turn. */
export function turned(rotation: number, by: number, free = false) {
  const wanted = Math.round(rotation + ((by + 540) % 360 - 180)), quarter = Math.round(wanted / 90) * 90;
  return within('rotation', !free && Math.abs(wanted - quarter) <= 3 ? quarter : wanted);
}

/** One key press on a selected layer. Shift takes a larger step. */
export function nudge(at: Pose, key: string, shift: boolean): Partial<Pose> | undefined {
  const by = shift ? 10 : 1;
  const change = (field: keyof Pose, n: number) => ({ [field]: within(field, tidy(at[field] + n)) });
  switch (key) {
    case 'ArrowLeft': return change('x', -by);
    case 'ArrowRight': return change('x', by);
    case 'ArrowUp': return change('y', -by);
    case 'ArrowDown': return change('y', by);
    case '+': case '=': return change('size', 5);
    case '-': case '_': return change('size', -5);
    case '[': case '{': return change('rotation', shift ? -15 : -1);
    case ']': case '}': return change('rotation', shift ? 15 : 1);
    case '0': return { x: 0, y: 0, size: 100, rotation: 0 };
  }
}
