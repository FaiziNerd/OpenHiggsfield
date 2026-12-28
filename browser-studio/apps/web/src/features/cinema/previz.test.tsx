// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { asset, editShot, keep, newProject, newShot, projects } from '@openhiggsfield/studio-core';
import { openStage } from '@openhiggsfield/scenes';
import { writeMovie } from '@openhiggsfield/on-device';
import { save } from '../../kit/media.ts';
import { shotPictures } from './shot-pictures.ts';
import { Previz } from './previz.tsx';

vi.mock('@openhiggsfield/scenes', async (original) => ({ ...await original<typeof import('@openhiggsfield/scenes')>(), openStage: vi.fn(() => null), drawPlan: vi.fn() }));
vi.mock('@openhiggsfield/on-device', async (original) => ({ ...await original<typeof import('@openhiggsfield/on-device')>(), writeMovie: vi.fn() }));
vi.mock('../../kit/media.ts', async (original) => ({ ...await original<typeof import('../../kit/media.ts')>(), save: vi.fn() }));
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.open = true; } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const mount = () => {
  const patch = vi.fn(); const close = vi.fn();
  render(<Previz shot={newShot({ imageId: 'asset_real', durationSec: 4 })} project={newProject({ aspect: '9:16' })} patch={patch} close={close} />);
  return { patch, close };
};

it('keeps the plan editable without WebGL and undoes edits, copies and deletion', () => {
  const { patch } = mount();
  expect(screen.getByRole('alert').textContent).toMatch(/cannot draw/);
  expect(screen.getByText('Save the move').hasAttribute('disabled')).toBe(true);
  change('Pose', 'sit'); click('Add chair'); change('Turn (°)', '35'); change('Scale', '1.5'); click('Copy object');
  expect(patch.mock.lastCall![0].blocking.items).toMatchObject([{ pose: 'sit' }, { kind: 'chair', turn: 35 }, { kind: 'chair', scale: 1.5, turn: 35 }]);
  change('X (m)', '3'); change('X (m)', '3.7'); fireEvent.blur(screen.getByLabelText('X (m)'));
  click('Undo'); expect(patch.mock.lastCall![0].blocking.items[2].x).toBe(2);
  click('Delete object'); expect(patch.mock.lastCall![0].blocking.items).toHaveLength(2);
  fireEvent.keyDown(screen.getByText('Undo'), { key: 'z', ctrlKey: true }); expect(patch.mock.lastCall![0].blocking.items).toHaveLength(3);
  change('Selected object', '0'); expect((screen.getByLabelText('Pose') as HTMLSelectElement).value).toBe('sit');
  change('Move preset', 'dolly-in'); fireEvent.click(screen.getByRole('tab', { name: 'End' })); change('Lens (mm)', '80');
  expect(patch.mock.lastCall![0].blocking).toMatchObject({ start: { lens: 35 }, end: { lens: 80 }, preset: { move: 'dolly-in' } });
});

it('draws both ends for writeMovie and keeps the current frame as a separate guide', async () => {
  const draw = vi.fn(); vi.mocked(openStage).mockReturnValueOnce({ draw, close: vi.fn() });
  const movie = new Blob(['movie'], { type: 'video/mp4' });
  vi.mocked(writeMovie).mockImplementationOnce(async (m) => { await m.draw(0, 0); await m.draw(1, m.seconds); return movie; });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new Blob(['still'], { type: 'image/png' })));
  const { patch, close } = mount(); change('Move preset', 'dolly-in'); change('Camera position in time', '0.5');
  const midway = draw.mock.lastCall![1]; draw.mockClear(); click('Save the move');
  await waitFor(() => expect(save).toHaveBeenCalledWith(movie, 'new-shot-blocking.mp4'));
  expect(vi.mocked(writeMovie).mock.calls[0]![0]).toMatchObject({ seconds: 4, canvas: { width: 720, height: 1280 } });
  expect(draw.mock.calls[0]![1].eye[2]).toBeGreaterThan(midway.eye[2]); expect(draw.mock.calls[1]![1].eye[2]).toBeLessThan(midway.eye[2]);
  click('Use as shot picture'); await waitFor(() => expect(close).toHaveBeenCalled());
  expect(patch.mock.lastCall![0]).toEqual({ blocking: expect.any(Object), guideId: expect.stringMatching(/^asset_/) });
  expect(draw.mock.lastCall![1]).toEqual(midway);
});

it('keeps an existing shot picture when a new guide is saved and sends the guide for a clip', async () => {
  const real = new Blob(['original'], { type: 'image/jpeg' }); const guide = new Blob(['frame'], { type: 'image/png' });
  const shot = newShot({ imageId: await keep(real) }); const film = newProject({ shots: [shot] });
  vi.mocked(openStage).mockReturnValueOnce({ draw: vi.fn(), close: vi.fn() });
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(guide));
  let saved: Promise<void> | undefined; const close = vi.fn();
  render(<Previz shot={shot} project={film} close={close} patch={(fields) => { saved = projects.save(editShot(projects.find(film.id) ?? film, shot.id, fields)); }} />);
  change('Pose', 'walk'); click('Use as shot picture');
  await waitFor(() => expect(close).toHaveBeenCalled()); await saved;
  const next = projects.find(film.id)!.shots[0]!;
  expect(next.blocking?.items[0]?.pose).toBe('walk'); expect(await asset(next.imageId)).toBe(real);
  const request = await shotPictures(film, next, 'video', { start: { key: 'start', required: true, accept: 'image', list: false, max: 1 } });
  expect(request.start?.blob).toBe(guide);
});

it('does not label a WebM fallback as an MP4', async () => {
  vi.mocked(openStage).mockReturnValueOnce({ draw: vi.fn(), close: vi.fn() });
  vi.mocked(writeMovie).mockResolvedValueOnce(new Blob(['movie'], { type: 'video/webm' }));
  mount(); click('Save the move'); await screen.findByText('Save the move');
  expect(save).not.toHaveBeenCalled();
});
