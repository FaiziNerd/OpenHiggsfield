import { sceneFor, type WorldId } from '@openhiggsfield/scenes';

/** Our own pictures for each kind of scene. docs/preview-media.json keeps the model and prompt of each one. */
const SETS: Record<WorldId, string[]> = {
  dunes: ['amber-dunes', 'world-planet-2', 'video-clean'],
  signal: ['../examples/signal-1', '../examples/signal-3', '../examples/signal-2'],
  peaks: ['world-peaks', 'world-peaks-2', 'expand'],
  ocean: ['ember-tide', 'soundscape', 'video-clean', 'world-silk-2'],
  street: ['world-street', 'night-crossing', 'billboard', 'video-restyle'],
  tunnel: ['world-tunnel', 'world-tunnel-2'],
  portrait: ['animate', 'headshot', 'relight', 'hair', 'older', 'skin', 'outfit'],
  product: ['product-shot', 'packshots', 'pour', 'in-hand', 'product-spin'],
  car: ['world-car', 'after-hours', 'video-restyle'],
  forest: ['world-forest', 'world-forest-2', 'season', 'video-scene'],
  planet: ['world-planet', 'world-planet-2', 'together'],
  silk: ['world-silk', 'world-silk-2', 'pose', 'outfit'],
  room: ['world-room', 'interior', 'repair', 'cover'],
  stage: ['world-stage', 'world-stage-2', 'new-angle', 'pose'],
  temple: ['world-temple', 'violet-gate', 'game-intro'],
  blocks: ['world-blocks', 'miniature', 'voxel', 'figurine', 'retro-3d'],
};
const ALL = [...new Set(Object.values(SETS).flat())];

export interface Subject { name: string; about?: string | undefined; world?: WorldId | undefined }
const wish = ({ name, about, world }: Subject) => {
  const scene = sceneFor(name, about); const set = SETS[world ?? scene.world]; const from = Math.floor(scene.seed * set.length) % set.length;
  return { near: [...set.slice(from), ...set.slice(0, from)], from: Math.floor(scene.seed * ALL.length) };
};
/** The same name always gets the same picture. */
export const photoFor = (subject: Subject) => wish(subject).near[0]!;
/** Pictures for a wall of cards. A picture that fits comes first, and none returns while it is still in view. */
export function photosFor(subjects: Subject[], apart = 24): string[] {
  const out: string[] = [];
  for (const subject of subjects) {
    const { near, from } = wish(subject); const recent = new Set(out.slice(-Math.min(apart, ALL.length - 1)));
    out.push([...near, ...ALL.slice(from), ...ALL.slice(0, from)].find((id) => !recent.has(id))!);
  }
  return out;
}
