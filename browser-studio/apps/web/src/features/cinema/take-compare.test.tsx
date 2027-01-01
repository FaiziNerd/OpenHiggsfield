// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newShot, saveTake, takesOf } from '@openhiggsfield/studio-core';
import { TakeCompare } from './take-compare.tsx';
vi.mock('../../kit/live.ts', () => ({ useAssetState: (id?: string) => id === 'missing' ? { missing: true } : { url: id && 'blob:' + id, missing: false } }));
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.open = true; } });
});
afterEach(cleanup);

it('compares old and current versions without applying either, and supports missing media', () => {
  const original = saveTake(newShot({ imageId: 'first', framing: 'wide', action: 'First action', durationSec: 3 }));
  const saved = saveTake({ ...original, imageId: undefined, videoId: 'missing', framing: 'close-up', action: 'Second action', durationSec: 4 });
  const shot = { ...saved, videoId: 'current', action: 'Third action' };
  const before = JSON.stringify(shot);
  render(<TakeCompare shot={shot} onClose={vi.fn()} />);
  expect(within(screen.getByRole('region', { name: 'Current shot' })).getByLabelText('Current shot clip').getAttribute('src')).toBe('blob:current');
  expect(within(screen.getByRole('region', { name: 'Take 2' })).getByRole('status').textContent).toBe('Source is unavailable');
  fireEvent.change(screen.getByLabelText('Right version'), { target: { value: takesOf(shot)[0]!.id } });
  const first = within(screen.getByRole('region', { name: 'Take 1' }));
  expect(first.getByAltText('Take 1 picture').getAttribute('src')).toBe('blob:first');
  expect(first.getByText('First action')).toBeTruthy();
  expect(first.getByText('3 s')).toBeTruthy();
  expect(JSON.stringify(shot)).toBe(before);
});
