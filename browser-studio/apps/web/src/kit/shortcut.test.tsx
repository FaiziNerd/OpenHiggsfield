// @vitest-environment jsdom
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePictureShortcuts } from './picture-drafts.tsx';
import { useUndoKeys } from './use-document-history.ts';

afterEach(cleanup);
it.each([
  ['Russian', 'я', 'н'], ['Greek', 'ζ', 'υ'], ['Arabic', 'ئ', 'غ'], ['Hebrew', 'ז', 'ט'], ['English', 'z', 'y'],
])('undo and redo work on a %s keyboard', (_, z, y) => {
  for (const use of [useUndoKeys, usePictureShortcuts]) {
    const undo = vi.fn(), redo = vi.fn();
    renderHook(() => use(undo, redo));
    fireEvent.keyDown(window, { key: z, code: 'KeyZ', ctrlKey: true });
    expect([undo.mock.calls.length, redo.mock.calls.length]).toEqual([1, 0]);
    fireEvent.keyDown(window, { key: y, code: 'KeyY', ctrlKey: true });
    fireEvent.keyDown(window, { key: z.toUpperCase(), code: 'KeyZ', ctrlKey: true, shiftKey: true });
    expect([undo.mock.calls.length, redo.mock.calls.length]).toEqual([1, 2]);
    cleanup();
  }
});

it('follows the printed letters on French, German and Dvorak keyboards', () => {
  const undo = vi.fn(), redo = vi.fn();
  renderHook(() => useUndoKeys(undo, redo));
  fireEvent.keyDown(window, { key: 'w', code: 'KeyZ', ctrlKey: true });
  fireEvent.keyDown(window, { key: ';', code: 'KeyZ', ctrlKey: true });
  expect(undo).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'z', code: 'KeyW', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'z', code: 'KeyY', ctrlKey: true });
  expect(undo).toHaveBeenCalledTimes(2);
  expect(redo).not.toHaveBeenCalled();
});
