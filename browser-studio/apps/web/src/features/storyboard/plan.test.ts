import { expect,it } from 'vitest';
import { parse } from '../../kit/router.ts';
import { animatic, plan, storyProject } from './plan.ts';

it('routes compatible launcher paths to the existing workspace and keeps options',()=>{
  expect(parse('marketing-studio?format=hero').path).toEqual(['studios','marketing']);
  expect(parse('ai-image?model=one%2Ftwo').query.get('model')).toBe('one/two');
  expect(parse('storyboard-generator').path).toEqual(['storyboard']);
  expect(parse('ai-motion-design').path).toEqual(['motion-design']);
});

it('auto grouping preserves the last beat and repeated views have independent IDs',()=>{
  const two=plan('She walks. The boat drifts. Rain falls. A dog barks.',false,2);
  expect(two).toHaveLength(2);
  expect(two[1]!.action).toContain('dog barks');
  const eight=plan('She walks.',false,8);
  expect(new Set(eight.map(s=>s.id)).size).toBe(8);
  expect(()=>plan('hi',false,9)).toThrow();
  expect(()=>plan('a\n'.repeat(9),true,4)).toThrow();
});

it('manual ordering, cast, captions and timing survive the handoff',()=>{
  const shots=plan('A ship. A wave.\nClose on the mast.',true,3);
  expect(shots).toHaveLength(2);
  shots[0]!.durationSec=7;
  const project=storyProject('Launch','9:16','night',shots,[{id:'a',name:'one',description:'',wardrobe:''}]);
  expect(project.shots[0]!.id).not.toBe(shots[0]!.id);
  expect(project.shots[1]!.characterIds).toEqual(['a']);
  const edit=animatic(project,['one','two']);
  expect(edit.aspect).toEqual('9:16');
  expect(edit.clips[1]!.start).toEqual(7);
  expect(edit.captions![1]).toMatchObject({start:7,text:'Close on the mast.'});
  expect(()=>animatic(project,['one'])).toThrow();
});
