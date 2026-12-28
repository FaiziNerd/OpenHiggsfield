import { expect, it } from 'vitest';
import { phase, vote, type Contest } from './index.tsx';

it('enforces both deadlines and allows only one vote per code', () => {
  const c: Contest = { id: 'c', brief: 'scene', closes: 20, ends: 40, entries: [{ id: 'a', asset: 'fixture', name: 'Ann', kind: 'image' }], ballots: [{ code: 'test' }] };
  expect(phase(c, 19)).toBe('Entries open');
  expect(() => vote(c, 'test', 'a', 19)).toThrow(/closed/);
  expect(() => vote(c, 'test', 'x', 20)).toThrow(/entry/);
  const first = vote(c, 'test', 'a', 20);
  expect(first.ballots[0]!.vote).toBe('a');
  expect(() => vote(first, 'test', 'a', 30)).toThrow(/used/);
  expect(() => vote(c, 'test', 'a', 40)).toThrow(/closed/);
});
