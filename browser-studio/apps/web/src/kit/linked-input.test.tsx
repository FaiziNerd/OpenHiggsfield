// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { LOCAL_MODELS, missing } from '@openhiggsfield/providers';
import { afterEach, expect, it, vi } from 'vitest';
import { useDraft } from './draft.ts';
import { linkedSettings } from './linked-input.ts';
import { parse } from './router.ts';
import { fit, run } from './studio.ts';

vi.mock('./studio.ts', async (original) => ({ ...await original<typeof import('./studio.ts')>(), run: vi.fn() }));
const frame = { kind: 'image' as const, blob: new Blob(), name: 'original', url: 'local' };
const last = { ...frame, name: 'last', url: 'local2' };
const local = (id: string) => LOCAL_MODELS.find((m) => m.id === id)!;
afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });

it('opens advanced creation routes separately from discovery pages and keeps the query', () => {
  expect(parse('ai/image').full).toBe('image/create');
  expect(parse('ai-image').full).toBe('image');
  expect(parse('ai/video?duration=8').path).toEqual(['video', 'create']);
  expect(parse('ai-video').full).toBe('video');
  expect(parse('assets?import=colab').query.get('import')).toBe('colab');
  expect(parse('assets').full).toBe('library');
  expect(parse('editing-room').full).toBe('editor');
});

it('previews a linked duration without persisting it or allowing a linked batch size', () => {
  const initial = linkedSettings(new URLSearchParams('duration=8&count=4&aspect=1%3A1'));
  const { result } = renderHook(() => useDraft({ from: 'video', kind: 'video', model: 'comfyui/video', initial }));
  expect(result.current.now).toMatchObject({ duration: '8', aspect: '1:1' });
  expect(result.current.settings.count).toBe(1);
  act(() => result.current.set({ aspect: '9:16' }));
  expect(result.current.now).toMatchObject({ duration: '8', aspect: '9:16' });
  expect(JSON.parse(localStorage.getItem('openhiggsfield.settings.video')!)).toMatchObject({ duration: '5', aspect: '9:16' });
});

it('blocks an incompatible switch without losing either frame and sends both after recovery', async () => {
  const { result } = renderHook(() => useDraft({ from: 'video', kind: 'video', mode: 'frames', model: 'comfyui/video' }));
  act(() => {
    result.current.setSlot('start', frame);
    result.current.setSlot('end', last);
    result.current.choose(local('effects'));
  });
  expect(result.current.conflict).toMatch(/end frame/);
  expect(result.current.alternative?.slots.end).toBeDefined();
  await act(async () => { await result.current.send('Walk'); });
  expect(run).not.toHaveBeenCalled();
  act(() => result.current.choose(local('video')));
  await act(async () => { await result.current.send('Walk'); });
  expect(vi.mocked(run).mock.lastCall![0]).toMatchObject({ start: { name: 'original' }, end: { name: 'last' } });
});

it('does not silently truncate references to a single frame or an edit model limit', () => {
  const pair = fit({ model: local('video'), prompt: 'Walk', references: [frame, last] });
  expect(pair.references).toHaveLength(2);
  expect(missing(pair)).toContain('room for 1 reference');
  expect(missing({ model: local('edit'), prompt: 'Walk', references: Array(4).fill(frame) })).toContain('room for 3 references');
  expect(missing({ model: local('video'), prompt: 'Walk', end: last })).toContain('start frame');
});

it('keeps a visible reference after a switch to a frame-based model', async () => {
  const { result } = renderHook(() => useDraft({ from: 'video', kind: 'video', mode: 'frames', model: 'comfyui/video' }));
  act(() => result.current.setReferences([frame]));
  expect(result.current.frames).toBe(false);
  await act(async () => { await result.current.send('Walk'); });
  expect(fit(vi.mocked(run).mock.lastCall![0]).start?.name).toBe('original');
});
