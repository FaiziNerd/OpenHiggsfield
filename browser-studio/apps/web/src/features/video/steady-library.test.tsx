// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import * as media from '../../kit/media.ts';
import { Steady } from './steady.tsx';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('distinguishes an unreadable Library from a missing clip', async () => {
  vi.spyOn(media, 'fromCreation').mockRejectedValueOnce(new Error('Storage unavailable')).mockResolvedValueOnce(undefined);
  const { rerender } = render(<Steady query={new URLSearchParams('use=blocked')} />);
  expect(await screen.findByText(/Could not read this clip/)).toBeTruthy();
  rerender(<Steady query={new URLSearchParams('use=missing')} />);
  expect(await screen.findByText(/That clip is not in this browser/)).toBeTruthy();
  expect(screen.queryByText(/Could not read this clip/)).toBeNull();
});
