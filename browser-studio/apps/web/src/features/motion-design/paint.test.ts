import { expect,it } from 'vitest';
import { bars } from './paint.ts';

it('reads chart labels, zero and decimal data without silently losing rows',()=>{
  expect(bars('Train,0\n Bus ,18.5\n')).toEqual([{name:'Train',value:0},{name:'Bus',value:18.5}]);
  for(const bad of ['','A,','a,Infinity','a,-5','a,1,2','a,1\n'.repeat(9)]) expect(()=>bars(bad)).toThrow();
});
