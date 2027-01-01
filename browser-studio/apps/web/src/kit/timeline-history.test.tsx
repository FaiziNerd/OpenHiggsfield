// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useDraftSave } from './timeline-history.tsx';

afterEach(cleanup);
it('never labels a newer edit as saved, including the render before its save starts', async () => {
  const done: (() => void)[] = [];
  const save = () => new Promise<void>(resolve => done.push(resolve));
  const renders: string[] = [];
  const {rerender, result} = renderHook((value: number) => {
    const draft = useDraftSave(value, true, save);
    renders.push(value + ' ' + draft.state);
    return draft;
  }, { initialProps: 1 });
  await act(async () => { done[0]!(); });
  expect(result.current.state).toBe('saved');
  rerender(2);
  expect(renders).not.toContain('2 saved');
  rerender(3);
  await act(async () => { done[1]!(); });
  expect(result.current.state).toBe('saving');
  await act(async () => { done[2]!(); });
  expect(result.current.state).toBe('saved');
});
