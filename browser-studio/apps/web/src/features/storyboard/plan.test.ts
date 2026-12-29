import { changeClip, moveClip, removeItem } from '@openhiggsfield/studio-core';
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

const cue = {name:'Voice', assetId:'voice', delay:0.5, full:5, volume:0.4};
function scored() {
  const shots = plan('A\nB\nC',true,3).map(shot => ({...shot,durationSec:2}));
  const project = storyProject('Sound','16:9','',shots,[]);
  return animatic(project,['a','b','c'],{
    soundtrack:{...cue, assetId:'music',full:12,delay:0},
    shots:[cue,undefined,{...cue,full:0.6}]
  });
}

it('keeps a full soundtrack, a gap between shot recordings and silence after short audio',()=>{
  const edit = scored();
  expect(edit.sounds).toMatchObject([
    {start:0,length:6},{start:0.5,length:1.5,volume:0.4},{start:4.5,length:0.6}
  ]);
  const shorter = changeClip(edit,edit.clips[0]!.id,{length:0.3});
  expect(shorter.sounds[1]!.length).toBe(0);
  const longer = changeClip(shorter,edit.clips[0]!.id,{length:4});
  expect(longer.sounds).toMatchObject([{length:8},{length:3.5},{start:6.5,length:0.6}]);
  expect(longer.captions![2]!.start).toBe(6);
});

it('repositions voice with its picture, drops deleted cues and preserves deliberate manual offsets',()=>{
  const edit = scored();
  const moved = moveClip(edit,edit.clips[2]!.id,-2);
  expect(moved.sounds[2]!.start).toBe(0.5);
  const detached = changeClip(moved,moved.sounds[1]!.id,{start:3});
  const cut = removeItem(detached,moved.clips[0]!.id);
  expect(cut.sounds).toHaveLength(2);
  expect(cut.sounds[0]!.length).toBe(4);
  expect(cut.sounds[1]!.start).toBe(3);
  expect(cut.sounds[1]!.follow).toBeUndefined();
  expect(cut.captions).toHaveLength(2);
});
