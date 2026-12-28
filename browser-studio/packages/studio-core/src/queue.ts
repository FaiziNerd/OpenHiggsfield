import type { ChatMessage } from '@openhiggsfield/contracts';
import { changeRow, readAll, write } from './database.ts';
import { newId } from './store.ts';

export interface ToolResult { text: string; creation?: string; link?: { name: string; href: string } }
export type AgentItem = { kind: 'user' | 'answer' | 'bad'; text: string } | { kind: 'tool'; words: string; done?: ToolResult };
export interface Talk { items: AgentItem[]; messages: ChatMessage[] }
export interface AgentJob extends Talk {
  id: string; thread: string; text: string; createdAt: number; startAt: number;
  status: 'waiting' | 'running' | 'finished' | 'failed'; error?: string;
}
export async function enqueue(text: string, thread: string, startAt = Date.now()) {
  if (!text.trim() || !Number.isFinite(startAt)) throw new Error('Check the request and start time.');
  const job: AgentJob = { id: newId('agent'), thread, text: text.trim(), createdAt: Date.now(), startAt, status: 'waiting', items: [], messages: [] };
  await write('agentJobs', job); return job;
}
export const listJobs = async () => (await readAll<AgentJob>('agentJobs')).sort((a, b) => a.createdAt - b.createdAt);
const update = (id: string, status: AgentJob['status'], patch: Partial<AgentJob>) =>
  changeRow<AgentJob>('agentJobs', id, (old) => old.status === status ? { ...old, ...patch } : undefined);
export const stopJob = (id: string) => changeRow<AgentJob>('agentJobs', id, (j) => {
  if (j.status !== 'waiting' && j.status !== 'running') return;
  return { ...j, status: 'failed', error: j.status === 'waiting' ? 'Stopped.' : 'Stopped. Work already sent may still cost money.' };
});
export const nextJob = (all: AgentJob[], now: number) => all.filter((j) => j.status === 'waiting' && j.startAt <= now).sort((a, b) => a.startAt - b.startAt)[0];

type Worker = (job: AgentJob, previous: ChatMessage[], save: (talk: Talk) => Promise<void>) => Promise<void>;
/** Called only while holding the queue's exclusive Web Lock. Any old running row lost its worker. */
export async function workNext(now: number, work: Worker, changed: () => void) {
  const all = await listJobs();
  for (const old of all) if (old.status === 'running') {
    await update(old.id, 'running', { status: 'failed', error: 'The tab closed during this job. Check the library. No step was repeated.' }); changed();
  }
  const next = nextJob(all, now); if (!next) return;
  // Wait for the transaction to commit before any paid work. A failed claim never starts a request.
  const job = await update(next.id, 'waiting', { status: 'running' }); if (!job) return;
  changed();
  const previous = all.filter((j) => j.thread === job.thread && j.status === 'finished').flatMap((j) => j.messages);
  try {
    await work(job, previous, async ({ items, messages }) => {
      if (!await update(job.id, 'running', { items, messages })) throw new Error('Stopped.');
      changed();
    });
    await update(job.id, 'running', { status: 'finished' });
  } catch (e) {
    await update(job.id, 'running', { status: 'failed', error: e instanceof Error ? e.message : 'The request failed.' });
  }
  changed();
}
