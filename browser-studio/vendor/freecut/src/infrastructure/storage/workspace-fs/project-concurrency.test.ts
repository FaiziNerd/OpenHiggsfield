import { afterEach, expect, test, vi } from 'vitest';
import {
  compareAndWriteProjectTimeline,
  ProjectConflictError,
} from './project-concurrency.ts';

function installSharedLocks() {
  const tails = new Map<string, Promise<void>>();
  const locks = {
    request<T>(name: string, _options: { mode: 'exclusive' | 'shared' }, callback: () => Promise<T>) {
      const previous = tails.get(name) ?? Promise.resolve();
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      const tail = previous.then(() => gate);
      tails.set(name, tail);
      return previous.then(callback).finally(() => {
        release();
        if (tails.get(name) === tail) tails.delete(name);
      });
    },
  };
  vi.stubGlobal('navigator', { locks } as unknown as Navigator);
}

afterEach(() => vi.unstubAllGlobals());

test('independent clients cannot both save the same project revision', async () => {
  installSharedLocks();
  let stored = { revision: 1, timeline: 'saved timeline' };
  const save = (timeline: string) => compareAndWriteProjectTimeline(
    'project-a',
    1,
    async () => ({ value: stored, revision: stored.revision }),
    async (_current, revision) => {
      await Promise.resolve();
      stored = { revision, timeline };
      return stored;
    },
  );

  const results = await Promise.allSettled([save('tab A timeline'), save('tab B timeline')]);
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  const rejected = results.find(result => result.status === 'rejected');
  expect(rejected?.status === 'rejected' && rejected.reason).toBeInstanceOf(ProjectConflictError);
  expect(stored.revision).toBe(2);
  expect(['tab A timeline', 'tab B timeline']).toContain(stored.timeline);
});

test('legacy projects use revision zero and sequential saves advance the token', async () => {
  installSharedLocks();
  let stored: { revision?: number; timeline: string } = { timeline: 'legacy timeline' };
  const save = (expectedRevision: number, timeline: string) => compareAndWriteProjectTimeline(
    'legacy-project',
    expectedRevision,
    async () => ({ value: stored, revision: stored.revision ?? 0 }),
    async (_current, revision) => {
      stored = { revision, timeline };
      return stored;
    },
  );

  const first = await save(0, 'first save');
  const second = await save(first.revision, 'second save');
  expect(first.revision).toBe(1);
  expect(second.revision).toBe(2);
  expect(stored).toEqual({ revision: 2, timeline: 'second save' });
});

test('separate projects use independent cross-tab locks', async () => {
  installSharedLocks();
  let commits = 0;
  let release!: () => void;
  const barrier = new Promise<void>(resolve => { release = resolve; });
  const save = (id: string) => compareAndWriteProjectTimeline(
    id,
    0,
    async () => ({ value: 'initial', revision: 0 }),
    async (_current, revision) => {
      commits++;
      await barrier;
      return id;
    },
  );

  const first = save('project-a');
  const second = save('project-b');
  await vi.waitFor(() => expect(commits).toBe(2));
  release();
  await Promise.all([first, second]);
});
