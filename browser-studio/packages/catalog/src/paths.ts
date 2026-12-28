/** How each named move travels. Used for the live previews and for moving the camera through a photo. */
import { REST, type Path, type Pose } from './types.ts';

const both = (from: Partial<Pose>, to: Partial<Pose>, more: Omit<Path, 'keys'> = {}): Path => ({ keys: [from, to], ...more });
const PATHS: Record<string, Path> = {
  static: { keys: [{}] },
  general: both({ side: -0.04, forward: 0 }, { side: 0.04, forward: 0.06 }, { shake: 0.4 }),
  'zoom-in': both({}, { zoom: 0.6 }), 'zoom-out': both({ zoom: 0.6 }, {}),
  'dolly-in': both({}, { forward: 0.42 }), 'dolly-out': both({ forward: 0.42 }, {}),
  'dolly-left': both({ side: 0.3 }, { side: -0.3 }), 'dolly-right': both({ side: -0.3 }, { side: 0.3 }),
  'pan-left': both({ pan: 13 }, { pan: -13 }), 'pan-right': both({ pan: -13 }, { pan: 13 }),
  'tilt-up': both({ tilt: -12 }, { tilt: 10 }), 'tilt-down': both({ tilt: 12 }, { tilt: -8 }),
  'pedestal-up': both({ up: -0.12 }, { up: 0.24 }), 'pedestal-down': both({ up: 0.24 }, { up: -0.1 }),
  'arc-left': both({ orbit: 22 }, { orbit: -22 }), 'arc-right': both({ orbit: -22 }, { orbit: 22 }),
  handheld: both({ side: -0.02 }, { side: 0.02, forward: 0.05 }, { shake: 1.6 }),
  overhead: both({ lift: 58, side: -0.12 }, { lift: 58, side: 0.12 }),
  tracking: both({ forward: 0.02 }, { forward: 0.3 }, { shake: 0.5, ease: 'linear' }),
  'side-tracking': both({ side: -0.34 }, { side: 0.34 }, { ease: 'linear', shake: 0.3 }),
  'crane-up': both({ lift: -2, up: -0.05 }, { lift: 30, up: 0.3 }), 'crane-down': both({ lift: 32, up: 0.3 }, { lift: 0 }),
  'crane-over-the-head': both({ lift: 4 }, { lift: 68, forward: 0.3 }),
  'jib-up': both({ lift: -3 }, { lift: 18, side: 0.06 }), 'jib-down': both({ lift: 18, side: 0.06 }, { lift: -2 }),
  '360-orbit': both({ orbit: 0 }, { orbit: 360 }, { ease: 'linear', seconds: 7 }),
  'drone-orbit': both({ orbit: -35, lift: 26, forward: -0.15 }, { orbit: 60, lift: 26, forward: -0.15 }, { ease: 'linear' }),
  'aerial-pullback': both({ forward: 0.4 }, { forward: -0.6, lift: 24, up: 0.25 }),
  'helicopter-shot': both({ orbit: -25, lift: 34, forward: -0.5 }, { orbit: 30, lift: 34, forward: -0.5 }, { ease: 'linear', shake: 0.3 }),
  'fpv-drone': { keys: [{ forward: -0.4, lift: 24, roll: -10 }, { forward: 0.1, lift: 6, side: -0.2, roll: 16 }, { forward: 0.45, side: 0.12, roll: -8 }], ease: 'smooth', shake: 0.3 },
  'hero-cam': both({ lift: -9, up: -0.16 }, { lift: 0, forward: 0.28 }),
  'super-dolly-in': both({ forward: -0.4 }, { forward: 0.66 }, { ease: 'snap', seconds: 3.5 }), 'super-dolly-out': both({ forward: 0.66 }, { forward: -0.4 }, { ease: 'snap', seconds: 3.5 }),
  'through-object-in': both({ forward: -0.5 }, { forward: 0.35 }), 'through-object-out': both({ forward: 0.35 }, { forward: -0.5 }),
  'crash-zoom-in': { keys: [{}, {}, { zoom: 0.4 }, { zoom: 0.4 }], ease: 'snap', seconds: 3 }, 'crash-zoom-out': { keys: [{ zoom: 0.4 }, { zoom: 0.4 }, {}, {}], ease: 'snap', seconds: 3 },
  'rapid-zoom-in': { keys: [{}, { zoom: 0.55 }, { zoom: 0.55 }], ease: 'snap', seconds: 3 }, 'rapid-zoom-out': { keys: [{ zoom: 0.55 }, {}, {}], ease: 'snap', seconds: 3 },
  'whip-pan': { keys: [{ pan: -46 }, { pan: -46 }, {}, {}], ease: 'snap', seconds: 3 },
  'yoyo-zoom': { keys: [{}, { zoom: 0.6 }, {}, { zoom: 0.6 }], seconds: 4 },
  wiggle: { keys: [{ side: -0.05 }, { side: 0.05 }, { side: -0.04 }, { side: 0.03 }, {}], seconds: 3 },
  'robo-arm': { keys: [{ orbit: -50, lift: 20, forward: -0.2 }, { orbit: 26, lift: -4, forward: 0.3 }, { orbit: 20, forward: 0.32 }], ease: 'snap', seconds: 3.5 },
  'flying-cam-transition': { keys: [{ forward: -0.3 }, { forward: 0.2, side: 0.3 }, { forward: 0.55, side: 0.6, roll: 8 }], ease: 'snap', seconds: 3 },
  'bullet-time': { keys: [{ orbit: -70 }, { orbit: 70 }], ease: 'smooth', seconds: 5 },
  '3d-rotation': both({ orbit: 0 }, { orbit: 360 }, { ease: 'linear', seconds: 6 }), 'lazy-susan': both({ orbit: 0 }, { orbit: 180 }, { ease: 'linear' }),
  'eating-zoom': { keys: [{}, { forward: 0.6 }, { forward: 0.6 }, { forward: 0.1 }] }, 'mouth-in': both({}, { forward: 0.75 }, { ease: 'snap' }), 'eyes-in': both({}, { forward: 0.75, up: 0.05 }, { ease: 'snap' }),
  'buckle-up': both({ forward: 0.2 }, { forward: 0.22 }, { shake: 1.4 }), 'car-chasing': both({ up: -0.12, forward: -0.1 }, { up: -0.1, forward: 0.28 }, { shake: 1.2, ease: 'linear' }),
  'car-grip': both({ orbit: 40, forward: 0.3 }, { orbit: 34, forward: 0.3 }, { shake: 1.2 }), 'road-rush': both({ up: -0.18, forward: -0.6 }, { up: -0.18, forward: 0.4 }, { ease: 'linear', shake: 0.6 }),
  fisheye: both({ zoom: 1.5, forward: 0.35 }, { zoom: 1.5, forward: 0.42, side: 0.05 }, { shake: 0.8 }), 'low-shutter': both({ side: -0.1 }, { side: 0.1 }, { shake: 1.2 }),
  hyperlapse: both({ forward: -0.6 }, { forward: 0.4 }, { ease: 'linear', shake: 0.7 }), 'timelapse-landscape': { keys: [{}] }, 'timelapse-human': { keys: [{}] }, 'timelapse-glam': both({}, { forward: 0.1 }),
  'dolly-zoom-in': both({ zoom: 0.62, forward: -0.6 }, { zoom: 1.25, forward: 0.22 }), 'dolly-zoom-out': both({ zoom: 1.25, forward: 0.22 }, { zoom: 0.62, forward: -0.6 }),
  'double-dolly': both({ forward: 0 }, { forward: 0.12 }, { ease: 'linear' }), 'dutch-angle': both({}, { roll: 18, forward: 0.08 }), incline: both({ up: -0.18 }, { forward: 0.3, up: 0.06 }),
  'focus-change': both({ focus: 1 }, { focus: 0 }), snorricam: both({ forward: 0.35, roll: -4 }, { forward: 0.35, roll: 4 }, { shake: 1.1 }), 'head-tracking': both({ forward: 0.4 }, { forward: 0.4, side: 0.05 }, { shake: 0.8 }),
  'object-pov': both({ lift: -11, up: -0.2, forward: 0.3 }, { lift: -8, up: -0.18, forward: 0.36 }, { shake: 0.6 }), pov: both({ forward: 0 }, { forward: 0.4 }, { shake: 1.6, ease: 'linear' }),
  bts: both({ orbit: 34, forward: -0.3 }, { orbit: 24, forward: -0.24 }, { shake: 1.4 }), glam: both({}, { forward: 0.24, up: 0.03 }),
};
/** Names used by project files made before the catalogue existed. */
const OLD: Record<string, string> = { 'push-in': 'dolly-in', 'pull-out': 'dolly-out', orbit: 'arc-right' };
export const moveId = (id: string) => OLD[id] ?? id;
export const pathOf = (id: string): Path => PATHS[moveId(id)] ?? PATHS.static!;

const EASE = { linear: (t: number) => t, smooth: (t: number) => t * t * (3 - 2 * t), out: (t: number) => 1 - (1 - t) ** 3, snap: (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2) };
const wobble = (t: number, s: number) => Math.sin(t * 6.1 + s) * 0.5 + Math.sin(t * 13.7 + s * 2.3) * 0.3 + Math.sin(t * 27.3 + s * 5.1) * 0.2;

/** The camera at `t` (0 to 1) of a move. `strength` 1 is the normal amount. */
export function poseAt(id: string, t: number, strength = 1): Pose {
  const path = pathOf(id); const last = path.keys.length - 1; const time = Math.min(1, Math.max(0, t));
  const at = Math.min(last - 1, Math.floor(time * last)); const part = last > 0 ? EASE[path.ease ?? 'smooth'](time * last - Math.max(0, at)) : 0;
  const from = { ...REST, ...path.keys[Math.max(0, at)] }; const to = { ...REST, ...path.keys[Math.min(last, Math.max(0, at) + 1)] };
  const pose = { ...REST };
  for (const key of Object.keys(REST) as (keyof Pose)[]) {
    const value = from[key] + (to[key] - from[key]) * part;
    const turn = key === 'orbit' && Math.abs(to.orbit - from.orbit) >= 180;
    pose[key] = key === 'focus' || turn ? value : REST[key] + (value - REST[key]) * strength;
  }
  const s = (path.shake ?? 0) * strength; const k = time * (path.seconds ?? 5);
  if (s) { pose.side += wobble(k, 1) * 0.012 * s; pose.up += wobble(k, 2) * 0.01 * s; pose.pan += wobble(k, 3) * 0.7 * s; pose.tilt += wobble(k, 4) * 0.6 * s; pose.roll += wobble(k, 5) * 0.8 * s; }
  pose.forward = Math.min(0.85, pose.forward); pose.zoom = Math.max(0.25, pose.zoom);
  return pose;
}
