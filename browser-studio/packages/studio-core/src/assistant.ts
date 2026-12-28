import { MOVES } from '@openhiggsfield/catalog';
import { FRAMINGS, type Creation, type Framing, type Project, type Shot } from '@openhiggsfield/contracts';
import { sources } from './keys.ts';
import { creations, projects } from './library.ts';
import { breakdown, editShot, newProject } from './project.ts';

export interface ToolArgs {
  projectId?: string; shotId?: string; action?: string; durationSec?: number; framing?: Framing; move?: string;
  id?: string; title?: string; scene?: string; look?: string; aspect?: string; offset?: number; kind?: string;
  jobId?: string; model?: string; provider?: string; from?: string; seconds?: number; prompt?: string;
}
interface Studio {
  models(): { id: string; name: string; provider: string; kind: string }[];
  make(kind: 'image' | 'video', args: ToolArgs): Promise<{ jobId: string } | { error: string }>;
  open(kind: 'project' | 'creation', id: string): void;
}

const info = ({ id, title, aspect, updatedAt, shots }: Project) => ({ id, title, aspect, updatedAt, shotCount: shots.length });
const item = ({ id, kind, prompt, modelName, status, createdAt }: Creation) => ({ id, kind, prompt: prompt.slice(0, 512), modelName, status, createdAt });
const shot = ({ id, title, action, durationSec, framing, move, speed, characterIds }: Shot) => ({ id, title, action, durationSec, framing, move, speed, characterIds });
const failure = (text: string) => ({ text, isError: true });
/** Send only public fields. Never serialize a provider, job handle, imported extras or exception. */
function answer(value: unknown) {
  const text = JSON.stringify(value, (_, v: unknown) => {
    if (typeof v !== 'string') return v;
    for (const s of Object.values(sources.get())) if (s.key && v.includes(s.key)) return '[redacted]';
    return v;
  });
  return { text, isError: false };
}
export async function studioTool(name: string, a: ToolArgs, studio: Studio) {
  const at = a.offset ?? 0;
  const page = <T,>(rows: T[], size = 50) => ({ items: rows.slice(at, at + size), ...(at + size < rows.length ? { nextOffset: at + size } : {}) });
  try {
    switch (name) {
      case 'list_projects': return answer(page(projects.items.get().map(info)));
      case 'create_project': {
        const shots = breakdown(a.scene ?? ''); if (!shots.length || !a.title?.trim()) return failure('Write a title and a scene with an action.');
        const p = newProject({ title: a.title, shots, look: a.look ?? '', aspect: a.aspect ?? '16:9' });
        await projects.save(p); return answer(info(p));
      }
      case 'read_project':
      case 'change_shot': {
        const p = projects.find(a.projectId ?? ''); if (!p) return failure('Project not found.');
        if (name === 'read_project') return answer({ ...info(p), look: p.look, characters: p.characters.map(({ id, name, description, wardrobe }) => ({ id, name, description, wardrobe })), shots: page(p.shots.map(shot), 8) });
        const s = p.shots.find((x) => x.id === a.shotId); if (!s) return failure('Shot not found.');
        const { title, action, framing, move, durationSec } = a;
        if (move !== undefined && !MOVES.some((m) => m.id === move)) return failure('Unknown camera move.');
        if (framing !== undefined && !FRAMINGS.includes(framing)) return failure('Unknown framing.');
        if (durationSec !== undefined && !(durationSec >= 1 && durationSec <= 60)) return failure('Use 1 to 60 seconds.');
        const patch = Object.fromEntries(Object.entries({ title, action, framing, move, durationSec }).filter(([, v]) => v !== undefined));
        if (!Object.keys(patch).length) return failure('Give at least one shot change.');
        await projects.save({ ...editShot(p, s.id, patch), updatedAt: Date.now() }); return answer(shot({ ...s, ...patch }));
      }
      case 'list_library': return answer(page(creations.items.get().map(item)));
      case 'list_models': return answer(page(studio.models().filter((m) => !a.kind || a.kind === m.kind).map(({ id, name, provider, kind }) => ({ id, name, provider, kind }))));
      case 'check_job': {
        const c = creations.find(a.jobId ?? ''); return c ? answer(item(c)) : failure('Job not found.');
      }
      case 'open': {
        const id = a.id ?? ''; const kind = projects.find(id) ? 'project' : creations.find(id)?.status === 'done' ? 'creation' : undefined;
        if (!kind) return failure('No project or finished result with that ID.');
        studio.open(kind, id); return answer({ opened: id });
      }
      case 'make_image':
      case 'make_video': {
        if (!a.prompt?.trim()) return failure('Write a prompt first.');
        const result = await studio.make(name === 'make_image' ? 'image' : 'video', a);
        return 'error' in result ? failure(result.error) : answer({ jobId: result.jobId });
      }
      default: return failure('Unknown tool.');
    }
  } catch { return failure('The page could not do that. Check the studio.'); }
}
