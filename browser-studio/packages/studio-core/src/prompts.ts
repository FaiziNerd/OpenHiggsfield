/** Prompt order and exports from asjad3's pull request 7 to imagine-art/OpenHiggsfield; film setup and moves were added. */
import { MOVES, moveId, SETUP, setupOption, type SetupKey } from '@openhiggsfield/catalog';
import type { Look, Project, Shot } from '@openhiggsfield/contracts';
import { guidedPrompt, shotDrawing } from './drawing.ts';
import { actingNotes } from './direction.ts';

const sentence = (text: string) => { const t = text.trim(); return !t ? '' : /[.!?…]["'”’)]?$/.test(t) ? t : `${t}.`; };
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export function cameraWords({ move, speed }: Pick<Shot, 'move' | 'speed'>): string { const words = MOVES.find((m) => m.id === moveId(move))?.prompt ?? move; return moveId(move) === 'static' || speed === 1 ? words : `${speed < 1 ? 'slowly' : 'fast'}, ${words}`; }
/** The chosen film setup in words. */
export const lookWords = (setup: Partial<Look>) => (Object.keys(SETUP) as SetupKey[]).flatMap((key) => { const o = setup[key] ? setupOption(key, setup[key]) : undefined; return o?.prompt ? [sentence(o.prompt)] : []; }).map(capital).join(' ');
/** One prompt that stands on its own, so each shot carries the same characters and light. */
export function buildPrompt(project: Project, shot: Shot, still = false): string {
  const cast = project.characters.filter((c) => shot.characterIds.includes(c.id)).map((c) => sentence([c.name, c.description, c.wardrobe && `wearing ${c.wardrobe}`].filter(Boolean).join(', ')));
  const acting = still ? '' : actingNotes(project, shot);
  return guidedPrompt([sentence(`${shot.framing} shot`), sentence(shot.action), ...cast, acting && `Acting: ${acting}`, still ? '' : sentence(`Camera: ${cameraWords(shot)}`), lookWords(project.setup), sentence(project.look)].filter(Boolean).map((s) => capital(s as string)).join(' '), [shotDrawing(shot)]);
}
function cell(value: string | number): string { let text = String(value); /* Spreadsheets run cells that start like a formula. */ if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
export const toCsv = (p: Project) => [['Shot', 'Title', 'Seconds', 'Framing', 'Move', 'Speed', 'Action', 'Prompt'], ...p.shots.map((s, i) => [i + 1, s.title, s.durationSec, s.framing, s.move, s.speed, s.action, buildPrompt(p, s)])].map((row) => row.map(cell).join(',')).join('\r\n');
export const toMarkdown = (p: Project) => [`# ${p.title}\n`, ...p.shots.map((s, i) => `## ${String(i + 1).padStart(2, '0')} ${s.title} (${s.durationSec} s)\n\n${buildPrompt(p, s)}\n`)].join('\n');
