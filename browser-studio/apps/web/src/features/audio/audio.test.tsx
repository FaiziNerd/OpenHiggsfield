// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { asset, creations, edits, newEdit } from '@openhiggsfield/studio-core';
import { expect, test, vi } from 'vitest';
import { isOn, sourceDialog } from '../../kit/studio.ts';
import AudioPage from './index.tsx';

const speak = vi.hoisted(() => vi.fn());
vi.mock('@openhiggsfield/on-device', () => ({ speak }));

test('New voice is ready on a fresh install and returns the saved WAV to the selected edit', async () => {
  const edit = newEdit('First cut');
  await edits.save(edit);
  const wav = new Blob(['test'], { type: 'audio/wav' });
  const ready = Promise.withResolvers<Blob>();
  speak.mockImplementation(({ onStatus }) => { onStatus('Speaking · 1 of 2'); return ready.promise; });
  const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const page = render(<AudioPage path={[]} query={new URLSearchParams({ edit: edit.id, model: 'kokoro-82m' })} />);
  expect(isOn('browser-voice')).toBe(true);
  expect(screen.getByText(/US English only/).textContent).toMatch(/124 MB/);
  expect(speak).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/Voice: Heart/));
  fireEvent.click(screen.getByText(/Michael/));
  fireEvent.click(screen.getByLabelText('Speed: 1×'));
  fireEvent.click(screen.getByText('1.25×'));
  fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'Hello. Goodbye.' } });
  fireEvent.click(screen.getByText('Generate and add to edit'));
  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('1 of 2'));
  expect(speak).toHaveBeenCalledWith(expect.objectContaining({ voice: 'am_michael', speed: 1.25, text: 'Hello. Goodbye.' }));
  ready.resolve(wav);
  await waitFor(() => expect(location.hash).toContain(`#/editor/${edit.id}?add=`));
  const sound = creations.items.get()[0]!;
  expect(sound.status).toBe('done');
  expect(location.hash.endsWith(sound.id)).toBe(true);
  expect((await asset(sound.assetId))?.type).toBe('audio/wav');
  expect(sourceDialog.get().open).toBe(false);
  page.unmount(); url.mockRestore();
});
