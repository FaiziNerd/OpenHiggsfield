import type { Framing, Project, Shot } from "../../core/model.ts";

/** Bearings are degrees seen from above: 0 is the front of the set, 90 is to the right of it, 180 is the back. */
export interface Light {
  name: string;
  bearing: number;
  /** Degrees above eye level. */
  height: number;
  /** Brightness in stops. 0 is the reference level. */
  stops: number;
  kelvin: number;
}
export interface Rig {
  lights: Light[];
  /** Even light from everywhere, in stops. */
  ambient: number;
}
export interface View {
  camera: number;
  facing: number;
}
export type Vec = [x: number, y: number, z: number];

export const MAX_LIGHTS = 6;
export const LIMITS = { bearing: [-180, 180], height: [-40, 85], stops: [-6, 2], kelvin: [1800, 10000], ambient: [-8, 0] } as const;

const light = (name: string, bearing: number, height: number, stops: number, kelvin: number): Light => ({ name, bearing, height, stops, kelvin });
export const PRESETS: Record<string, Rig> = {
  "Three-point": { ambient: -5, lights: [light("Key", -45, 35, 0, 5600), light("Fill", 50, 10, -2, 5600), light("Back light", 160, 45, -0.5, 5600)] },
  "Low sun": { ambient: -3, lights: [light("Sun", -120, 12, 1, 3200), light("Sky", 40, 60, -2.5, 7500)] },
  "Moonlit window": { ambient: -6, lights: [light("Window", 80, 30, -1, 7500), light("Lamp", -110, 0, -2, 2700)] },
  "Single hard source": { ambient: -7, lights: [light("Key", -75, 40, 0, 4300)] },
};
export const DEFAULT_RIG = PRESETS["Three-point"]!;

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const within = (value: unknown, [low, high]: readonly [number, number], fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;

/** Wraps any angle to the range from -180 up to, but not including, 180. */
export const turn = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

export function readRig(value: unknown): Rig | undefined {
  const raw = record(value);
  if (!Array.isArray(raw.lights)) return undefined;
  return {
    ambient: within(raw.ambient, LIMITS.ambient, -5),
    lights: raw.lights.slice(0, MAX_LIGHTS).map(record).map((l, i) => ({
      name: typeof l.name === "string" ? l.name.slice(0, 60) : `Light ${i + 1}`,
      bearing: within(l.bearing, LIMITS.bearing, 0),
      height: within(l.height, LIMITS.height, 20),
      stops: within(l.stops, LIMITS.stops, 0),
      kelvin: within(l.kelvin, LIMITS.kelvin, 5600),
    })),
  };
}

/** A shot that has no saved view starts from its Coverage setup, which uses the same bearings. */
export function readView(shot: Shot): View {
  const saved = record(shot.extras.light);
  const coverage = record(shot.extras.coverage);
  const target = within(coverage.target, [-1, 1], 0);
  return {
    camera: within(saved.camera, LIMITS.bearing, within(coverage.angle, LIMITS.bearing, 0)),
    facing: within(saved.facing, LIMITS.bearing, target < 0 ? 90 : target > 0 ? -90 : 0),
  };
}

/** The setup in force at a shot: its own, or the closest earlier one, or the one the project starts with. */
export function rigAt(project: Project, index: number): { rig: Rig; owner?: string } {
  for (let i = index; i >= 0; i--) {
    const rig = readRig(record(project.shots[i]?.extras.light).rig);
    if (rig) return { rig, owner: project.shots[i]!.id };
  }
  return { rig: readRig(record(project.extras.light).rig) ?? DEFAULT_RIG };
}

export function patchShot(project: Project, id: string, patch: Record<string, unknown>): Project {
  return { ...project, shots: project.shots.map((s) => (s.id === id ? { ...s, extras: { ...s.extras, light: { ...record(s.extras.light), ...patch } } } : s)) };
}

/** Saves a change to the setup the shot uses, wherever that setup began. */
export function saveRig(project: Project, index: number, rig: Rig): Project {
  const { owner } = rigAt(project, index);
  if (owner) return patchShot(project, owner, { rig });
  return { ...project, extras: { ...project.extras, light: { ...record(project.extras.light), rig } } };
}

export const ownsRig = (shot: Shot) => Boolean(readRig(record(shot.extras.light).rig));

const radians = (degrees: number) => (degrees * Math.PI) / 180;
export function direction(bearing: number, height: number): Vec {
  const flat = Math.cos(radians(height));
  return [flat * Math.sin(radians(bearing)), Math.sin(radians(height)), flat * Math.cos(radians(bearing))];
}
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export interface Reading {
  /** Average brightness of the half of a round subject the camera sees, in stops. */
  level: number;
  /** Positive when frame left is brighter, in stops. */
  left: number;
}

/** Measures light on a matte ball in the subject's place, as the camera sees it. */
export function measure(rig: Rig, camera: number): Reading {
  const toward = direction(camera, 0);
  const right = direction(camera + 90, 0);
  const lights = rig.lights.map((l) => ({ from: direction(l.bearing, l.height), power: 2 ** l.stops }));
  const base = 2 ** rig.ambient;
  const steps = 24;
  const halves = [0, 0];
  let samples = 0;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const x = ((i + 0.5) / steps) * 2 - 1;
      const y = ((j + 0.5) / steps) * 2 - 1;
      const depth = 1 - x * x - y * y;
      if (depth <= 0) continue;
      const z = Math.sqrt(depth);
      const normal: Vec = [right[0] * x + toward[0] * z, y, right[2] * x + toward[2] * z];
      halves[x < 0 ? 0 : 1]! += lights.reduce((sum, l) => sum + l.power * Math.max(0, dot(normal, l.from)), base);
      samples++;
    }
  }
  return { level: Math.log2((halves[0]! + halves[1]!) / samples), left: Math.log2(halves[0]! / halves[1]!) };
}

export function side(bearing: number, camera: number): string {
  const angle = turn(bearing - camera);
  const hand = angle < 0 ? "left" : "right";
  const size = Math.abs(angle);
  if (size < 15) return "from the camera's direction";
  if (size < 60) return `from front ${hand}`;
  if (size <= 120) return `from frame ${hand}`;
  return size <= 165 ? `from behind the subject, frame ${hand}` : "from directly behind the subject";
}

const heightWords = (h: number) => (h < -8 ? "below eye level" : h < 15 ? "at eye level" : h < 60 ? "above eye level" : "almost overhead");
const colourWords = (k: number) => (k < 3000 ? "very warm" : k < 4500 ? "warm" : k <= 6000 ? "neutral" : "cool");
const facingWords = (angle: number) => {
  const size = Math.abs(angle);
  const hand = angle < 0 ? "left" : "right";
  return size < 15 ? "the camera" : size < 60 ? `slightly frame ${hand}` : size <= 120 ? `frame ${hand}` : "away from the camera";
};
const round = (n: number) => String(Number(n.toFixed(1)));
const stops = (n: number) => `${round(n)} ${round(n) === "1" ? "stop" : "stops"}`;

/** One line for the shot's prompt. Everything is described from this shot's camera. */
export function describe(rig: Rig, view: View): string {
  const lights = [...rig.lights].sort((a, b) => b.stops - a.stops);
  const main = lights[0];
  if (!main) return "Light: soft and even from every direction, with no clear source.";
  const parts = lights.map((l) => {
    const under = main.stops - l.stops;
    const name = l.name.replace(/\s+/g, " ").trim() || "Light";
    return `${name} ${side(l.bearing, view.camera)}, ${heightWords(l.height)}, ${colourWords(l.kelvin)} ${Math.round(l.kelvin)} K${under >= 0.05 ? `, ${stops(under)} dimmer` : ""}`;
  });
  const { left } = measure(rig, view.camera);
  const contrast = Math.abs(left) < 0.3 ? "Both sides of the subject are about equally bright" : `Frame ${left > 0 ? "left" : "right"} side of the subject is ${stops(Math.abs(left))} brighter`;
  return `Light: ${parts.join("; ")}. ${contrast}. The subject faces ${facingWords(turn(view.facing - view.camera))}.`;
}

const FIELD: Record<Framing, number> = { wide: 65, medium: 40, "close-up": 25, insert: 20 };

/** Lights close enough to the middle of the picture to appear in it or flare the lens. */
export function inFrame(rig: Rig, view: View, framing: Framing): Light[] {
  return rig.lights.filter((l) => {
    const across = Math.abs(turn(l.bearing - view.camera - 180));
    return across < FIELD[framing] / 2 && Math.abs(l.height) < (FIELD[framing] * 9) / 32;
  });
}

export interface Note {
  warn: boolean;
  text: string;
}

/** What happens to the light at the cut into a shot. */
export function cutNotes(project: Project, index: number): Note[] {
  const shot = project.shots[index]!;
  const view = readView(shot);
  const { rig, owner } = rigAt(project, index);
  const notes: Note[] = inFrame(rig, view, shot.framing).map((l) => ({ warn: true, text: `${l.name || "A light"} is in the picture or may flare.` }));
  const before = project.shots[index - 1];
  if (!before) return notes;
  if (owner === shot.id) return [...notes, { warn: false, text: "A new light setup starts here." }];
  const now = measure(rig, view.camera);
  const then = measure(rig, readView(before).camera);
  const change = now.level - then.level;
  if (Math.abs(change) >= 1) notes.push({ warn: true, text: `The subject is ${stops(Math.abs(change))} ${change > 0 ? "brighter" : "darker"} than in shot ${index}.` });
  if (now.left * then.left < 0 && Math.min(Math.abs(now.left), Math.abs(then.left)) >= 0.5)
    notes.push({ warn: false, text: `The bright side moves to frame ${now.left > 0 ? "left" : "right"}. That is correct for this camera, so keep it in the prompt.` });
  return notes;
}

const SHAPE = /^Light: .+(The subject faces [^.]+|with no clear source)\.$/;
/** The light line in the action. A duplicated shot keeps the text but not the saved copy, so the wording is checked too. */
function lineIn(shot: Shot): string | undefined {
  const lines = shot.action.split("\n");
  const saved = record(shot.extras.light).line;
  return lines.find((l) => l !== "" && l === saved) ?? lines.find((l) => SHAPE.test(l));
}

export function lineState(project: Project, index: number): "none" | "current" | "old" {
  const shot = project.shots[index]!;
  const line = lineIn(shot);
  if (!line) return "none";
  return line === describe(rigAt(project, index).rig, readView(shot)) ? "current" : "old";
}

/** Puts the light line in each action. A line written earlier is replaced; other text is left alone. */
export function writeLines(project: Project, ids: string[]): Project {
  return project.shots.reduce((next, shot, i) => {
    if (!ids.includes(shot.id)) return next;
    const line = describe(rigAt(project, i).rig, readView(shot));
    const old = lineIn(shot);
    const action = old
      ? shot.action.split("\n").map((l) => (l === old ? line : l)).join("\n")
      : [shot.action.trimEnd(), line].filter(Boolean).join("\n");
    const saved = patchShot(next, shot.id, { line });
    return { ...saved, shots: saved.shots.map((s) => (s.id === shot.id ? { ...s, action } : s)) };
  }, project);
}
