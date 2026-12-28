import { MOVES, pathOf, poseAt } from '@openhiggsfield/catalog';
import type { Blocking, StageCamera, StageItem, StageKind, Stance } from '@openhiggsfield/contracts';

export const STAGE_KINDS: StageKind[] = ['person', 'box', 'wall', 'car', 'tree', 'table', 'chair'];
export const STANCES: Stance[] = ['stand', 'walk', 'sit', 'point', 'lie'];
export const STAGE_MOVES = MOVES.filter(({ id }) => id === 'static' || pathOf(id).keys.some((p) => Object.keys(p).some((k) => k !== 'focus')));
export const CAMERA_LIMITS = { x: [-30, 30], z: [-30, 30], height: [0.1, 20], yaw: [-180, 180], pitch: [-90, 90], roll: [-180, 180], lens: [8, 300] } as const;
const HOME: StageCamera = { x: 0, z: 5, height: 1.5, yaw: 0, pitch: -7, roll: 0, lens: 35 };
const rad = (d: number) => d * Math.PI / 180;
const wrap = (d: number) => Math.abs(d) <= 180 ? d : ((d % 360 + 540) % 360) - 180;
const bound = (v: unknown, min: number, max: number, fallback = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const fields = Object.keys(HOME) as (keyof StageCamera)[];
function safeCamera(c?: Partial<StageCamera>) {
  const out = { ...HOME };
  for (const k of fields) { const [lo, hi] = CAMERA_LIMITS[k]; out[k] = bound(c?.[k], lo, hi, HOME[k]); }
  return out;
}
export function stageItem(kind: StageKind, n = 0): StageItem {
  const x = [0, 1, -1, 2, -2][n % 5]!;
  return { kind, pose: 'stand', x, z: Math.max(-30, (kind === 'wall' ? -2 : 0) - Math.floor(n / 5)), turn: 0, scale: 1 };
}
export function moveOnFloor<T extends { x: number; z: number }>(item: T, x: number, z: number): T {
  const snap = (v: number) => Math.round(bound(v, -30, 30) * 20) / 20;
  return { ...item, x: snap(x), z: snap(z) };
}
export function newBlocking(move = 'static', strength = 1, lens = 35): Blocking {
  const start = safeCamera({ ...HOME, lens });
  return stagePreset({ items: [stageItem('person')], start, end: start }, move, strength);
}
/** Keep old projects unchanged. Ignore unknown objects and bound imported transforms. */
export function readBlocking(value: unknown): { blocking?: Blocking } {
  const b = value as Partial<Blocking> | null;
  if (!Array.isArray(b?.items)) return {};
  const items = b.items.filter((i) => STAGE_KINDS.includes(i?.kind)).map((i) => ({
    kind: i.kind, pose: STANCES.includes(i.pose) ? i.pose : 'stand' as const, x: bound(i.x, -30, 30), z: bound(i.z, -30, 30), turn: bound(i.turn, -180, 180), scale: bound(i.scale, 0.1, 5, 1),
  }));
  const blocking: Blocking = { items, start: safeCamera(b.start), end: safeCamera(b.end) };
  const p = b.preset;
  if (p && STAGE_MOVES.some((m) => m.id === p.move)) blocking.preset = { move: p.move, base: safeCamera(p.base), strength: bound(p.strength, 0.25, 2, 1) };
  return { blocking };
}

/** +Y is up. A level camera looks down -Z. Positive yaw turns right. */
export function stageView(c: StageCamera, aspect: number) {
  const y = rad(c.yaw); const p = rad(c.pitch); const r = rad(c.roll);
  const sin = Math.sin(y); const cos = Math.cos(y); const rise = Math.sin(p); const flat = Math.cos(p);
  const axis = (a: number) => [cos * Math.cos(a) - sin * rise * Math.sin(a), flat * Math.sin(a), sin * Math.cos(a) + cos * rise * Math.sin(a)] as const;
  const halfWidth = 18 * Math.min(1, aspect) / c.lens;
  return { eye: [c.x, c.height, c.z] as const, forward: [sin * flat, rise, -cos * flat] as const, right: axis(r), up: axis(r + Math.PI / 2), halfWidth, halfHeight: halfWidth / aspect };
}

/** Project the four corners of the viewing pyramid onto the floor, including roll. */
export function cameraCone(c: StageCamera, aspect: number, distance = 8) {
  const { forward, right, up, halfWidth, halfHeight } = stageView(c, aspect);
  const corners = [-1, 1].flatMap((i) => [-1, 1].map((j) => {
    const ray = (k: 0 | 2) => distance * (forward[k] + i * halfWidth * right[k] + j * halfHeight * up[k]);
    return { x: c.x + ray(0), z: c.z + ray(2) };
  }));
  const points = [c, ...corners].sort((a, b) => a.x - b.x || a.z - b.z);
  const chain = (list: typeof points) => {
    const line: typeof points = [];
    for (const p of list) {
      while (line.length >= 2) {
        const a = line.at(-2)!; const b = line.at(-1)!;
        if ((b.x - a.x) * (p.z - a.z) > (b.z - a.z) * (p.x - a.x)) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...chain(points), ...chain(points.reverse())];
}

// Move around a point five metres along the optical axis. The catalogue specifies
// translations as fractions of this distance, rotations in degrees and zoom as a crop.
function onPath({ base, move, strength }: NonNullable<Blocking['preset']>, t: number): StageCamera {
  const p = poseAt(move, t, strength); const [dx, dy, dz] = stageView(base, 1).forward;
  const yaw = base.yaw - p.orbit; const pitch = bound(base.pitch - p.lift, -90, 90);
  const away = 5 * (1 - p.forward); const back = away * Math.cos(rad(pitch)); const side = 5 * p.side;
  const sin = Math.sin(rad(yaw)); const cos = Math.cos(rad(yaw));
  return safeCamera({
    x: base.x + dx * 5 - sin * back + cos * side, z: base.z + dz * 5 + cos * back + sin * side,
    height: base.height + dy * 5 - Math.sin(rad(pitch)) * away + 5 * p.up,
    yaw: wrap(yaw + p.pan), pitch: pitch + p.tilt, roll: wrap(base.roll + p.roll), lens: base.lens / p.zoom,
  });
}
export function stagePreset(b: Blocking, move: string, strength: number): Blocking {
  const base = b.preset?.base ?? b.start;
  if (move === 'static' || !STAGE_MOVES.some((m) => m.id === move)) return { items: b.items, start: base, end: base };
  const preset = { move, base, strength };
  return { items: b.items, preset, start: onPath(preset, 0), end: onPath(preset, 1) };
}
/** Blend edits to either endpoint over the whole path, retaining orbits, shakes and intermediate keys. */
export function stageCamera(b: Blocking, time: number): StageCamera {
  const t = bound(time, 0, 1); if (!t) return b.start; if (t === 1) return b.end;
  const a = b.preset ? onPath(b.preset, 0) : b.start; const z = b.preset ? onPath(b.preset, 1) : b.start;
  const c = b.preset ? onPath(b.preset, t) : { ...b.start }; const mix = b.preset ? t : t * t * (3 - 2 * t);
  for (const k of fields) {
    const angle = k === 'yaw' || k === 'roll'; const delta = (d: number) => angle ? wrap(d) : d;
    const left = delta(b.start[k] - a[k]); const right = delta(b.end[k] - z[k]);
    c[k] = delta(c[k] + left + delta(right - left) * mix);
  }
  return safeCamera(c);
}

const sizes: Record<StageKind, [number, number]> = { person: [0.55, 0.42], box: [1, 1], wall: [4.5, 0.16], tree: [2.8, 2], car: [1.96, 4.12], table: [1.8, 0.93], chair: [0.51, 0.51] };
export function footprint(item: StageItem) {
  const [w, d] = sizes[item.kind]; const lying = item.kind === 'person' && item.pose === 'lie';
  return { x: item.x, z: item.z, angle: rad(item.turn), round: (item.kind === 'person' && !lying) || item.kind === 'tree', width: w * item.scale, depth: (lying ? 1.8 : d) * item.scale };
}
export function stagePlan(b: Blocking) {
  const path = Array.from({ length: 51 }, (_, n) => stageCamera(b, n / 50));
  const objects = b.items.map(footprint);
  let radius = 6;
  for (const p of path) radius = Math.max(radius, Math.abs(p.x) + 1, Math.abs(p.z) + 1);
  for (const o of objects) radius = Math.max(radius, Math.max(Math.abs(o.x), Math.abs(o.z)) + Math.hypot(o.width, o.depth) / 2 + 0.5);
  return { objects, path, radius: Math.ceil(radius) };
}
/** Prefer the nearest centre when objects overlap. The small halo keeps thin walls pickable. */
export function planHit(objects: ReturnType<typeof footprint>[], x: number, z: number, halo: number) {
  let found = -1; let nearest = Infinity;
  objects.forEach((o, i) => {
    const dx = x - o.x; const dz = z - o.z; const c = Math.cos(o.angle); const s = Math.sin(o.angle);
    const distance = Math.hypot(dx, dz);
    if (distance <= nearest && (distance <= halo || (Math.abs(dx * c - dz * s) <= o.width / 2 + 0.08 && Math.abs(dx * s + dz * c) <= o.depth / 2 + 0.08))) { nearest = distance; found = i; }
  });
  return found;
}
