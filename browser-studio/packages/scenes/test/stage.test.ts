import { expect, it } from 'vitest';
import { openStage } from '../src/index.ts';
import { standIns, type Model } from '../src/stand-ins.ts';

const person: Model = { kind: 'person', pose: 'stand', x: 0, z: 0, scale: 1, turn: 0 };
const view = { eye: [0, 1, 5], right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1], halfWidth: 0.5, halfHeight: 0.5 } as const;
function surface() {
  const width = 100; const height = 100; const data = new Uint8ClampedArray(width * height * 4);
  const g = { createImageData: () => ({ data }), getImageData: () => ({ data }), putImageData() {} };
  const canvas = { width, height, getContext: () => g, toBlob: (done: BlobCallback) => done(null) } as unknown as HTMLCanvasElement;
  return { data, canvas };
}

it('builds distinct poses and solid props with finite triangles', () => {
  const poses = ['stand', 'sit', 'walk', 'lie', 'point'].map((pose) => standIns([{ ...person, pose }]));
  expect(new Set(poses.map((m) => m.join(','))).size).toBe(5);
  const props = ['box', 'car', 'wall', 'tree', 'chair', 'table'].map((kind) => standIns([{ ...person, kind, turn: 45 }]));
  for (const mesh of [...poses, ...props]) { expect(mesh.length).toBeGreaterThan(0); expect(mesh.length % 12).toBe(0); expect(mesh.every(Number.isFinite)).toBe(true); }
});

it('renders pixels without a GPU and clips objects behind the camera', () => {
  const { data, canvas } = surface(); const stage = openStage(canvas)!;
  stage.draw([], view); const grid = data.slice();
  stage.draw([person], view); const subject = data.slice(); expect(subject[4 * 5050]).not.toBe(grid[4 * 5050]);
  stage.draw([{ ...person, z: 9 }], view); expect(data.every((v, i) => v === grid[i])).toBe(true);
  const wall = { ...person, kind: 'wall', z: -1 }; stage.draw([wall, person], view);
  expect(data[4 * 5050]).toBe(subject[4 * 5050]);
  stage.draw([person, wall], view); expect(data[4 * 5050]).toBe(subject[4 * 5050]); stage.close();
});

