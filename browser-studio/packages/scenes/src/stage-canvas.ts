import { standIns, type Model } from './stand-ins.ts';
import type { View } from './stage.ts';

interface Point { x: number; y: number; z: number }
const near = 0.03;
function cut(a: Point, b: Point) {
  const t = (near - a.z) / (b.z - a.z);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: near };
}

/** Software fallback for browsers without WebGL. Same mesh, camera and near plane.
 * Interpolate reciprocal depth in screen space so crossing shapes occlude correctly. */
export function canvasStage(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d'); if (!g) return null;
  const { width: w, height: h } = canvas;
  const frame = g.createImageData(w, h); const depth = new Float32Array(w * h);
  let previous: Model[] | undefined; let mesh: Float32Array = new Float32Array(0);
  function pixel(i: number, value: number) {
    const p = i * 4; frame.data[p] = value - 4; frame.data[p + 1] = value; frame.data[p + 2] = value + 4; frame.data[p + 3] = 255;
  }
  function triangle(a: Point, b: Point, c: Point, value: number) {
    const ax = a.x / a.z + w / 2; const ay = a.y / a.z + h / 2;
    const bx = b.x / b.z + w / 2; const by = b.y / b.z + h / 2;
    const cx = c.x / c.z + w / 2; const cy = c.y / c.z + h / 2;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 0.001) return;
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); const right = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)));
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy))); const bottom = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)));
    const za = 1 / a.z; const zb = 1 / b.z; const zc = 1 / c.z;
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area;
      const v = ((y - ay) * (bx - ax) - (x - ax) * (by - ay)) / area;
      if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) continue;
      const z = za + (zb - za) * u + (zc - za) * v; const i = y * w + x;
      if (z > depth[i]!) { pixel(i, value); depth[i] = z; }
    }
  }
  const draw = (items: Model[], { eye, forward, right, up, halfWidth, halfHeight }: View) => {
    if (items !== previous) { mesh = standIns(items); previous = items; }
    const dx = halfWidth * 2 / w; const dy = halfHeight * 2 / h;
    // Intersect each pixel ray with the floor. Fade the metre grid into the horizon.
    for (let y = 0; y < h; y++) {
      const t = (h / 2 - y) * dy;
      for (let x = 0; x < w; x++) {
        const s = (x - w / 2) * dx; const i = y * w + x;
        const d = -(forward[1] + right[1] * s + up[1] * t) / eye[1];
        depth[i] = Math.max(d, 0);
        if (d <= 1 / 55) { pixel(i, 179); continue; }
        const a = eye[0] + (forward[0] + right[0] * s + up[0] * t) / d;
        const b = eye[2] + (forward[2] + right[2] * s + up[2] * t) / d;
        const grid = Math.min(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)));
        const fade = Math.max(0, (1 / d - 5) / 50);
        pixel(i, 179 - (1 - fade) * (54 + 38 * Math.max(0, 1 - grid * d / (dx * 1.6))));
      }
    }
    function point(i: number, shadow: boolean): Point {
      const h = mesh[i + 1]!; const x = mesh[i]! - eye[0] + (shadow ? h * 0.55 : 0); const y = (shadow ? 0.001 : h) - eye[1]; const z = mesh[i + 2]! - eye[2] - (shadow ? h * 0.45 : 0);
      const dot = (a: View['eye']) => x * a[0] + y * a[1] + z * a[2];
      return { x: dot(right) / dx, y: -dot(up) / dy, z: dot(forward) };
    }
    for (let i = 0; i < mesh.length; i += 12) {
      const diff = (j: number) => mesh[i + j]! - mesh[i + j % 4]!;
      const nx = diff(5) * diff(10) - diff(6) * diff(9); const ny = diff(6) * diff(8) - diff(4) * diff(10); const nz = diff(4) * diff(9) - diff(5) * diff(8);
      const norm = Math.hypot(nx, ny, nz); if (!norm) continue;
      const value = 255 * mesh[i + 3]! * (0.49 + 0.37 * Math.max(0, (-0.55 * nx + ny + 0.45 * nz) / norm) + 0.09 * ny / norm);
      for (const shadow of [true, false]) {
        const points = [point(i, shadow), point(i + 4, shadow), point(i + 8, shadow)];
        const clipped: Point[] = []; let a = points[2]!;
        for (const b of points) {
          if ((a.z >= near) !== (b.z >= near)) clipped.push(cut(a, b));
          if (b.z >= near) clipped.push(b);
          a = b;
        }
        for (let j = 2; j < clipped.length; j++) triangle(clipped[0]!, clipped[j - 1]!, clipped[j]!, shadow ? 88 : value);
      }
    }
    g.putImageData(frame, 0, 0);
  };
  return { draw, close() { previous = undefined; mesh = new Float32Array(0); } };
}
