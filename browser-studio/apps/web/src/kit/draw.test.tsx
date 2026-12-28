// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import type { Drawing, Point } from '@openhiggsfield/studio-core';
import { afterEach, expect, it, vi } from 'vitest';
import { useDraft } from './draft.ts';
import type { Media } from './media.ts';
import { paint } from './paint.ts';
import { run } from './studio.ts';
import { Surface } from './surface.tsx';

vi.mock('./studio.ts', async (original) => ({ ...await original<typeof import('./studio.ts')>(), run: vi.fn() }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const drawing: Drawing = { marks: [{ tool: 'brush', size: 10, colour: '#ffffff', points: [{ x: 0.5, y: 0.5 }] }], note: 'Move here.', send: true };
const media: Media = { blob: new Blob(['original']), name: 'picture', kind: 'image', url: 'local', flat: new Blob(['marked']), drawing };
it('submits the marked reference and editable guidance, or the untouched original alone', async () => {
  const { result } = renderHook(() => useDraft({ kind: 'image', from: 'image', prompt: 'Walk', filter: (m) => !!m.slots.references }));
  act(() => result.current.setReferences([media]));
  await act(async () => { await result.current.send(); });
  const request = vi.mocked(run).mock.lastCall![0];
  expect(request.references![0]!.blob).toBe(media.flat); expect(request.prompt).toBe('Walk\nMove here.');
  act(() => result.current.setReferences([{ ...media, drawing: { ...drawing, send: false } }]));
  await act(async () => { await result.current.send(); });
  const clean = vi.mocked(run).mock.lastCall![0];
  expect(clean.references![0]!.blob).toBe(media.blob); expect(clean.prompt).toBe('Walk');
});
it('sends a marked video start without hidden references', async () => {
  const { result } = renderHook(() => useDraft({ kind: 'video', from: 'video', mode: 'frames', filter: (m) => !!m.slots.start }));
  act(() => { result.current.setSlot('start', media); result.current.setReferences([{ ...media, drawing: { ...drawing, note: 'Hidden' } }]); });
  await act(async () => { await result.current.send('Walk'); });
  const request = vi.mocked(run).mock.lastCall![0];
  expect(request.start?.blob).toBe(media.flat); expect(request.references).toBeUndefined(); expect(request.prompt).toBe('Walk\nMove here.');
});
it('uses the same path for keyboard strokes and releases, and cancels unfinished ones', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: vi.fn() } as unknown as CanvasRenderingContext2D);
  const commit = vi.fn<(path: Point[]) => void>();
  const view = render(<Surface label="Brush" width={100} height={100} render={() => {}} commit={commit} trail />);
  const canvas = view.getByRole('application'); const key = (key: string) => fireEvent.keyDown(canvas, { key, shiftKey: true });
  key(' '); key('ArrowRight'); key('ArrowDown'); key(' ');
  expect(commit).toHaveBeenCalledWith([{ x: 0.5, y: 0.5 }, { x: 0.55, y: 0.5 }, { x: 0.55, y: 0.55 }]);
  key('Enter'); key('ArrowUp'); key('Escape'); expect(commit).toHaveBeenCalledTimes(1);
});
it('paints eraser strokes with destination-out and restores the context', () => {
  const modes: string[] = [];
  const g = { canvas: { width: 400, height: 200 }, save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), arc: vi.fn(), globalCompositeOperation: '', fill() { modes.push(this.globalCompositeOperation); } };
  paint(g as unknown as CanvasRenderingContext2D, [...drawing.marks, { ...drawing.marks[0]!, tool: 'eraser' }]);
  expect(g.arc).toHaveBeenCalledWith(200, 100, 1, 0, Math.PI * 2); expect(modes).toEqual(['source-over', 'destination-out']); expect(g.restore).toHaveBeenCalled();
});
