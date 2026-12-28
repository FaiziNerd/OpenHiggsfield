import { PlainError, type ChatMessage } from '@openhiggsfield/contracts';
import { enqueue, listJobs, live, nextJob, sources, stopJob, workNext, type AgentJob, type Talk } from '@openhiggsfield/studio-core';
import { RULES, TOOLS } from './agent-tools.ts';
import { chat, talkers } from './studio.ts';

export const jobs = live<AgentJob[]>([]);
export const queueError = live('');
export const labels: Record<string, string> = { make_image: 'Making a picture', make_video: 'Making a clip', make_storyboard: 'Writing the shot list', save_element: 'Saving an element', list_models: 'Looking at your models', find_ideas: 'Looking for ideas' };
export function oldChat(): Talk {
  try { const value = JSON.parse(localStorage.getItem('openhiggsfield.agent.talk') ?? 'null'); if (Array.isArray(value?.items) && Array.isArray(value.messages)) return value; } catch { /* No saved chat. */ }
  return { items: [], messages: [] };
}

export async function runAgent(job: AgentJob, previous: ChatMessage[], save: (talk: Talk) => Promise<void>, signal: AbortSignal) {
  const turn: Talk = { messages: [{ role: 'user', content: job.text }], items: [] };
  const history = job.thread === 'first' ? [...oldChat().messages, ...previous] : previous;
  for (let round = 0; round < 12; round++) {
    signal.throwIfAborted();
    const source = talkers()[0]; if (!source) throw new Error('Connect a text model under Sources.');
    const account = sources.get()[source.id];
    signal.throwIfAborted();
    if (source !== talkers()[0] || account !== sources.get()[source.id]) throw new Error('The text source changed. Check Sources.');
    const messages = [...history, ...turn.messages].slice(-40); while (messages[0]?.role === 'tool') messages.shift();
    const answer = await chat([{ role: 'system', content: RULES }, ...messages], TOOLS.map(({ name, description, parameters }) => ({ name, description, parameters })), signal)
      .catch((e: unknown) => { throw e instanceof PlainError ? e : new Error('The text request failed. Check Sources before trying again.'); });
    signal.throwIfAborted(); turn.messages.push(answer);
    if (answer.content.trim()) turn.items.push({ kind: 'answer', text: answer.content.trim() });
    await save(turn);
    if (!answer.tool_calls?.length) {
      if (!answer.content.trim() && !turn.items.length) throw new Error('The model sent no answer.');
      return;
    }
    for (const call of answer.tool_calls) {
      signal.throwIfAborted();
      const tool = TOOLS.find((t) => t.name === call.function.name); if (!tool) throw new Error('The model asked for an unknown tool.');
      let args: Record<string, string>;
      try { args = Object.fromEntries(Object.entries(JSON.parse(call.function.arguments || '{}')).map(([k, v]) => [k, String(v ?? '')])); }
      catch { throw new Error('The model sent unreadable tool settings.'); }
      const words = labels[tool.name] ?? tool.name;
      turn.items.push({ kind: 'tool', words }); await save(turn); signal.throwIfAborted();
      const done = await tool.run(args, signal); signal.throwIfAborted();
      turn.items[turn.items.length - 1] = { kind: 'tool', words, done };
      turn.messages.push({ role: 'tool', tool_call_id: call.id, content: done.text }); await save(turn);
    }
  }
  throw new Error('Stopped after 12 steps. Check the results.');
}

let channel: BroadcastChannel | undefined;
let active: { id: string; control: AbortController } | undefined;
let checking = false;
const problem = () => queueError.set('Could not save the queue. Check browser storage and reload.');
async function refresh() {
  const all = await listJobs(); jobs.set(all);
  if (active && !all.some((j) => j.id === active?.id && j.status === 'running')) active.control.abort();
}
const changed = () => { channel?.postMessage('changed'); void refresh().catch(problem); };
export async function queueRequest(text: string, thread: string, startAt?: number) {
  try { await enqueue(text, thread, startAt); changed(); void tick(); return true; }
  catch { problem(); return false; }
}
export async function stopRequest(id: string) {
  if (active?.id === id) active.control.abort(new Error('Stopped. Work already sent may still cost money.'));
  try { await stopJob(id); changed(); } catch { problem(); }
}
async function tick() {
  if (checking || queueError.get()) return;
  checking = true;
  try {
    await navigator.locks.request('openhiggsfield.agent', { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await workNext(Date.now(), async (job, previous, save) => {
        const control = new AbortController(); active = { id: job.id, control };
        try { await runAgent(job, previous, save, control.signal); } finally { active = undefined; }
      }, changed);
    });
  } catch { problem(); } finally { checking = false; }
}
export async function startQueue() {
  if (!navigator.locks) { queueError.set('This browser cannot run the queue. Use localhost or HTTPS.'); return; }
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('openhiggsfield.agent'); channel.onmessage = () => void refresh().catch(problem);
  }
  try { await refresh(); } catch { problem(); return; }
  void tick();
  window.setInterval(() => {
    const all = jobs.get();
    if (!channel) void refresh().catch(problem);
    if (nextJob(all, Date.now()) || all.some((j) => j.status === 'running')) void tick();
  }, 1000);
}
