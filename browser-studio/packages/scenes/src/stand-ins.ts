/** A small set of solid models, in metres. Local +Z is the front of a model. */
type V = [number, number, number];
export interface Model { kind: string; pose: string; x: number; z: number; turn: number; scale: number }
const cross = ([a, b, c]: V, [x, y, z]: V): V => [b * z - c * y, c * x - a * z, a * y - b * x];
const unit = ([x, y, z]: V): V => { const d = Math.hypot(x, y, z); return [x / d, y / d, z / d]; };
const offset = (v: V, a: V, r: number, b: V, s: number): V => [v[0] + r * a[0] + s * b[0], v[1] + r * a[1] + s * b[1], v[2] + r * a[2] + s * b[2]];

/** Interleaved position and shade. Flat faces give the stand-ins a cut clay look. */
export function standIns(items: Model[]) {
  const data: number[] = [];
  for (const item of items) {
    const { kind, pose, scale } = item; const angle = item.turn * Math.PI / 180; const s = Math.sin(angle); const c = Math.cos(angle);
    const lying = kind === 'person' && pose === 'lie';
    function vertex([x, y, z]: V, shade: number) {
      if (lying) [y, z] = [z + 0.15, 0.9 - y];
      data.push(item.x + (c * x + s * z) * scale, y * scale, item.z + (c * z - s * x) * scale, shade);
    }
    function face(a: V, b: V, c: V, d: V, shade: number) {
      for (const v of [a, b, c, c, d, a]) vertex(v, shade);
    }
    function box(x: number, y: number, z: number, w: number, h: number, d: number, shade = 0.78) {
      const corner = (i: number): V => [x + (i & 1 ? w : -w) / 2, y + (i & 2 ? h : -h) / 2, z + (i & 4 ? d : -d) / 2];
      for (const side of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]] as const)
        face(corner(side[0]), corner(side[1]), corner(side[2]), corner(side[3]), shade);
    }
    // Stack elliptical rings along a bone, a wheel axle or the vertical axis.
    function solid(a: V, b: V, rings: [number, number][], shade: number, depth = 1, sides = 12) {
      const axis: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const u = unit(cross(axis, Math.abs(axis[2]) < Math.hypot(...axis) * 0.95 ? [0, 0, 1] : [1, 0, 0])); const v = unit(cross(axis, u));
      let last: V[] = [];
      for (const [t, radius] of rings) {
        const centre = offset(a, axis, t, u, 0);
        const ring = Array.from({ length: sides }, (_, i) => { const f = 2 * Math.PI * i / sides; return offset(centre, u, radius * Math.cos(f), v, depth * radius * Math.sin(f)); });
        if (last.length) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; face(last[i]!, last[j]!, ring[j]!, ring[i]!, shade); }
        last = ring;
      }
    }
    const rod = (a: V, b: V, r: number, end = r, shade = 0.82) => solid(a, b, [[0, 0], [0, r], [1, end], [1, 0]], shade);
    const oval = (x: number, y: number, z: number, w: number, h = w, d = w, shade = 0.86) =>
      solid([x, y - h, z], [x, y + h, z], [[0, 0], [0.08, w * 0.55], [0.26, w * 0.88], [0.5, w], [0.74, w * 0.88], [0.92, w * 0.55], [1, 0]], shade, d / w);
    const signs = [-1, 1];
    if (kind === 'person') {
      const sit = pose === 'sit'; const walk = pose === 'walk'; const hip = sit ? 0.56 : walk ? 0.89 : 0.94;
      oval(0, hip, 0, 0.176, 0.14, 0.121, 0.61);
      solid([0, hip, 0], [0, hip + 0.53, 0], [[0, 0.15], [0.32, 0.14], [0.73, 0.208], [0.9, 0.197], [1, 0.076], [1, 0]], 0.83, 0.64);
      rod([0, hip + 0.5, 0], [0, hip + 0.61, 0], 0.063, 0.06, 0.62);
      oval(0, hip + 0.702, 0.015, 0.111, 0.148, 0.125, 0.97);
      oval(0, hip + 0.681, 0.135, 0.02, 0.029, 0.027);
      for (const i of signs) {
        const step = walk ? i * 0.32 : 0;
        const ankle: V = [i * (walk ? 0.09 : 0.144), 0.092, sit ? 0.45 : step];
        const knee: V = [i * 0.128, sit ? 0.54 : 0.5, sit ? 0.42 : step / 2 + 0.047];
        rod([i * 0.089, hip, 0], knee, 0.091, 0.068, 0.68); oval(...knee, 0.07, 0.07, 0.07, 0.52);
        rod(knee, ankle, 0.065, 0.042, 0.77); oval(ankle[0], 0.064, ankle[2] + 0.056, 0.064, 0.064, 0.135, 0.46);
        const point = pose === 'point' && i === 1;
        const shoulder: V = [i * 0.19, hip + 0.438, 0];
        const elbow: V = point ? [0.43, hip + 0.45, 0.14] : [i * 0.245, hip + 0.156, -0.055 - step * 0.41];
        const hand: V = point ? [0.69, hip + 0.49, 0.34] : [i * (sit ? 0.15 : 0.26), hip + (sit ? 0.114 : -0.11), sit ? 0.25 : 0.066 - step * 0.82];
        oval(...shoulder, 0.076); rod(shoulder, elbow, 0.076, 0.049); oval(...elbow, 0.05, 0.05, 0.05, 0.55);
        rod(elbow, hand, 0.055, 0.033); oval(...hand, 0.044, point ? 0.04 : 0.078, 0.047, 0.94);
        if (point) rod(hand, [0.798, hip + 0.505, 0.42], 0.018, 0.011);
      }
    } else if (kind === 'box') box(0, 0.5, 0, 1, 1, 1);
    else if (kind === 'wall') box(0, 1.4, 0, 4.5, 2.8, 0.16);
    else if (kind === 'tree') {
      rod([0, 0, 0], [0, 2.9, 0], 0.19, 0.085, 0.45);
      for (const i of signs) { rod([0, 1.2, 0], [i * 0.6, 2.55, 0], 0.1, 0.05, 0.47); oval(i * 0.58, 2.7 + i * 0.18, i * 0.14, 0.82, 0.94, 0.9, 0.62); }
      oval(0, 3.5, 0, 1, 1.18, 1, 0.72);
    } else if (kind === 'car') {
      box(0, 0.605, 0, 1.79, 0.61, 4.12, 0.73);
      box(0, 1.13, -0.22, 1.59, 0.45, 2.37, 0.34); box(0, 1.392, -0.22, 1.63, 0.09, 2.42);
      box(0, 0.48, 2.063, 1.08, 0.23, 0.03, 0.32);
      for (const i of signs) {
        box(i * 0.8, 1.13, -0.22, 0.04, 0.47, 0.1);
        box(i * 0.62, 0.742, 2.065, 0.4, 0.14, 0.04, 1.24); box(i * 0.62, 0.72, -2.065, 0.45, 0.18, 0.04, 0.44);
        for (const j of signs) {
          rod([0.74 * i, 0.36, j * 1.34], [0.96 * i, 0.36, j * 1.34], 0.36, 0.36, 0.24);
          rod([0.96 * i, 0.36, j * 1.34], [0.98 * i, 0.36, j * 1.34], 0.203, 0.203, 0.76);
        }
      }
    } else {
      const chair = kind === 'chair'; const h = chair ? 0.445 : 0.78; const w = chair ? 0.51 : 1.8; const d = chair ? 0.51 : 0.93;
      box(0, h - 0.04, 0, w, 0.08, d);
      for (const i of signs) for (const j of signs) box(i * (w / 2 - 0.056), h / 2, j * (d / 2 - 0.056), 0.07, h, 0.07, 0.56);
      if (chair) box(0, 0.692, -0.226, 0.51, 0.54, 0.058);
    }
  }
  return new Float32Array(data);
}
