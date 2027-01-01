import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({
  files: new Map<string, unknown>(),
  index: [] as Array<{ id: string; name: string; updatedAt: number }>,
  failProjectWrite: false,
  failIndexWrite: false,
}));

vi.mock('./fs-primitives', () => ({
  exists: async () => false,
  listDirectory: async () => [],
  readJson: async (_root: unknown, path: string[]) => {
    const value = state.files.get(path.join('/'));
    return value === undefined ? null : structuredClone(value);
  },
  removeEntry: async () => {},
  writeJsonAtomic: async (_root: unknown, path: string[], value: unknown) => {
    if (path.at(-1) === 'project.json' && state.failProjectWrite) {
      state.failProjectWrite = false;
      throw new Error('simulated file write failure');
    }
    state.files.set(path.join('/'), structuredClone(value));
  },
  WorkspaceFileCorruptError: class WorkspaceFileCorruptError extends Error {},
}));

vi.mock('@/infrastructure/storage/handles-db', () => ({
  getHandle: async () => null,
  saveHandle: async () => {},
  deleteHandle: async () => {},
}));

vi.mock('./workspace-index', () => ({
  readWorkspaceIndex: async () => ({ projects: structuredClone(state.index) }),
  sortIndexEntries: (entries: typeof state.index) => entries,
  writeWorkspaceIndex: async (_root: unknown, entries: typeof state.index) => {
    if (state.failIndexWrite) {
      state.failIndexWrite = false;
      throw new Error('simulated index write failure');
    }
    state.index = structuredClone(entries);
  },
}));

import type { Project } from '@/types/project';
import { useProjectStore } from '@/features/projects/stores/project-store';
import { getProject, getProjectTimelineRevision, updateProject, createProject, ProjectConflictError } from './projects';
import { projectJsonPath } from './paths';
import { setWorkspaceRoot } from './root';

function installLocks() {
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

function project(id: string): Project {
  return {
    id,
    name: id,
    description: '',
    createdAt: 1,
    updatedAt: 1,
    duration: 1,
    metadata: { width: 1920, height: 1080, fps: 30 },
    timeline: { tracks: [], items: [] },
  };
}

beforeEach(() => {
  state.files.clear();
  state.index = [];
  state.failProjectWrite = false;
  state.failIndexWrite = false;
  installLocks();
  setWorkspaceRoot({ name: 'test-workspace' } as FileSystemDirectoryHandle);
});

afterEach(() => {
  setWorkspaceRoot(null);
  vi.unstubAllGlobals();
});

test('creates revision zero without exposing private revision metadata', async () => {
  const created = await createProject(project('project-created'));
  const stored = state.files.get(projectJsonPath(created.id).join('/')) as Record<string, unknown>;
  expect(stored._timelineRevision).toBe(0);

  const loaded = await getProject(created.id);
  expect(loaded).not.toHaveProperty('_timelineRevision');
  expect(getProjectTimelineRevision(loaded!)).toBe(0);
});

test('concurrent project creation keeps both workspace index entries', async () => {
  await Promise.all([
    createProject(project('project-create-a')),
    createProject(project('project-create-b')),
  ]);
  expect(state.index.map(entry => entry.id).sort()).toEqual(['project-create-a', 'project-create-b']);
});

test('a failed project file write leaves the persisted timeline and revision unchanged', async () => {
  await createProject(project('project-failed-write'));
  const loaded = await getProject('project-failed-write');
  state.failProjectWrite = true;
  await expect(updateProject('project-failed-write', {
    timeline: { tracks: [], items: [{ id: 'not-written', type: 'video', from: 0, durationInFrames: 1, label: 'No', trackId: 'track' }] },
  }, { expectedTimelineRevision: getProjectTimelineRevision(loaded!) })).rejects.toThrow('simulated file write failure');

  const saved = await getProject('project-failed-write');
  expect(saved?.timeline?.items).toEqual([]);
  expect(getProjectTimelineRevision(saved!)).toBe(0);
});

test('an index failure after the project commit does not report the timeline save as failed', async () => {
  await createProject(project('project-index-failure'));
  const loaded = await getProject('project-index-failure');
  state.failIndexWrite = true;

  const saved = await updateProject('project-index-failure', {
    timeline: { tracks: [], items: [{ id: 'committed', type: 'video', from: 0, durationInFrames: 1, label: 'Yes', trackId: 'track' }] },
  }, { expectedTimelineRevision: getProjectTimelineRevision(loaded!) });

  expect(saved.timeline?.items[0]?.id).toBe('committed');
  expect(getProjectTimelineRevision(saved)).toBe(1);
  expect((await getProject('project-index-failure'))?.timeline?.items[0]?.id).toBe('committed');
});

test('rejects a stale project timeline write and preserves the winning timeline', async () => {
  await createProject(project('project-shared'));
  const tabA = await getProject('project-shared');
  const tabB = await getProject('project-shared');
  const timelineA = { tracks: [], items: [{ id: 'from-a', type: 'video', from: 0, durationInFrames: 30, label: 'A', trackId: 'track' }] };
  const timelineB = { tracks: [], items: [{ id: 'from-b', type: 'video', from: 30, durationInFrames: 30, label: 'B', trackId: 'track' }] };

  const results = await Promise.allSettled([
    updateProject('project-shared', { timeline: timelineA }, { expectedTimelineRevision: getProjectTimelineRevision(tabA!) }),
    updateProject('project-shared', { timeline: timelineB }, { expectedTimelineRevision: getProjectTimelineRevision(tabB!) }),
  ]);
  expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  const conflict = results.find(result => result.status === 'rejected');
  expect(conflict?.status === 'rejected' && conflict.reason).toBeInstanceOf(ProjectConflictError);

  const winner = await getProject('project-shared');
  expect(['from-a', 'from-b']).toContain(winner?.timeline?.items[0]?.id);
  expect(getProjectTimelineRevision(winner!)).toBe(1);
});

test('loads legacy records as revision zero and preserves the token on metadata updates', async () => {
  const legacy = project('project-legacy');
  state.files.set(projectJsonPath(legacy.id).join('/'), legacy);
  const loaded = await getProject(legacy.id);
  expect(getProjectTimelineRevision(loaded!)).toBe(0);

  const renamed = await updateProject(legacy.id, { name: 'Renamed' });
  expect(getProjectTimelineRevision(renamed)).toBe(0);
  const saved = await updateProject(legacy.id, {
    timeline: { tracks: [], items: [{ id: 'legacy-item', type: 'video', from: 0, durationInFrames: 1, label: 'Legacy', trackId: 'track' }] },
  }, { expectedTimelineRevision: getProjectTimelineRevision(loaded!) });
  expect(getProjectTimelineRevision(saved)).toBe(1);
});

test('project-store metadata updates preserve the timeline and its revision', async () => {
  const created = await createProject(project('project-store-metadata'));
  const initial = await getProject(created.id);
  const timeline = {
    ...initial!.timeline!,
    items: [{
      id: 'project-store-clip',
      type: 'video' as const,
      from: 0,
      durationInFrames: 30,
      label: 'Clip',
      trackId: 'track',
    }],
  };
  await updateProject(created.id, {
    timeline,
  }, { expectedTimelineRevision: getProjectTimelineRevision(initial!) });
  const loaded = await getProject(created.id);
  const revision = getProjectTimelineRevision(loaded!);
  useProjectStore.setState({ projects: [loaded!], currentProject: loaded!, error: null });

  try {
    const updated = await useProjectStore.getState().updateProject(created.id, { name: 'Renamed' });
    const persisted = await getProject(created.id);

    expect(updated.name).toBe('Renamed');
    expect(persisted?.timeline).toEqual(loaded?.timeline);
    expect(getProjectTimelineRevision(persisted!)).toBe(revision);
  } finally {
    useProjectStore.setState({ projects: [], currentProject: null, error: null });
  }
});
