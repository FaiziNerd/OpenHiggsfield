import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Creation, Project } from '@openhiggsfield/contracts';
import { readOne, write } from '../src/database.ts';
import { creations, enqueue, listJobs, newProject, newShot, projects, sources, stopJob, studioTool, workNext, type AgentJob, type ToolArgs } from '../src/index.ts';

const studio = {
  models: () => [{ id: 'moon', name: 'Moon', provider: 'local', kind: 'video', url: 'private' }],
  open: vi.fn(), make: vi.fn(async () => ({ jobId: 'new', done: 'private' })),
};
const run = (name: string, args: ToolArgs = {}) => studioTool(name, args, studio);
const read = async (name: string, args: ToolArgs = {}) => JSON.parse((await run(name, args)).text);
describe('studio tools', () => {
  beforeEach(() => { sources.set({}); projects.items.set([]); creations.items.set([]); vi.clearAllMocks(); });
  it('saves an actual scene, reads it, changes just one shot and opens it', async () => {
    const film = await read('create_project', { title: 'Home', scene: 'A bird flies. It lands.' });
    expect(film.shotCount).toBe(2); expect((await read('list_projects')).items).toEqual([film]);
    const projectId = film.id; const { shots } = await read('read_project', { projectId });
    const shotId = shots.items[1].id;
    const changed = await read('change_shot', { projectId, shotId, action: 'The bird sleeps.', durationSec: 6, move: 'tracking', framing: 'close-up' });
    expect(changed).toMatchObject({ id: shotId, durationSec: 6, move: 'tracking', framing: 'close-up' });
    const saved = await readOne<Project>('projects', projectId);
    expect(saved?.shots[0]).toMatchObject(shots.items[0]); expect(saved?.shots[1]?.action).toBe('The bird sleeps.');
    await run('open', { id: projectId }); expect(studio.open).toHaveBeenCalledWith('project', projectId);
    for (const patch of [{}, { move: 'wrong' }, { durationSec: 61 }, { shotId: 'missing', title: 'Other' }]) expect((await run('change_shot', { projectId, shotId, ...patch })).isError).toBe(true);
    expect(projects.find(projectId)).toEqual(saved);
    expect((await run('create_project', { title: 'empty', scene: '...' })).isError).toBe(true);
  });
  it('paginates without exposing project extras, model URLs, handles, provider errors or private source values', async () => {
    sources.set({ local: { on: true, remember: false, key: 'private', url: 'private' } });
    const p = newProject({ title: 'private', extras: { hidden: 'private' }, shots: Array.from({ length: 9 }, () => newShot({ extras: { hidden: 'private' } })) });
    projects.items.set([p]); const c: Creation = { id: 'job', kind: 'image', provider: 'local', modelName: 'Picture', model: 'm', status: 'failed', createdAt: 2, prompt: 'red', from: 'mcp', handle: { url: 'private' }, error: 'private' };
    creations.items.set([c]);
    for (const name of ['list_models', 'read_project', 'list_library', 'check_job']) {
      const result = await run(name, { projectId: p.id, jobId: c.id }); expect(result.isError).toBe(false); expect(result.text).not.toMatch(/"private"|hidden|handle|error|url/);
    }
    const first = await read('read_project', { projectId: p.id }); expect(first.shots.nextOffset).toBe(8);
    expect((await read('read_project', { projectId: p.id, offset: 8 })).shots.items).toHaveLength(1);
    expect((await read('list_models', { kind: 'image' })).items).toEqual([]);
    expect((await read('check_job', { jobId: c.id })).status).toBe('failed');
    expect((await run('open', { id: c.id })).isError).toBe(true); expect(studio.open).not.toHaveBeenCalled();
    creations.items.set([{ ...c, status: 'done' }]); await run('open', { id: c.id }); expect(studio.open).toHaveBeenCalledWith('creation', c.id);
  });
  it('returns just the job ID and hides unexpected failures', async () => {
    expect((await run('make_image')).isError).toBe(true); expect(studio.make).not.toHaveBeenCalled();
    for (const kind of ['image', 'video']) {
      expect(await read('make_' + kind, { prompt: 'test' })).toEqual({ jobId: 'new' });
      expect(studio.make).toHaveBeenCalledWith(kind, { prompt: 'test' });
    }
    studio.make.mockRejectedValueOnce(new Error('private')); const result = await run('make_video', { prompt: 'test' });
    expect(result.isError).toBe(true); expect(result.text).not.toContain('private');
  });
});

const job = (id: string) => readOne<AgentJob>('agentJobs', id);
const changed = () => {};
describe('durable agent jobs', () => {
  it('runs due jobs only and persists the claim before the worker starts', async () => {
    const later = await enqueue('later', 'chat', 200); const now = await enqueue('now', 'chat', 100);
    const use = vi.fn(async (j: AgentJob) => { expect((await job(j.id))?.status).toBe('running'); });
    await workNext(99, use, changed); expect(use).not.toHaveBeenCalled();
    await workNext(100, async (j, _, save) => {
      expect(j.id).toBe(now.id); await use(j);
      await save({ messages: [{ role: 'assistant', content: 'yes' }], items: [{ kind: 'answer', text: 'yes' }] });
    }, changed);
    expect(await job(now.id)).toMatchObject({ status: 'finished', items: [{ text: 'yes' }] });
    expect((await job(later.id))?.status).toBe('waiting');
    await workNext(200, async (j, previous) => { expect(j.id).toBe(later.id); expect(previous[0]?.content).toBe('yes'); }, changed);
    expect((await job(later.id))?.status).toBe('finished');
  });
  it('fails orphaned running work without invoking it again after a reload', async () => {
    const j = await enqueue('one paid step', 'other', 0); await write('agentJobs', { ...j, status: 'running' } as AgentJob);
    const worker = vi.fn(); await workNext(500, worker, changed); await workNext(600, worker, changed);
    expect(worker).not.toHaveBeenCalled(); expect(await job(j.id)).toMatchObject({ status: 'failed', error: expect.stringContaining('closed') });
  });
  it('stops waiting and running work, even if completion arrives late', async () => {
    const first = await enqueue('cancel', 'q', 1); await stopJob(first.id);
    const second = await enqueue('active', 'q', 2);
    await workNext(3, async (j, _, save) => {
      expect(j.id).toBe(second.id); await stopJob(j.id);
      await expect(save({ items: [], messages: [] })).rejects.toThrow('Stopped');
    }, changed);
    for (const id of [first.id, second.id]) expect(await job(id)).toMatchObject({ status: 'failed', error: expect.stringContaining('Stopped') });
    expect((await listJobs()).some((j) => j.status === 'running')).toBe(false);
  });
  it('continues after failure, isolates chats and rejects bad times', async () => {
    await expect(enqueue('bad', 'a', NaN)).rejects.toThrow();
    const one = await enqueue('fail', 'b', 1); const two = await enqueue('continue', 'b', 2);
    await workNext(2, async () => { throw new Error('Offline'); }, changed);
    expect(await job(one.id)).toMatchObject({ status: 'failed', error: 'Offline' });
    await workNext(2, async (_, history) => { expect(history).toEqual([]); }, changed);
    await stopJob(two.id); expect((await job(two.id))?.status).toBe('finished');
  });
});
