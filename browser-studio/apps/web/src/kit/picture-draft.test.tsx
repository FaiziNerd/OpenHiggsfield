// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePictureSteps } from './picture-draft.tsx';

afterEach(() => { cleanup(); vi.useRealTimers(); });
it('undoes a whole drag at once and keeps separate changes apart', () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => usePictureSteps({ shape: '9:16', zoom: 100 }));
  const steps = () => result.current.steps;
  act(() => result.current.change({ shape: '1:1' }));
  for (let zoom = 101; zoom <= 200; zoom++) act(() => { vi.advanceTimersByTime(20); result.current.change({ zoom }, 'zoom'); });
  expect(steps().past).toEqual([{ shape: '9:16', zoom: 100 }, { shape: '1:1', zoom: 100 }]);
  act(() => { vi.advanceTimersByTime(1000); result.current.change({ zoom: 250 }, 'zoom'); });
  expect(steps().past.at(-1)).toEqual({ shape: '1:1', zoom: 200 });
});
