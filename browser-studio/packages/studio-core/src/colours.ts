/** The main colours of a picture, found by sorting its pixels into groups that sit close together. */
export function mainColours(pixels: Uint8ClampedArray, count = 6): string[] {
  const points: [number, number, number][] = []; const step = Math.max(1, Math.floor(pixels.length / 4 / 4000)) * 4; for (let i = 0; i < pixels.length; i += step) if (pixels[i + 3]! > 128) points.push([pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]); if (!points.length) return [];
  const far = (a: number[], b: number[]) => (a[0]! - b[0]!) ** 2 * 0.3 + (a[1]! - b[1]!) ** 2 * 0.59 + (a[2]! - b[2]!) ** 2 * 0.11; const centres: number[][] = [points[Math.floor(points.length / 2)]!];
  while (centres.length < Math.min(count, points.length)) centres.push(points.reduce((best, p) => { const d = Math.min(...centres.map((c) => far(c, p))); return d > best.d ? { d, p } : best; }, { d: -1, p: points[0]! }).p);
  let sizes: number[] = [];
  for (let round = 0; round < 12; round++) { const sums = centres.map(() => [0, 0, 0, 0]); for (const p of points) { let near = 0; let d = Infinity; centres.forEach((c, i) => { const x = far(c, p); if (x < d) { d = x; near = i; } }); const s = sums[near]!; s[0]! += p[0]; s[1]! += p[1]; s[2]! += p[2]; s[3]!++; } sums.forEach((s, i) => { if (s[3]) centres[i] = [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!]; }); sizes = sums.map((s) => s[3]!); }
  const hex = (c: number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`; return [...new Set(centres.map((c, i) => ({ c, n: sizes[i]! })).filter((x) => x.n).sort((a, b) => b.n - a.n).map((x) => hex(x.c)))];
}
/** The change in rating after one blind comparison. */
export function rate(winner: number, loser: number, k = 32): [number, number] { const expected = 1 / (1 + 10 ** ((loser - winner) / 400)); const change = k * (1 - expected); return [winner + change, loser - change]; }
