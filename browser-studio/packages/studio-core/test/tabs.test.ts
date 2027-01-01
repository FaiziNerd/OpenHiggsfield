// Two copies of the modules share one database and one lock manager, like two tabs of one browser.
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import type { GenerateRequest, MediaResult, Provider, ProviderContext } from '@openhiggsfield/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const queues = new Map<string, Promise<unknown>>();
type Work = (lock: object | null) => Promise<unknown>;
const locks = { request: (name: string, ...rest: [Work] | [{ ifAvailable: boolean }, Work]) => {
  const work = rest.at(-1) as Work;
  if (rest.length === 2 && queues.has(name)) return Promise.resolve(work(null));
  const turn = (queues.get(name) ?? Promise.resolve()).then(() => work({}));
  const settled = turn.catch(() => undefined).then(() => { if (queues.get(name) === settled) queues.delete(name); });
  queues.set(name, settled);
  return turn;
} };
const tab = async () => {
  vi.resetModules();
  return { ...await import('../src/index.ts'), ...await import('../src/database.ts') };
};
const context: ProviderContext = { key: '', url: '' };
const request = { model: { id: 'm', provider: 'test', name: 'Model', output: 'image', slots: {}, extras: [] }, prompt: 'two cats' } as unknown as GenerateRequest;
const pictures = (): MediaResult[] => ['one', 'two'].map(text => ({ kind: 'image', blob: new Blob([text], { type: 'image/png' }) }));

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()); vi.stubGlobal('navigator', { locks }); });
afterEach(() => vi.unstubAllGlobals());

function slow(accept: boolean) {
  let finish!: (error?: Error) => void;
  const gate = new Promise<void>((resolve, reject) => { finish = error => error ? reject(error) : resolve(); });
  const collected = vi.fn(async () => { await gate; return pictures(); });
  const provider = { id: 'test', name: 'Test', generate: async (_: GenerateRequest, c: ProviderContext) => {
    if (accept) c.onAccepted?.({ id: 'job' });
    await gate;
    return pictures();
  }, ...(accept ? { resume: collected } : {}) } as unknown as Provider;
  return { provider, finish, collected };
}

for (const accept of [false, true]) it(`a second tab waits for a running job ${accept ? 'with' : 'without'} a job number and shows its result`, async () => {
  const { provider, finish, collected } = slow(accept);
  const one = await tab();
  const job = one.generate(request, provider, context, 'image');
  await vi.waitFor(async () => expect((await one.readAll<{ status: string }>('creations')).some(c => c.status !== 'done')).toBe(true));
  const two = await tab();
  await two.creations.load();
  const seen = two.creations.items.get().find(c => c.status !== 'done')!;
  const again = two.resume(seen, provider, context);
  await new Promise(resolve => setTimeout(resolve, 30));
  expect(two.elsewhere.get().has(seen.id)).toBe(true);
  expect([two.isBusy(seen.id), two.isRunning(seen.id)]).toEqual([true, false]);
  expect(two.creations.find(seen.id)!.status).not.toBe('failed');
  finish();
  const made = await job;
  expect(await again).toMatchObject({ id: made.id, status: 'done', assetId: made.assetId });
  expect(two.elsewhere.get().size).toBe(0);
  expect(collected).not.toHaveBeenCalled();
  const saved = await one.readAll<{ createdAt: number }>('creations');
  expect(two.creations.items.get()).toHaveLength(saved.length);
});

it('a second tab shows the error when the first one fails', async () => {
  const { provider, finish } = slow(false);
  const one = await tab();
  const job = one.generate(request, provider, context, 'image');
  await vi.waitFor(async () => expect(await one.readAll('creations')).toHaveLength(1));
  const two = await tab();
  await two.creations.load();
  const again = two.resume(two.creations.items.get()[0]!, provider, context);
  finish(new Error('Out of credit'));
  await job;
  expect(await again).toMatchObject({ status: 'failed', error: 'Out of credit' });
  expect(two.creations.items.get()[0]).toMatchObject({ error: 'Out of credit' });
  await two.removeCreation(two.creations.items.get()[0]!.id);
  expect(await one.readAll('creations')).toHaveLength(0);
});

it('removing a failed job never deletes the result another tab has saved', async () => {
  const one = await tab(), two = await tab();
  const made = await one.addCreation(new Blob(['x'], { type: 'image/png' }), { kind: 'image', prompt: 'cat', from: 'image', modelName: '' });
  two.creations.items.set([{ ...made, assetId: undefined, status: 'failed' }]);
  await two.removeCreation(made.id);
  expect(two.creations.find(made.id)).toMatchObject({ status: 'done', assetId: made.assetId });
  expect(await one.readAll('creations')).toHaveLength(1);
});

it('a page that refuses locks still runs the job once', async () => {
  vi.stubGlobal('navigator', { locks: { request: async () => { throw new DOMException('Denied', 'SecurityError'); } } });
  const { provider, finish } = slow(false);
  const started = vi.spyOn(provider, 'generate');
  const one = await tab();
  const job = one.generate(request, provider, context, 'image');
  finish();
  expect((await job).status).toBe('done');
  expect(started).toHaveBeenCalledOnce();
  expect(one.isRunning((await job).id)).toBe(false);
});

it('asking twice for the same result collects it once', async () => {
  const { provider, finish, collected } = slow(true);
  const one = await tab();
  const waiting = { id: 'made_1', kind: 'image', status: 'failed', note: 'resume', prompt: 'cat', provider: 'test', model: 'm', modelName: '', from: 'image', createdAt: 1, handle: { id: 'job' } } as const;
  await one.creations.save(waiting);
  const both = [one.resume(waiting, provider, context), one.resume(waiting, provider, context)];
  await vi.waitFor(() => expect(collected).toHaveBeenCalled());
  finish(new Error('Still busy'));
  await Promise.all(both);
  expect(collected).toHaveBeenCalledOnce();
});

/** The first tab holds the job while the second one, loaded before the job number arrived, waits. */
async function waiting(provider: Provider) {
  let accept!: () => void, close!: () => void;
  const accepted = new Promise<void>(resolve => { accept = resolve; });
  const one = await tab();
  const old = { id: 'made_1', kind: 'image', status: 'running', prompt: 'cat', provider: 'test', model: 'm', modelName: '', from: 'image', createdAt: 1 } as const;
  await one.creations.save(old);
  const two = await tab();
  await two.creations.load();
  const held = locks.request('openhiggsfield.job.made_1', () => new Promise<void>(resolve => { close = resolve; accept(); }));
  await accepted;
  const again = two.resume(two.creations.items.get()[0]!, provider, context);
  await new Promise(resolve => setTimeout(resolve, 30));
  return { one, two, old, again, close: async () => { close(); await held; } };
}

it('collects with the job number saved after the second tab started waiting', async () => {
  const { provider, finish, collected } = slow(true);
  const { one, old, again, close } = await waiting(provider);
  await one.creations.save({ ...old, handle: { id: 'job' } });
  await close();
  finish();
  expect(await again).toMatchObject({ id: old.id, status: 'done' });
  expect(collected).toHaveBeenCalledWith({ id: 'job' }, expect.anything());
});

it('does not bring back a job that was removed while the second tab waited', async () => {
  const { provider, collected } = slow(true);
  const { one, two, old, again, close } = await waiting(provider);
  await one.removeCreation(old.id);
  await close();
  await again;
  expect(await one.readAll('creations')).toHaveLength(0);
  expect(two.creations.items.get()).toHaveLength(0);
  expect(collected).not.toHaveBeenCalled();
});
