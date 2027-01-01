// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { automaticNote, ExportFormat } from './export-format.tsx';

afterEach(cleanup);
const formats = {
  h264: { name: 'MP4 · H.264', about: 'Everywhere', family: 'avc' as const },
  webm: { name: 'WebM · VP9', about: 'Web pages', family: 'vp9' as const },
  av1: { name: 'MP4 · AV1', about: 'Small', family: 'av1' as const },
};

it('offers only what the browser can write and says what Automatic does', async () => {
  const change = vi.fn();
  const load = async () => ({ MOVIE_FORMATS: formats, movieFormats: async () => ({ ready: ['webm' as const], automatic: 'VP9' as const }) });
  render(<ExportFormat aspect="16:9" value="auto" onChange={change} load={load}/>);
  fireEvent.click(screen.getByRole('button', { name: 'Export format' }));
  // jsdom never opens a popover, so its contents count as hidden.
  const option = { hidden: true };
  const webm = await screen.findByRole('button', { name: /WebM · VP9/, ...option });
  expect((screen.getByRole('button', { name: /^MP4 · H\.264/, ...option }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('button', { name: /^Automatic/, ...option }).textContent).toContain('cannot write H.264');
  fireEvent.click(webm);
  expect(change).toHaveBeenCalledWith('webm');
  expect(screen.queryByRole('group', option)).toBeNull();
});
it('warns when the movie would be recorded live', () => {
  expect(automaticNote('')).toMatch(/Recorded while it plays/);
});
