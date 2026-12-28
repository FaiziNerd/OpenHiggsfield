// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { MOVES } from '@openhiggsfield/catalog';
import { parse } from '../../kit/router.ts';
import { destination } from './portrait.tsx';

it('opens the portrait creator from its public address and preserves preset selection', () => {
  const route = parse('ai-influencer-studio?look=bold');
  expect(route.full).toBe('influencer/studio');
  expect(route.query.get('look')).toBe('bold');
  expect(parse('ai-influencer').full).toBe('influencer');
});
it('transfers portrait and motion together to the character workflow', () => {
  const route = parse(destination('recreate', 'face', '', 'motion').slice(2));
  expect(route.full).toBe('video/recreate');
  expect(Object.fromEntries(route.query)).toEqual({ model: 'comfyui/swap', ref: 'face', video: 'motion' });
});
it('uses each destination’s own media slot for the portrait', () => {
  for (const move of ['dolly-in', 'dolly-out', 'tracking', 'arc-left']) {
    expect(MOVES.some(m => m.id === move)).toBe(true);
    expect(destination('camera', 'first', move)).toBe('#/motion?use=first&move=' + move);
    expect(destination('video', 'first', move)).toContain('start=first&move=' + move);
  }
  expect(destination('speak', 'first', '')).toBe('#/video/lip-sync?ref=first');
});
it('resolves the current public shortcuts to working local tools', () => {
  const routes = { 'academy': 'learn', 'generate': 'cinema', 'ai/video/edit': 'video/edit', 'supercomputer': 'agent',
    'community/contests': 'contests', 'ai/image/edit': 'image-editing', 'anime-studio': 'studios/anime' };
  for (const [route, page] of Object.entries(routes)) expect(parse(route).full).toBe(page);
});
