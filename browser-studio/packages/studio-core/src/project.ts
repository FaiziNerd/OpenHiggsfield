/**
 * The storyboard project. The model, sample, breakdown, camera words, continuity rules, takes, character edits and prompt
 * order come from asjad3's pull requests 1 to 8 to imagine-art/OpenHiggsfield (Apache-2.0) and were joined up here.
 */
import { MOVES, moveId } from '@openhiggsfield/catalog';
import { FRAMINGS, type Character, type Framing, type Look, type Project, type Shot } from '@openhiggsfield/contracts';
import { readBlocking } from './blocking.ts';
import { newId } from './store.ts';
import { countWords } from './words.ts';

export const NO_LOOK: Look = { camera: '', lens: '', focal: '', aperture: '', palette: '', lighting: '', genre: '', era: '', tempo: '' };
export const newShot = (patch: Partial<Shot> = {}): Shot => ({ id: newId('shot'), title: 'New shot', durationSec: 3, framing: 'medium', move: 'static', speed: 1, action: '', characterIds: [], extras: {}, ...patch });
export const newProject = (patch: Partial<Project> = {}): Project => ({ version: 1, id: newId('project'), title: 'Untitled film', look: '', setup: NO_LOOK, aspect: '16:9', characters: [], shots: [], updatedAt: Date.now(), extras: {}, ...patch });
export function sampleProject(): Project {
  const lead: Character = { id: 'char_engineer', name: 'The engineer', description: 'Field engineer in her thirties', wardrobe: 'Orange field jacket' };
  const shot = (patch: Partial<Shot>) => newShot({ characterIds: [lead.id], ...patch });
  return newProject({ title: 'The Signal', look: 'Blue evening light on a black sand beach', characters: [lead], shots: [
    shot({ title: 'Wide', durationSec: 4, framing: 'wide', move: 'tracking', action: 'She walks along the black sand toward the dish.' }),
    shot({ title: 'Close-up', durationSec: 3, framing: 'close-up', move: 'dolly-in', action: 'She stops and looks up as the static breaks.' }),
    shot({ title: 'Insert', durationSec: 3, framing: 'insert', move: 'handheld', speed: 0.5, action: 'The dial lights up. A voice says, “Turn back.”', characterIds: [] }),
  ] });
}

const text = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback); const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const list = (v: unknown) => (Array.isArray(v) ? v.map(record) : []); const within = (v: unknown, low: number, high: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback);
const optional = (key: 'imageId' | 'videoId' | 'guideId', v: unknown) => (typeof v === 'string' ? { [key]: v } : {});
/** Turns stored or imported data into a safe project. Opens files made by the earlier pull requests too. */
export function normalizeProject(input: unknown): Project {
  const raw = record(input); if (raw.version !== 1 || !Array.isArray(raw.shots)) throw new Error('That is not an OpenHiggsfield project.');
  const setup = record(raw.setup); const has = new Set(MOVES.map((m) => m.id));
  return {
    version: 1, id: text(raw.id) || newId('project'), title: text(raw.title, 'Untitled'), look: text(raw.look), setup: Object.fromEntries(Object.keys(NO_LOOK).map((k) => [k, text(setup[k])])) as unknown as Look, aspect: text(raw.aspect, '16:9'), updatedAt: within(raw.updatedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    characters: list(raw.characters).map((c) => ({ id: text(c.id) || newId('char'), name: text(c.name), description: text(c.description), wardrobe: text(c.wardrobe), ...optional('imageId', c.imageId) })),
    shots: list(raw.shots).map((s) => ({ id: text(s.id) || newId('shot'), title: text(s.title, 'Shot'), durationSec: within(s.durationSec, 1, 60, 3), framing: FRAMINGS.includes(s.framing as Framing) ? (s.framing as Framing) : 'medium', move: has.has(moveId(text(s.move))) ? moveId(text(s.move)) : 'static', speed: within(s.speed, 0.25, 2, 1), action: text(s.action), characterIds: Array.isArray(s.characterIds) ? s.characterIds.filter((id) => typeof id === 'string') : [], ...optional('imageId', s.imageId), ...optional('videoId', s.videoId), ...optional('guideId', s.guideId), ...readBlocking(s.blocking), extras: record(s.extras) })),
    extras: record(raw.extras),
  };
}

// Breakdown: a written scene becomes a first shot list, with plain word rules and no model.
const first = <T,>(line: string, rules: [RegExp, T][], fallback: T): T => rules.find(([rule]) => rule.test(line))?.[1] ?? fallback;
const FRAME_RULES: [RegExp, Framing][] = [[/\b(close on|face|eyes?|lips|tears?|profile|expression|looks up|stares?)\b/i, 'close-up'], [/\b(dial|radio|phone|screen|letter|key|hands?|fingers?|button|clock|note)\b/i, 'insert'], [/\b(walks?|runs?|drives?|horizon|beach|city|desert|forest|mountains?|sky|field|valley|street|ocean|sea)\b/i, 'wide']];
const MOVE_RULES: [RegExp, string][] = [[/\b(walks?|runs?|follows?|chases?|drives?|rides?)\b/i, 'tracking'], [/\b(looks?|stares?|realis?zes?|notices?|hears?|turns?)\b/i, 'dolly-in'], [/\b(leaves?|alone|empty|vast|behind)\b/i, 'dolly-out'], [/\b(shakes?|crash(es)?|panics?|flickers?|trembles?)\b/i, 'handheld']];
/** A title belongs to the name after it, so its full stop does not end a sentence. */
const TITLE = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sgt|Lt|Capt|Gen|Col|Rev)\.\s*$/;
export const sentences = (scene: string) => scene.split(/\n+/).flatMap((line) => {
  const found: string[] = [];
  let open = false;
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(line)) {
    if (open) found.push(found.pop() + segment);
    else found.push(segment);
    open = TITLE.test(segment);
  }
  return found.map((s) => s.trim());
}).filter((s) => /[\p{L}\p{N}]/u.test(s));
const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Scripts that write words, or the endings of names, without a space between them. */
const JOINED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
function names(sentence: string, name: string) {
  if (name.length < 2) return false;
  if (JOINED.test(name)) return sentence.includes(name);
  // Two letters such as "Al" or "Jo" are a name only with their capital.
  return new RegExp(`(?<![\\p{L}\\p{M}])${literal(name)}(?![\\p{L}\\p{M}])`, name.length > 2 ? 'iu' : 'u').test(sentence);
}
const mentioned = (sentence: string, cast: Character[]) => cast.filter(({ name }) => {
  const full = name.trim(); const last = full.split(/\s+/).pop()!;
  return names(sentence, full) || (last.length > 2 || JOINED.test(last)) && names(sentence, last);
}).map((c) => c.id);
/** Script headings such as "INT. KITCHEN - NIGHT" say where the next lines happen. They are not a shot. */
const HEADING = /^\s*(?:(?:INT|EXT)\.?\s*\/\s*(?:EXT|INT)|I\/E|INT|EXT)\b[.\s]+([^.\s].*)?$/;
export const breakdown = (scene: string, cast: Character[] = []): Shot[] => {
  let place = '';
  return scene.split(/\n+/).flatMap((line) => { const heading = HEADING.exec(line); if (heading) { place = (heading[1] ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/ [-–—]+ /g, ', ').replace(/\.$/, ''); return []; } return sentences(line).map((s) => shotFrom(s, place, cast)); });
};
const shotFrom = (sentence: string, place: string, cast: Character[]): Shot => { const framing = first(sentence, FRAME_RULES, 'medium'); return newShot({ title: framing[0]!.toUpperCase() + framing.slice(1), framing, move: first(sentence, MOVE_RULES, 'static'), durationSec: Math.min(8, Math.max(2, Math.round(countWords(sentence) / 3) + 1)), action: place ? `${sentence} Place: ${place}.` : sentence, characterIds: mentioned(sentence, cast) }); };

// Edits
export const editShot = (p: Project, id: string, patch: Partial<Shot>): Project => ({ ...p, shots: p.shots.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
export const removeShot = (p: Project, id: string): Project => ({ ...p, shots: p.shots.filter((s) => s.id !== id) });
export function moveShot(p: Project, id: string, by: number): Project { const from = p.shots.findIndex((s) => s.id === id); const to = Math.min(p.shots.length - 1, Math.max(0, from + by)); if (from < 0 || from === to) return p; const shots = [...p.shots]; shots.splice(to, 0, shots.splice(from, 1)[0]!); return { ...p, shots }; }
export const removeCharacter = (p: Project, id: string): Project => ({ ...p, characters: p.characters.filter((c) => c.id !== id), shots: p.shots.map((s) => ({ ...s, characterIds: s.characterIds.filter((other) => other !== id) })) });

// Continuity
export interface Issue { shotId?: string; message: string }
const clothing = () => /\b(black|white|grey|gray|red|orange|yellow|green|blue|purple|pink|brown|beige)\b(?:\s+[\w-]+){0,2}?\s+(jacket|coat|shirt|dress|sweater|hoodie|parka|suit|jeans|trousers|pants|skirt|boots|shoes|hat|cap|scarf|gloves|helmet|uniform|vest)\b/gi;
const pieces = (line: string) => Array.from(line.matchAll(clothing()), (m) => ({ colour: m[1]!.toLowerCase().replace('gray', 'grey'), item: m[2]!.toLowerCase() }));
export function checkContinuity(p: Project): Issue[] {
  const issues: Issue[] = [];
  for (const c of p.characters) { const shots = p.shots.filter((s) => s.characterIds.includes(c.id)); const name = c.name || 'Unnamed character'; if (!shots.length) issues.push({ message: `${name} is not cast in any shot.` }); else { if (!c.wardrobe.trim()) issues.push({ shotId: shots[0]!.id, message: `${name} has no wardrobe, so it can change between shots.` }); if (!c.imageId) issues.push({ shotId: shots[0]!.id, message: `${name} has no reference image.` }); } }
  p.shots.forEach((shot, i) => {
    const flag = (message: string) => issues.push({ shotId: shot.id, message: `Shot ${i + 1}: ${message}` }); const before = p.shots[i - 1];
    if (!shot.action.trim()) flag('no action is written.'); if (!shot.imageId && !shot.guideId && !shot.videoId) flag('no picture yet.');
    if (shot.durationSec <= 2 && shot.speed >= 1.5 && shot.move !== 'static') flag(`a fast ${moveName(shot.move)} in ${shot.durationSec} s may be hard to read.`);
    if (before && before.framing === shot.framing && before.move === shot.move) flag(`same framing and move as shot ${i}, so the cut may look like a jump.`);
    const worn = p.characters.filter((c) => shot.characterIds.includes(c.id)).flatMap((c) => pieces(c.wardrobe));
    for (const { colour, item } of pieces(shot.action)) { const same = worn.filter((w) => w.item === item); if (same.length && !same.some((w) => w.colour === colour)) flag(`The action says ${colour} ${item}, but the wardrobe says ${same[0]!.colour} ${item}.`); }
  });
  return issues;
}

// Takes
const KEPT = ['durationSec', 'framing', 'move', 'speed', 'action', 'imageId', 'videoId', 'guideId', 'blocking'] as const; type Setup = Pick<Shot, (typeof KEPT)[number]>;
export interface Take extends Setup { id: string; label: string }
export const takesOf = (shot: Shot): Take[] => (Array.isArray(shot.extras.takes) ? (shot.extras.takes as Take[]) : []); const setupOf = (s: Setup) => Object.fromEntries(KEPT.map((k) => [k, s[k]])) as unknown as Setup;
export const savedAs = (shot: Shot) => takesOf(shot).find((take) => KEPT.every((k) =>
  k === 'blocking' ? JSON.stringify(readBlocking(take.blocking)) === JSON.stringify(readBlocking(shot.blocking)) : take[k] === shot[k]));
export function saveTake(shot: Shot): Shot { if (savedAs(shot)) return shot; const takes = takesOf(shot); const n = 1 + Math.max(0, ...takes.map((t) => Number(/\d+$/.exec(t.label)?.[0] ?? 0))); return { ...shot, extras: { ...shot.extras, takes: [...takes, { id: newId('take'), label: `Take ${n}`, ...setupOf(shot) }] } }; }
/** Puts a take back on the shot, first saving what is there now, so nothing is lost. */
export function useTake(shot: Shot, id: string): Shot {
  const kept = saveTake(shot);
  const take = takesOf(kept).find(t => t.id === id);
  return take ? { ...kept, ...setupOf(take), blocking: readBlocking(take.blocking).blocking } : shot;
}

/** Record successful renders and imports together with the state they replaced. */
export function recordTake(project: Project, id: string, patch: Partial<Shot>): Project {
  return { ...project, shots: project.shots.map(s => {
    if (s.id !== id) return s;
    const prior = s.imageId || s.videoId || s.guideId ? saveTake(s) : s;
    return saveTake({ ...prior, ...patch });
  }) };
}

export const moveName = (id: string) => MOVES.find((m) => m.id === moveId(id))?.name ?? id;
/** Which shot is on screen, or null once the film is over. */
export function positionAt(durations: number[], seconds: number) { let start = 0; for (const [index, d] of durations.entries()) { if (seconds < start + d) return { index, local: Math.max(0, seconds - start), progress: Math.max(0, seconds - start) / d }; start += d; } return null; }
