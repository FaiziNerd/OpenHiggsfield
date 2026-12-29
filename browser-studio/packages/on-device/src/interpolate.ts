import FlowCalculator from 'oflow/src/flowCalculator.js';

// Sample a grid of optical-flow vectors once for each original frame pair.
// oflow reads red only. Supply luma so colors other than red contribute too.
const step = 5;
const span = step * 2 + 1;
const calculator = new FlowCalculator(step);
export function luma(data: Uint8ClampedArray) {
  const gray = new Uint8ClampedArray(data.length);
  for (let at = 0; at < data.length; at += 4) gray[at] = (data[at]! * 54 + data[at + 1]! * 183 + data[at + 2]! * 19) >> 8;
  return gray;
}
export function movement(a: Uint8ClampedArray, b: Uint8ClampedArray, w: number, h: number) {
  const left = luma(a), right = luma(b);
  let difference = 0;
  for (let i = 0; i < left.length; i += 4) difference += Math.abs(left[i]! - right[i]!);
  // Hold across cuts instead of blending unrelated shots.
  if (difference / (w * h) > 50) return (fraction: number) => fraction < .5 ? a : b;
  const cols = Math.ceil(w / span) + 1;
  const count = cols * (Math.ceil(h / span) + 1);
  const u = new Float32Array(count), v = new Float32Array(count);
  const { zones } = calculator.calculate(left, right, w, h);
  for (const zone of zones) {
    const at = Math.floor(zone.x / span) + Math.floor(zone.y / span) * cols;
    // The library expresses vectors in units of half a window radius.
    u[at] = zone.u * 2 / step;
    v[at] = zone.v * 2 / step;
  }
  const output = new Uint8ClampedArray(a.length);
  const position = (x: number, y: number) => 4 * (Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x))));
  return (fraction: number) => {
    for (let y = 0; y < h; y++) {
      const gy = Math.max(0, (y - step - 1) / span);
      const row = Math.floor(gy) * cols;
      const dy = gy - Math.floor(gy);
      for (let x = 0; x < w; x++) {
        const gx = Math.max(0, (x - step - 1) / span);
        const col = Math.floor(gx);
        const dx = gx - col;
        const i = row + col;
        const blend = (field: Float32Array) =>
          (field[i]! * (1 - dx) + field[i+1]! * dx) * (1 - dy) +
          (field[i + cols]! * (1 - dx) + field[i + cols + 1]! * dx) * dy;
        const mx = blend(u), my = blend(v);
        const before = position(x - mx * fraction, y - my * fraction);
        const after = position(x + mx * (1 - fraction), y + my * (1 - fraction));
        const at = 4 * (y * w + x);
        for (let c = 0; c < 3; c++) output[at + c] = a[before + c]! * (1 - fraction) + b[after + c]! * fraction;
        output[at+3] = 255;
      }
    }
    return output;
  };
}
