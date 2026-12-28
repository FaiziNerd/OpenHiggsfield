/** The timeline of the editing room. Only picture clips are packed. Other tracks use absolute times. */
import type { Clip, Edit, TransitionKind } from './library.ts';
import { newId } from './store.ts';
export const MIN = 0.2; const round = (v: number) => Math.round(v * 1000) / 1000;
const overlap = (c?: Clip) => c?.transition?.length ?? 0;
/** A transition belongs to an ordered pair. Consume the tail and head once.
 * On a trim the earlier overlap has priority, so three pictures never play at once. */
export function pack(clips: Clip[]): Clip[] {
  let at = 0; let incoming = 0;
  return clips.map(({ transition, ...clip }, i) => {
    const next = clips[i + 1]; const c: Clip = { ...clip, start: round(at) };
    const length = transition && next?.id === transition.to ? round(Math.min(transition.length, c.length - incoming, next.length)) : 0;
    if (transition && length > 0) c.transition = { ...transition, length };
    incoming = overlap(c); at += c.length - incoming;
    return c;
  });
}
export function transitionLimit(e: Edit, i: number) {
  const a = e.clips[i]; const b = e.clips[i + 1];
  return a && b ? Math.max(0, round(Math.min(a.length - overlap(e.clips[i - 1]), b.length - overlap(b)))) : 0;
}
export function setTransition(e: Edit, i: number, kind?: TransitionKind, length = 0.5): Edit {
  const a = e.clips[i]; const b = e.clips[i + 1]; if (!a || !b) return e;
  const transition = kind ? { kind, length: Math.min(length, transitionLimit(e, i)), to: b.id } : undefined;
  return touch({ ...e, clips: e.clips.map((c) => c === a ? { ...c, transition } : c) });
}
/** Preview and offline audio use the same linear envelope. */
export function clipVolume(e: Edit, i: number, seconds: number) {
  const c = e.clips[i]!; const t = seconds - c.start; const enter = overlap(e.clips[i - 1]); const leave = overlap(c);
  return c.volume * Math.max(0, Math.min(1, enter ? t / enter : 1, leave ? (c.length - t) / leave : 1));
}
export function lengthOf(e: Edit) {
  let length = 0;
  for (const track of [e.clips, e.sounds, e.titles, e.captions ?? []]) for (const c of track) length = Math.max(length, c.start + c.length);
  return length;
}
export const newEdit = (name = 'Untitled edit'): Edit => ({ id: newId('edit'), name, aspect: '16:9', clips: [], sounds: [], titles: [], updatedAt: Date.now() });
const touch = (e: Edit): Edit => ({ ...e, clips: pack(e.clips), updatedAt: Date.now() });
export const addClip = (e: Edit, clip: Omit<Clip, 'id' | 'start' | 'from' | 'volume'>): Edit => (clip.kind === 'audio' ? touch({ ...e, sounds: [...e.sounds, { ...clip, id: newId('clip'), start: 0, from: 0, volume: 1 }] }) : touch({ ...e, clips: [...e.clips, { ...clip, id: newId('clip'), start: 0, from: 0, volume: 1 }] }));
export function changeClip(e: Edit, id: string, patch: Partial<Clip>): Edit {
  const fix = (c: Clip): Clip => { if (c.id !== id) return c; const next = { ...c, ...patch }; const from = Math.min(Math.max(0, next.from), Math.max(0, next.full - MIN)); const room = next.kind === 'image' ? Infinity : next.full - from; return { ...next, from: round(from), length: round(Math.min(room, Math.max(MIN, next.length))), start: round(Math.max(0, next.start)), volume: Math.min(1, Math.max(0, next.volume)) }; };
  return touch({ ...e, clips: e.clips.map(fix), sounds: e.sounds.map(fix) });
}
export function splitAt(e: Edit, id: string, seconds: number): Edit {
  const cut = (list: Clip[]) => list.flatMap((c, i) => {
    const at = round(seconds - c.start); const rest = round(c.length - at);
    if (c.id !== id || at < Math.max(MIN, overlap(list[i - 1])) || rest < Math.max(MIN, overlap(c))) return [c];
    return [{ ...c, transition: undefined, length: at }, { ...c, id: newId('clip'), start: round(seconds), from: c.kind === 'image' ? 0 : round(c.from + at), length: rest }];
  });
  return touch({ ...e, clips: cut(e.clips), sounds: cut(e.sounds) });
}
export function moveClip(e: Edit, id: string, by: number): Edit { const from = e.clips.findIndex((c) => c.id === id); if (from < 0) return e; const to = Math.min(e.clips.length - 1, Math.max(0, from + by)); const clips = [...e.clips]; clips.splice(to, 0, clips.splice(from, 1)[0]!); return touch({ ...e, clips }); }
export const removeItem = (e: Edit, id: string): Edit => touch({ ...e, clips: e.clips.filter((c) => c.id !== id), sounds: e.sounds.filter((c) => c.id !== id), captions: e.captions?.filter((t) => t.id !== id), titles: e.titles.filter((t) => t.id !== id) });
export const clipAt = (e: Edit, seconds: number) => e.clips.find((c) => seconds >= c.start && seconds < c.start + c.length);
