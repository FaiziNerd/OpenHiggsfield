// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newShot } from '@openhiggsfield/studio-core';
import { emptyFrames, fillSketches } from './fill-sketches.ts';
import type { StoryDraft } from './draft.ts';

let serial = 0;
const revoke = vi.fn();
beforeEach(() => {
  serial = 0;
  vi.stubGlobal('URL', class extends URL {
    static override createObjectURL() { return 'blob:sketch-' + ++serial; }
    static override revokeObjectURL = revoke;
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
function draft(): StoryDraft {
  return { title:'Film', text:'', aspect:'9:16', look:'Warm', mode:'manual', count:4,
    shots:[newShot({id:'one',action:'First'}),newShot({id:'two',action:'Second'}),
      newShot({id:'blank',action:' '}),newShot({id:'four',action:'Fourth'})],
    images:{one:{url:'blob:existing',blob:new Blob(['source'],{type:'image/jpeg'}),name:'source',kind:'image'}},
    refs:[], guideId:'', previous:{}, sounds:{} };
}
const draw = vi.fn(async () => new Blob(['sketch'], {type:'image/jpeg'}));
it('fills only described missing shots in order and keeps existing attachments untouched', async () => {
  const board = draft(); const progress = vi.fn();
  expect(emptyFrames(board).map(f=>f.index)).toEqual([1,3]);
  const next = await fillSketches(board,new AbortController().signal,progress,draw);
  expect(Object.keys(next)).toEqual(['one','two','four']);
  expect(next.one).toBe(board.images.one);
  expect(Object.keys(board.images)).toEqual(['one']);
  expect(progress.mock.calls).toEqual([[2],[4]]);
  expect(draw).toHaveBeenCalledTimes(2);
  expect(next.two!.name).toBe('Sketch 2.jpg');
  expect(revoke).not.toHaveBeenCalled();
});
it('releases completed temporary sketches if cancellation happens during the next render', async () => {
  const board = draft(); const controller = new AbortController();
  let calls = 0;
  await expect(fillSketches(board,controller.signal,()=>{},async()=>{
    if (++calls === 2) controller.abort();
    return new Blob(['sketch'],{type:'image/jpeg'});
  })).rejects.toMatchObject({name:'AbortError'});
  expect(revoke.mock.calls).toEqual([['blob:sketch-1']]);
  expect(Object.keys(board.images)).toEqual(['one']);
});
it('discards all new sketches if a later render fails', async () => {
  const board = draft(); let calls = 0;
  await expect(fillSketches(board,new AbortController().signal,()=>{},async()=>{
    if (++calls===2) throw Error('WebGL unavailable');
    return new Blob(['sketch'],{type:'image/jpeg'});
  })).rejects.toThrow('WebGL unavailable');
  expect(revoke.mock.calls).toEqual([['blob:sketch-1']]);
});
