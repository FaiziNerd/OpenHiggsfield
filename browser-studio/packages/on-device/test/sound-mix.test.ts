import {expect,it} from 'vitest';
import {gainCurve} from '../src/sound-mix.ts';
it('ducks a stereo track for the duration of an audible event, then recovers',()=>{
  const left=new Float32Array(24000),right=new Float32Array(left.length);
  left.fill(.2,6000,12000);right.fill(-.2,6000,12000);
  const curve=gainCurve([left,right],24000,1,0,.75,1);
  expect(curve[20]).toBe(1);
  expect(curve[34]).toBeCloseTo(.25,3);
  expect(curve[54]).toBeGreaterThan(.25);
  expect(curve[54]).toBeLessThan(.5);
  expect(curve[99]).toBeGreaterThan(.9);
  const trimmed=gainCurve([left],24000,1,-.25,.75,1);
  expect(trimmed[10]).toBeCloseTo(.25,3);
  expect(trimmed[99]).toBeGreaterThan(.96);
  const muted=gainCurve([left],24000,1,0,.75,0);
  expect(muted.every(value=>value===1)).toBe(true);
});
