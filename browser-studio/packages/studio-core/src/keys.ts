/** Where the user's keys live: this tab only, unless they ask to be remembered. They are never sent anywhere but to the service itself. */
import { live } from './store.ts';
export interface Source { key: string; url: string; on: boolean; remember: boolean; /** Text model for the agent. */ chat?: string }
const NAME = 'openhiggsfield.sources';
type Sources = Record<string, Source>;
const box = (kind: 'local' | 'session') => { try { return kind === 'local' ? globalThis.localStorage : globalThis.sessionStorage; } catch { return undefined; } };
function read(): Sources { const all: Sources = {}; for (const kind of ['local', 'session'] as const) { try { const saved = JSON.parse(box(kind)?.getItem(NAME) ?? '{}') as Sources; for (const [id, s] of Object.entries(saved)) if (s && typeof s === 'object') all[id] = { key: String(s.key ?? ''), url: String(s.url ?? ''), on: Boolean(s.on), remember: kind === 'local', ...(s.chat ? { chat: String(s.chat) } : {}) }; } catch { /* Unreadable settings are treated as none. */ } } return all; }
export const sources = live<Sources>(read());
export function saveSource(id: string, source: Source | undefined) {
  sources.set((now) => { const next = { ...now }; if (source) next[id] = source; else delete next[id]; return next; });
  const split = (remember: boolean) => JSON.stringify(Object.fromEntries(Object.entries(sources.get()).filter(([id, s]) => id !== 'device' && s.remember === remember)));
  try { box('local')?.setItem(NAME, split(true)); box('session')?.setItem(NAME, split(false)); } catch { /* Storage is blocked: the key still works until the tab closes. */ }
}
