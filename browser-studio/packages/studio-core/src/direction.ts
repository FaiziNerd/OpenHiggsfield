/** Acting notes and camera coverage, by AtomNetw0rk: pull requests 12 and 14 to imagine-art/OpenHiggsfield (Apache-2.0). */
import type { Framing, Project, Shot } from '@openhiggsfield/contracts';
import { newShot } from './project.ts';

export const MOODS = {
  resolve: ['Resolve', '#b4e593', 'steady the gaze and square the shoulders'], relief: ['Relief', '#67d7c5', 'exhale and let the shoulders drop'], doubt: ['Doubt', '#a99afa', 'pause and glance aside before answering'], alarm: ['Alarm', '#ff947a', 'catch a breath and pull back'],
  delight: ['Delight', '#ffd16f', 'let a smile reach the eyes'], grief: ['Grief', '#88b4fa', 'lower the gaze and hold the breath'], anger: ['Anger', '#fa778e', 'tighten the jaw and lean forward'], curiosity: ['Curiosity', '#e1a4f5', 'tilt the head and lean closer'],
} as const;
export type Mood = keyof typeof MOODS;
export interface Cue { actor: string; at: number; mood: Mood; level: number; note: string }
export function readCues(shot: Shot): Cue[] {
  const values = shot.extras.performance; if (!Array.isArray(values)) return []; const seen = new Set<string>();
  return values.filter((c) => { if (!c || typeof c.actor !== 'string' || !Number.isInteger(c.at) || c.at < 0 || c.at > 100 || typeof c.mood !== 'string' || !Object.hasOwn(MOODS, c.mood) || typeof c.note !== 'string' || !Number.isInteger(c.level) || c.level < 1 || c.level > 100) return false; const key = JSON.stringify([c.actor, c.at]); if (seen.has(key)) return false; seen.add(key); return true; }).sort((a, b) => a.at - b.at);
}
export const putCue = (cues: Cue[], next: Cue) => [...cues.filter((c) => c.actor !== next.actor || c.at !== next.at), next].sort((a, b) => a.at - b.at);
export function actingNotes(project: Project, shot: Shot): string {
  const cast = project.characters.filter((c) => shot.characterIds.includes(c.id));
  return readCues(shot).flatMap((c) => { const member = cast.find((m) => m.id === c.actor); if (!member) return []; const [label, , behaviour] = MOODS[c.mood]; const strength = c.level < 34 ? 'subtle' : c.level < 67 ? 'clear' : 'strong'; const action = c.note.trim() || behaviour; return [`${Number(((c.at * shot.durationSec) / 100).toFixed(2))}s: ${member.name.trim() || 'Unnamed character'}, ${strength} ${label.toLowerCase()}. ${action}${/[.!?…؟]$/.test(action) ? '' : '.'}`]; }).join(' ');
}

export interface Angle { title: string; framing: Framing; angle: number; height: number; distance: number; target: number }
export const ANGLES: Angle[] = [
  { title: 'Master', framing: 'wide', angle: 0, height: 1.55, distance: 5, target: 0 }, { title: 'Two-shot', framing: 'medium', angle: 18, height: 1.5, distance: 3.3, target: 0 }, { title: 'High wide', framing: 'wide', angle: -35, height: 4, distance: 4.3, target: 0 },
  { title: 'Over B to A', framing: 'medium', angle: 69, height: 1.65, distance: 3, target: -1 }, { title: 'A reaction', framing: 'close-up', angle: 53, height: 1.58, distance: 1.35, target: -1 }, { title: 'A low', framing: 'medium', angle: 30, height: 0.65, distance: 2.1, target: -1 },
  { title: 'Over A to B', framing: 'medium', angle: -69, height: 1.65, distance: 3, target: 1 }, { title: 'B reaction', framing: 'close-up', angle: -53, height: 1.58, distance: 1.35, target: 1 }, { title: 'B low', framing: 'medium', angle: -30, height: 0.65, distance: 2.1, target: 1 },
];
const rad = (d: number) => (d * Math.PI) / 180;
/** Says when a cut jumps over the line between two people. */
export function crossing(a: number, b: number) { const side = (angle: number) => Math.cos(rad(angle)); if (Math.abs(side(a)) < 0.001 || Math.abs(side(b)) < 0.001) return 'on axis'; return side(a) * side(b) < 0 ? 'crosses axis' : 'same side'; }
/** Where a point in the scene lands in the picture, in a 240 by 135 frame. */
export function projectPoint(s: Angle, x: number, y: number, z = 0) {
  const at = { x: s.target + s.distance * Math.sin(rad(s.angle)), z: s.distance * Math.cos(rad(s.angle)) }; const a = rad(s.angle); const focus = s.framing === 'close-up' ? 1.57 : s.framing === 'wide' ? 1 : 1.32; const pitch = Math.atan2(focus - s.height, s.distance);
  const right = (x - at.x) * Math.cos(a) - (z - at.z) * Math.sin(a); const forward = -(x - at.x) * Math.sin(a) - (z - at.z) * Math.cos(a); const up = (y - s.height) * Math.cos(pitch) - forward * Math.sin(pitch); const depth = forward * Math.cos(pitch) + (y - s.height) * Math.sin(pitch); const scale = 200 / Math.max(0.01, depth);
  return { x: 120 + right * scale, y: 67.5 - up * scale, depth, scale };
}
export function addCoverage(p: Project, id: string, choices: Angle[]): Project {
  const at = p.shots.findIndex((s) => s.id === id); if (at < 0 || !choices.length) return p; const source = p.shots[at]!; const [a, b] = source.characterIds.slice(0, 2).map((c) => p.characters.find((x) => x.id === c)?.name.trim() || '');
  const extra = choices.map((s) => newShot({ title: `${source.title} · ${s.title}`, framing: s.framing, durationSec: source.durationSec, characterIds: [...source.characterIds], extras: { coverage: { ...s } }, action: [source.action, `${s.title}. A = ${a || 'stand-in'}, B = ${b || 'stand-in'}. ${crossing(0, s.angle) === 'same side' ? 'A left, B right' : 'B left, A right'}. Aim at ${s.target === 0 ? 'both' : s.target < 0 ? a || 'A' : b || 'B'}, camera ${s.angle}° from front, ${s.height} m high, ${s.distance} m back.`].filter(Boolean).join('\n') }));
  return { ...p, shots: [...p.shots.slice(0, at + 1), ...extra, ...p.shots.slice(at + 1)] };
}
