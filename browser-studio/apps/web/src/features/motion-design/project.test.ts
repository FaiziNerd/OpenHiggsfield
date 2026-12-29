import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { first } from './paint.ts';
import { dropVersion, frames, history, initial, keepVersion, locate, scene } from './project.ts';

it('places cuts on integer frames at every supported frame rate', () => {
  for (const fps of [24,30,60]) {
    const project = { ...initial(), fps, scenes: [scene({...first,seconds:2}),scene({...first,seconds:3})] };
    expect(frames(project)).toBe(5*fps);
    expect(locate(project,2*fps-1)).toMatchObject({index:0,t:1});
    expect(locate(project,2*fps)).toMatchObject({index:1,t:0});
    expect(locate(project,5*fps-1)).toMatchObject({index:1,t:1});
  }
});
it('stores independent versions and never renumbers an existing one', async () => {
  const project = initial();
  const version = { id:'test1', saved:1, project, thumbnail:'' };
  await keepVersion(version);
  project.scenes[0]!.text = 'Version two';
  await keepVersion({ ...version, id:'test2' });
  expect((await history()).map(v=>v.project.scenes[0]!.text)).toEqual(['Version two',first.text]);
  await dropVersion('test1');
  expect((await history())[0]!.number).toBe(2);
});
