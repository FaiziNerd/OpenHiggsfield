import { REST, type Pose } from '@openhiggsfield/catalog';
import { MOODS, type Mood, type Scene } from './looks.ts';
import { fragmentFor, VERTEX, WORLDS, type WorldId } from './shader.ts';

const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const unit = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
type V = [number, number, number];

/** Applies a camera pose to a resting camera. Shared by every world. */
export function place(eye: V, aim: V, fov: number, pose: Pose): { eye: V; aim: V; fov: number } {
  const d: V = [eye[0] - aim[0], eye[1] - aim[1], eye[2] - aim[2]]; const reach = Math.hypot(...d);
  const yaw = Math.atan2(d[0], d[2]) + rad(pose.orbit); const lift = Math.min(1.45, Math.max(-0.35, Math.asin(d[1] / reach) + rad(pose.lift))); const away = reach * (1 - pose.forward);
  const right: V = [-Math.cos(yaw), 0, Math.sin(yaw)]; const slide = pose.side * reach; const rise = pose.up * reach;
  const at: V = [aim[0] + Math.sin(yaw) * Math.cos(lift) * away + right[0] * slide, Math.max(0.12, aim[1] + Math.sin(lift) * away + rise), aim[2] + Math.cos(yaw) * Math.cos(lift) * away + right[2] * slide];
  const pan = rad(pose.pan); const tilt = rad(pose.tilt); const follow = Math.abs(pose.lift) > 1 || Math.abs(pose.orbit) > 1 ? 0.3 : 1;
  const look: V = [aim[0] + right[0] * (slide * follow + Math.tan(pan) * away), aim[1] + rise * follow * 0.8 + Math.tan(tilt) * away, aim[2] + right[2] * (slide * follow + Math.tan(pan) * away)];
  return { eye: at, aim: look, fov: 2 * Math.atan(Math.tan(rad(fov) / 2) * pose.zoom) };
}

interface Program { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null; ready: boolean }
let gl: WebGL2RenderingContext | null | undefined; let surface: HTMLCanvasElement | undefined; const programs = new Map<WorldId, Program | null>(); let parallel: { COMPLETION_STATUS_KHR: number } | null = null;
function context() {
  if (gl !== undefined) return gl;
  if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return (gl = null);
  surface = document.createElement('canvas');
  gl = surface.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  parallel = gl?.getExtension('KHR_parallel_shader_compile') ?? null; gl?.bindVertexArray(gl.createVertexArray());
  surface.addEventListener('webglcontextlost', (e) => { e.preventDefault(); programs.clear(); }); surface.addEventListener('webglcontextrestored', () => { gl?.bindVertexArray(gl.createVertexArray()); });
  return gl;
}
/** False when this browser cannot draw the scenes. Tiles then show plain colour. */
export const canDraw = () => Boolean(context());

function programFor(g: WebGL2RenderingContext, world: WorldId): Program | null {
  const known = programs.get(world);
  if (known !== undefined) { if (known && !known.ready && (!parallel || g.getProgramParameter(known.program, parallel.COMPLETION_STATUS_KHR))) finish(g, world, known); return programs.get(world) ?? null; }
  const program = g.createProgram(); for (const [type, source] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, fragmentFor(world)]] as const) { const shader = g.createShader(type)!; g.shaderSource(shader, source); g.compileShader(shader); g.attachShader(program, shader); }
  g.linkProgram(program); const names = new Map<string, WebGLUniformLocation | null>();
  const entry: Program = { program, ready: false, at: (name) => { if (!names.has(name)) names.set(name, g.getUniformLocation(program, name)); return names.get(name)!; } };
  programs.set(world, entry); if (!parallel) finish(g, world, entry); return programs.get(world) ?? null;
}
function finish(g: WebGL2RenderingContext, world: WorldId, entry: Program) {
  if (g.getProgramParameter(entry.program, g.LINK_STATUS)) { entry.ready = true; return; }
  const log = (g.getAttachedShaders(entry.program) ?? []).map((s) => g.getShaderInfoLog(s)).join('\n'); if (!g.isContextLost()) console.error(`Scene "${world}" could not be drawn.\n${log}`); programs.set(world, null);
}

/** Worlds that show a face or an object are lit from the front, or there is nothing to see. */
const FRONT = new Set<WorldId>(['portrait', 'product', 'blocks']);
export type Drawn = 'drawn' | 'later' | 'never';
/** Draws one moment of a scene onto a normal canvas. `later` means the graphics card is still getting ready. */
export function drawScene(target: HTMLCanvasElement, scene: Scene, { pose = REST, time = 0 }: { pose?: Pose; time?: number } = {}): Drawn {
  const g = context(); if (!g || !surface) return 'never';
  const p = programFor(g, scene.world); if (!p) return 'never'; if (!p.ready) return 'later';
  const w = Math.max(2, target.width); const h = Math.max(2, target.height); if (surface.width !== w || surface.height !== h) { surface.width = w; surface.height = h; }
  const world = WORLDS[scene.world]; const mood: Mood = MOODS.find((m) => m.id === scene.mood) ?? MOODS[0]!; const cam = place([...world.eye], [...world.aim], world.fov, pose);
  g.viewport(0, 0, w, h); g.useProgram(p.program);
  const three = (name: string, v: number[]) => g.uniform3f(p.at(name), v[0]!, v[1]!, v[2]!); const one = (name: string, v: number) => g.uniform1f(p.at(name), v);
  g.uniform2f(p.at('uRes'), w, h); one('uTime', time + scene.seed * 40); one('uFov', cam.fov); one('uRoll', rad(pose.roll)); one('uSeed', scene.seed); one('uNight', mood.night); one('uFog', world.fog * mood.fog);
  three('uEye', cam.eye); three('uAim', cam.aim); three('uSky', linear(mood.sky)); three('uHaze', linear(mood.haze)); three('uKey', linear(mood.key)); three('uBase', linear(mood.base)); three('uAccent', linear(mood.accent)); three('uSun', unit(FRONT.has(scene.world) ? [mood.sun[0], Math.max(0.35, mood.sun[1]), -Math.max(0.45, Math.abs(mood.sun[2]))] : mood.sun));
  g.drawArrays(g.TRIANGLES, 0, 3); target.getContext('2d')?.drawImage(surface, 0, 0); return 'drawn';
}
/** A finished still, for trying a tool without bringing a picture. */
export async function scenePicture(scene: Scene, width = 1280, height = 720, pose = REST): Promise<Blob> {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; let state: Drawn = 'later';
  for (let i = 0; i < 200 && state === 'later'; i++) { state = drawScene(canvas, scene, { pose }); if (state === 'later') await new Promise((r) => setTimeout(r, 25)); }
  if (state !== 'drawn') throw new Error('This browser cannot draw the example picture. Use one of your own.');
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the example picture.'))), 'image/jpeg', 0.92));
}
