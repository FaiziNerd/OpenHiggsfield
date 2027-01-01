// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { addClip, creations, edits, keep, newEdit } from '@openhiggsfield/studio-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Editor from './linked-edit.tsx';

beforeEach(() => {
  edits.ready.set(true); creations.ready.set(true);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

test('shapes a sound, keeps both fades inside it and undoes each choice', async () => {
  const e = addClip(newEdit(), { name: 'Music', kind: 'audio', assetId: await keep(new Blob(['m'])), full: 6, length: 6 });
  await edits.save(e);
  render(<Editor path={[e.id]} query={new URLSearchParams()} />);
  const now = () => edits.find(e.id)!.sounds[0]!;
  fireEvent.click(await screen.findByRole('button', { name: 'Music' }));
  fireEvent.change(screen.getByLabelText('Fade in'), { target: { value: '2' } });
  expect(screen.getByLabelText('Fade out').getAttribute('max')).toBe('4');
  fireEvent.change(screen.getByLabelText('Fade out'), { target: { value: '4' } });
  fireEvent.change(screen.getByLabelText('Lower under voices'), { target: { value: '12' } });
  expect(now()).toMatchObject({ fadeIn: 2, fadeOut: 4, lower: 12 });
  fireEvent.click(screen.getByLabelText('Undo'));
  expect(now().lower).toBeUndefined(); expect(now().fadeOut).toBe(4);
});
