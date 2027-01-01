// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { SourceFile } from '@openhiggsfield/studio-core';
import { IncludedFiles } from './included-files.tsx';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(cleanup);
const files: SourceFile[] = [
  { id: 'a', name: 'Beach.mp4', kind: 'video', size: 3 * 1024 * 1024, notes: ['trimmed', 'muted'] },
  { id: 'b', name: 'Notes.wav', kind: 'audio', size: 2048, notes: ['unused'] },
];
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

it('lists every file and saves only after confirmation', async () => {
  const save = vi.fn(async () => {}), close = vi.fn();
  render(<IncludedFiles review={{ files, save }} onClose={close} />);
  expect(screen.getAllByRole('listitem').map(row => row.textContent)).toEqual([
    'Beach.mp4Video · Full original, including parts you trimmed · Muted in this edit3.0 MB',
    'Notes.wavSound · Not used on the timeline2 KB',
  ]);
  expect(screen.getByText(/^2 originals · 3\.0 MB/)).toBeTruthy();
  fireEvent.click(button('Cancel'));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(button('Save project file'));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(2));
  expect(save).toHaveBeenCalledOnce();
});

it('stays open with the reason when saving fails', async () => {
  const close = vi.fn();
  render(<IncludedFiles review={{ files, save: async () => { throw Error('No space left.'); } }} onClose={close} />);
  fireEvent.click(button('Save project file'));
  expect((await screen.findByRole('alert')).textContent).toBe('No space left.');
  expect(close).not.toHaveBeenCalled();
  expect(button('Save project file').disabled).toBe(false);
});

it('blocks a missing source unless the archive leaves it out', () => {
  const lost: SourceFile[] = [...files, { id: 'c', name: 'Lost.png', kind: 'image', notes: [] }];
  const review = { files: lost, save: async () => {} };
  const page = render(<IncludedFiles review={review} onClose={() => {}} />);
  expect(button('Save project file').disabled).toBe(true);
  page.rerender(<IncludedFiles review={{ ...review, skipsMissing: true }} onClose={() => {}} />);
  expect(button('Save project file').disabled).toBe(false);
  expect(screen.getByRole('alert').textContent).toMatch(/left out/);
});

it('says so when a project holds no media', () => {
  render(<IncludedFiles review={{ files: [], save: async () => {} }} onClose={() => {}} />);
  expect(screen.queryByRole('list')).toBeNull();
  expect(screen.getByText(/no pictures, clips or sounds/)).toBeTruthy();
});
