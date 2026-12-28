// @vitest-environment jsdom
import { LOCAL_MODELS } from '@openhiggsfield/providers';
import { expect, it } from 'vitest';
import { modelRoute } from '../kit/model-route.ts';
import { ranked } from './search.tsx';

it('ranks title matches ahead of description matches', () => {
  const items = ['New project', 'GPU inspector', 'GPU', 'My GPU'].map(name => ({ name, kind: 'Page', about: 'GPU', href: '#/' + name }));
  expect(ranked(items, ' gpu ').map(h => h.name)).toEqual(['GPU', 'GPU inspector', 'My GPU', 'New project']);
});
it('selects the tool with the required inputs for each local model', () => {
  const page = (id: string) => modelRoute(LOCAL_MODELS.find(m => m.id === id)!);
  expect(page('z-image')).toBe('#/ai/image?model=comfyui%2Fz-image');
  expect(page('video')).toBe('#/ai/video?model=comfyui%2Fvideo');
  expect(page('upscale-video')).toBe('#/video/edit?model=comfyui%2Fupscale-video');
  expect(page('swap')).toBe('#/video/recreate?model=comfyui%2Fswap');
  expect(page('lip-sync')).toBe('#/video/lip-sync');
});
