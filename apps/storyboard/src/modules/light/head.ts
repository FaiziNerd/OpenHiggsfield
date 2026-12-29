// Draws a plain clay head under the rig. Ray casting keeps the nose and brow shadows in the right place.
import { direction, dot, type Rig, type Vec, type View } from "./rig.ts";

interface Part {
  at: Vec;
  size: Vec;
  tone: number;
}
// The face looks along +z.
const PARTS: Part[] = [
  { at: [0, 0, 0], size: [0.76, 1, 0.88], tone: 0.8 },
  { at: [0, -0.1, 0.87], size: [0.11, 0.23, 0.2], tone: 0.8 },
  { at: [0, 0.2, 0.71], size: [0.42, 0.09, 0.18], tone: 0.8 },
  { at: [-0.27, 0.06, 0.76], size: [0.11, 0.07, 0.09], tone: 0.25 },
  { at: [0.27, 0.06, 0.76], size: [0.11, 0.07, 0.09], tone: 0.25 },
  { at: [0, -0.5, 0.71], size: [0.22, 0.05, 0.09], tone: 0.5 },
  { at: [-0.77, 0, -0.05], size: [0.09, 0.2, 0.14], tone: 0.8 },
  { at: [0.77, 0, -0.05], size: [0.09, 0.2, 0.14], tone: 0.8 },
  { at: [0, -1.15, -0.12], size: [0.36, 0.6, 0.36], tone: 0.8 },
  { at: [0, -2, -0.12], size: [1.45, 0.62, 0.6], tone: 0.45 },
];

/** Distance along the ray to a part, or Infinity. */
function hit(from: Vec, ray: Vec, { at, size }: Part): number {
  const ox = (from[0] - at[0]) / size[0], oy = (from[1] - at[1]) / size[1], oz = (from[2] - at[2]) / size[2];
  const dx = ray[0] / size[0], dy = ray[1] / size[1], dz = ray[2] / size[2];
  const a = dx * dx + dy * dy + dz * dz;
  const b = ox * dx + oy * dy + oz * dz;
  const c = ox * ox + oy * oy + oz * oz - 1;
  const root = b * b - a * c;
  if (root < 0) return Infinity;
  const near = (-b - Math.sqrt(root)) / a;
  return near > 0 ? near : Infinity;
}

/** Approximate colour of a lamp, scaled so that 5000 K is white. */
export function lampColour(kelvin: number): Vec {
  const raw = (k: number): Vec => {
    const t = k / 100;
    const cap = (n: number) => Math.min(255, Math.max(0, n));
    return [
      t <= 66 ? 255 : cap(329.7 * (t - 60) ** -0.1332),
      t <= 66 ? cap(99.47 * Math.log(t) - 161.12) : cap(288.12 * (t - 60) ** -0.0755),
      t >= 66 ? 255 : t <= 19 ? 0 : cap(138.52 * Math.log(t - 10) - 305.04),
    ].map((n) => (n / 255) ** 2.2) as Vec;
  };
  const white = raw(5000);
  const colour = raw(kelvin).map((n, i) => n / white[i]!) as Vec;
  const bright = 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2];
  return colour.map((n) => n / bright) as Vec;
}

/** RGBA pixels. Exposure is fixed, so a darker shot looks darker. */
export function renderHead(rig: Rig, view: View, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const camera = view.camera - view.facing;
  const toward = direction(camera, 0);
  const right = direction(camera + 90, 0);
  const ray: Vec = [-toward[0], 0, -toward[2]];
  const lights = rig.lights.map((l) => ({ from: direction(l.bearing - view.facing, l.height), colour: lampColour(l.kelvin).map((n) => n * 2 ** l.stops) as Vec }));
  const ambient = 2 ** rig.ambient;
  const unit = 3.1 / height;
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const x = (px + 0.5 - width / 2) * unit;
      const y = 1.25 - (py + 0.5) * unit;
      const from: Vec = [right[0] * x + toward[0] * 5, y, right[2] * x + toward[2] * 5];
      let best = Infinity;
      let part: Part | undefined;
      for (const p of PARTS) {
        const d = hit(from, ray, p);
        if (d < best) [best, part] = [d, p];
      }
      const colour: Vec = [0.012, 0.015, 0.02];
      if (part) {
        const point = from.map((n, i) => n + ray[i]! * best) as Vec;
        const slope = point.map((n, i) => (n - part.at[i]!) / part.size[i]! ** 2) as Vec;
        const length = Math.hypot(...slope);
        const normal = slope.map((n) => n / length) as Vec;
        const lifted = point.map((n, i) => n + normal[i]! * 0.004) as Vec;
        colour.fill(ambient * part.tone);
        for (const l of lights) {
          const facing = dot(normal, l.from);
          if (facing <= 0 || PARTS.some((p) => hit(lifted, l.from, p) < Infinity)) continue;
          for (let i = 0; i < 3; i++) colour[i]! += facing * l.colour[i]! * part.tone;
        }
      }
      const at = (py * width + px) * 4;
      for (let i = 0; i < 3; i++) pixels[at + i] = 255 * (1 - Math.exp(-0.8 * colour[i]!)) ** (1 / 2.2);
      pixels[at + 3] = 255;
    }
  }
  return pixels;
}
