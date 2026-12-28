import type { Shot } from '@openhiggsfield/contracts';

/** Points are fractions of the picture. Size is in thousandths of its shorter side. */
export interface Point { x: number; y: number }
export type Tool = 'brush' | 'arrow' | 'curve' | 'box' | 'ellipse' | 'text' | 'eraser';
export interface Mark { tool: Tool; points: Point[]; colour: string; size: number; text?: string; bend?: number }
export interface Drawing { marks: Mark[]; send: boolean; note: string }
export const GUIDE = 'Follow the marks and remove them from the result.';
export function guidedPrompt(text: string, drawings: (Drawing | undefined)[]) {
  const notes = new Set(drawings.flatMap((d) => d?.send && d.marks.length && d.note.trim() ? [d.note.trim()] : []));
  return [text, ...notes].filter(Boolean).join('\n');
}

const unit = (n: number) => Math.min(1, Math.max(0, n));
export function picturePoint(x: number, y: number, box: { left: number; top: number; width: number; height: number }): Point {
  return { x: unit((x - box.left) / box.width), y: unit((y - box.top) / box.height) };
}
export function previewSize(ratio: number) {
  const width = Math.max(1, Math.round(Math.min(1440, 1100 * ratio)));
  return { width, height: Math.max(1, Math.round(width / ratio)) };
}
export function hasExtent(tool: Tool, points: Point[]) {
  const a = points[0]; const b = points.at(-1); if (!a || !b) return false;
  if (tool === 'box' || tool === 'ellipse') return a.x !== b.x && a.y !== b.y;
  return tool !== 'arrow' && tool !== 'curve' || a.x !== b.x || a.y !== b.y;
}
export const pixelsAt = (p: Point, w: number, h: number) => ({ x: p.x * w, y: p.y * h });
export const bounds = (a: Point, b: Point) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) });
/** Offset the midpoint along the normal. The head follows the tangent at the tip. */
export function arrow(a: Point, b: Point, size: number, bend = 0) {
  const dx = b.x - a.x; const dy = b.y - a.y;
  const control = { x: a.x + dx / 2 - dy * bend, y: a.y + dy / 2 + dx * bend };
  const angle = Math.atan2(b.y - control.y, b.x - control.x); const length = Math.min(4 * size, Math.hypot(dx, dy) * 0.45);
  const wing = (turn: number) => ({ x: b.x - Math.cos(angle + turn) * length, y: b.y - Math.sin(angle + turn) * length });
  return { control, left: wing(-0.55), right: wing(0.55) };
}

export interface DrawingHistory { past: Mark[][]; marks: Mark[]; future: Mark[][] }
export function revise(h: DrawingHistory, change: Mark[] | 'undo' | 'redo'): DrawingHistory {
  const { past, marks, future } = h;
  if (change === 'undo') return past.length ? { past: past.slice(0, -1), marks: past.at(-1)!, future: [...future, marks] } : h;
  if (change === 'redo') return future.length ? { past: [...past, marks], marks: future.at(-1)!, future: future.slice(0, -1) } : h;
  return { past: [...past.slice(-99), marks], marks: change, future: [] };
}

// Keep drawings beside takes, tied to the original asset even after replacing a shot.
// Asset ids are values so project file imports can remap them.
interface Saved extends Drawing { imageId: string }
function validMark(m: Mark) {
  return m && ['brush', 'arrow', 'curve', 'box', 'ellipse', 'text', 'eraser'].includes(m.tool) && /^#[\da-f]{6}$/i.test(m.colour) &&
    Number.isFinite(m.size) && m.size > 0 && m.size <= 500 && (m.bend === undefined || Number.isFinite(m.bend) && Math.abs(m.bend) <= 2) &&
    (m.text === undefined || typeof m.text === 'string') && Array.isArray(m.points) && m.points.length > 0 &&
    m.points.every((p) => p && unit(p.x) === p.x && unit(p.y) === p.y);
}
function saved(shot: Shot): Saved[] {
  const list = shot.extras?.drawings;
  return Array.isArray(list) ? list.filter((d) => d && typeof d.imageId === 'string' && typeof d.note === 'string' && typeof d.send === 'boolean' && Array.isArray(d.marks) && d.marks.length && d.marks.every(validMark)) : [];
}
export const shotDrawing = (shot: Shot): Drawing | undefined => saved(shot).find((d) => d.imageId === shot.imageId);
export function withDrawing(shot: Shot, drawing: Drawing): Shot {
  const drawings = saved(shot).filter((d) => d.imageId !== shot.imageId);
  if (shot.imageId && drawing.marks.length) drawings.push({ ...drawing, imageId: shot.imageId });
  return { ...shot, extras: { ...shot.extras, drawings } };
}
