import { afterEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getProject: vi.fn(),
  getProjectMediaIds: vi.fn(),
  loadProjectThumbnail: vi.fn(),
  readAnimationPresets: vi.fn(),
  getMedia: vi.fn(),
  getMediaFile: vi.fn(),
}));

vi.mock('@/infrastructure/storage', () => ({
  getProject: mocks.getProject,
  getProjectMediaIds: mocks.getProjectMediaIds,
  loadProjectThumbnail: mocks.loadProjectThumbnail,
  readAnimationPresets: mocks.readAnimationPresets,
}));

vi.mock('@/features/project-bundle/deps/media-library', () => ({
  importMediaLibraryService: async () => ({
    mediaLibraryService: {
      getMedia: mocks.getMedia,
      getMediaFile: mocks.getMediaFile,
    },
  }),
  computeContentHashFromBuffer: async () => 'media-hash',
}));

import { unzipSync } from 'fflate';
import type { Project } from '@/types/project';
import { ProjectConflictError } from '@/infrastructure/storage/workspace-fs/project-concurrency';
import { exportProjectBundle, exportProjectBundleStreaming } from '@/features/project-bundle/services/bundle-export-service';

afterEach(() => vi.resetAllMocks());

test('exports the current local timeline and its media after persistence conflicts', async () => {
  const persisted = {
    id: 'project-a',
    name: 'Persisted version',
    description: '',
    createdAt: 1,
    updatedAt: 2,
    duration: 10,
    metadata: { width: 1920, height: 1080, fps: 30 },
    timeline: { tracks: [], items: [] },
  } as Project;
  const local = {
    ...persisted,
    name: 'Local version',
    timeline: {
      tracks: [],
      items: [{
        id: 'clip-1',
        trackId: 'track-1',
        mediaId: 'media-1',
        type: 'video',
        from: 30,
        durationInFrames: 90,
        label: 'Local clip',
        src: 'blob:temporary',
      }],
    },
  } as Project;

  mocks.getProject.mockRejectedValue(new ProjectConflictError('project-a', 0, 1));
  mocks.getProjectMediaIds.mockResolvedValue([]);
  mocks.loadProjectThumbnail.mockResolvedValue(null);
  mocks.readAnimationPresets.mockResolvedValue([]);
  mocks.getMedia.mockResolvedValue({
    id: 'media-1',
    fileName: 'clip.mp4',
    fileSize: 4,
    mimeType: 'video/mp4',
    contentHash: 'media-hash',
  });
  mocks.getMediaFile.mockResolvedValue(new Blob(['clip'], { type: 'video/mp4' }));

  const result = await exportProjectBundle('project-a', undefined, local);
  const files = unzipSync(new Uint8Array(await result.blob.arrayBuffer()));
  const archiveProject = JSON.parse(new TextDecoder().decode(files['project.json']!)) as Project;
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']!)) as {
    media: Array<{ originalId: string; relativePath: string }>;
  };

  expect(mocks.getProject).not.toHaveBeenCalled();
  expect(archiveProject.name).toBe('Local version');
  expect(archiveProject).not.toHaveProperty('_timelineRevision');
  expect(archiveProject.timeline?.items[0]).toMatchObject({ from: 30, mediaRef: 'media-1' });
  expect(archiveProject.timeline?.items[0]).not.toHaveProperty('src');
  expect(manifest.media[0]).toMatchObject({ originalId: 'media-1' });
  expect(files[manifest.media[0]!.relativePath]).toBeDefined();
});

test('streams a local timeline snapshot without reading or saving the persisted project', async () => {
  const project = {
    id: 'project-a',
    name: 'Local version',
    description: '',
    createdAt: 1,
    updatedAt: 2,
    duration: 10,
    metadata: { width: 1920, height: 1080, fps: 30 },
    timeline: {
      tracks: [],
      items: [{
        id: 'clip-1',
        trackId: 'track-1',
        mediaId: 'media-1',
        type: 'video',
        from: 30,
        durationInFrames: 90,
        label: 'Local clip',
        src: 'blob:temporary',
      }],
    },
  } as Project;
  const chunks: Uint8Array[] = [];
  const fileHandle = {
    createWritable: async () => ({
      write: async (chunk: Uint8Array) => { chunks.push(new Uint8Array(chunk)); },
      close: async () => {},
      abort: async () => {},
    }),
  } as unknown as FileSystemFileHandle;
  mocks.getProject.mockRejectedValue(new ProjectConflictError('project-a', 0, 1));
  mocks.getProjectMediaIds.mockResolvedValue([]);
  mocks.loadProjectThumbnail.mockResolvedValue(null);
  mocks.readAnimationPresets.mockResolvedValue([]);
  mocks.getMedia.mockResolvedValue({
    id: 'media-1',
    fileName: 'clip.mp4',
    fileSize: 4,
    mimeType: 'video/mp4',
    contentHash: 'media-hash',
  });
  mocks.getMediaFile.mockResolvedValue(new Blob(['clip'], { type: 'video/mp4' }));

  const result = await exportProjectBundleStreaming('project-a', fileHandle, undefined, project);
  const archive = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    archive.set(chunk, offset);
    offset += chunk.length;
  }
  const files = unzipSync(archive);
  const archiveProject = JSON.parse(new TextDecoder().decode(files['project.json']!)) as Project;

  expect(result.mediaCount).toBe(1);
  expect(mocks.getProject).not.toHaveBeenCalled();
  expect(archiveProject.name).toBe('Local version');
  expect(archiveProject.timeline?.items[0]).toMatchObject({ from: 30, mediaRef: 'media-1' });
});
