import {expect,it,vi} from 'vitest';
import {dialogueRenderer,type DialogueLine} from '../src/voice/dialogue.ts';
import {wave} from '../src/voice/kokoro.ts';

const line=(text:string,voice='af_heart',pauseMs=250):DialogueLine=>({text,voice,pauseMs,speed:1});
const transcript=[line('Look up.'),line('The stars are out.','am_michael'),line('I see them.')];
const fake=async ({voice}:{voice:string})=>wave([new Int16Array(24000).fill(voice==='af_heart'?1000:-1200)]);
const request=(lines=transcript)=>({lines,signal:new AbortController().signal,onStatus:vi.fn()});

it('keeps speaker assignments and edits silence between turns without synthesising unchanged speech',async()=>{
  const infer=vi.fn(fake),render=dialogueRenderer(infer);
  const first=await render(request());
  expect(first.timing.map(t=>t.start)).toEqual([0,1.25,2.5]);
  const pcm=new Int16Array(await first.file.arrayBuffer(),44);
  expect(pcm.length).toEqual(24000*3.5);
  expect(pcm[600]).toBeGreaterThan(0);
  expect(pcm[30600]).toBeLessThan(0);
  expect(pcm[60600]).toBeGreaterThan(0);
  expect(pcm.slice(24000,30000).every(x=>!x)).toBe(true);
  const next=await render(request([{...transcript[0]!,pauseMs:700},...transcript.slice(1)]));
  expect(next.timing[1]!.start).toBe(1.7);
  expect(next.reused).toBe(3);
  expect(infer).toHaveBeenCalledTimes(3);
  await render(request([{...transcript[0]!,speed:1.1},...transcript.slice(1)]));
  expect(infer).toHaveBeenCalledTimes(4);
});
it('does not return partial audio and retries only missing lines',async()=>{
  const infer=vi.fn(fake).mockImplementationOnce(fake).mockRejectedValueOnce(Error('Unavailable'));
  const render=dialogueRenderer(infer);
  await expect(render(request())).rejects.toThrow('Unavailable');
  expect((await render(request())).reused).toBe(1);
  expect(infer).toHaveBeenCalledTimes(4);
  const task=new AbortController();task.abort();
  await expect(render({...request(),signal:task.signal})).rejects.toThrow();
});
it('rejects bad lines before any voice request',async()=>{
  const infer=vi.fn(fake),render=dialogueRenderer(infer);
  for(const invalid of [line('...'),line('Yes','zzz'),line('Yes','af_heart',-1),line('a'.repeat(5001))])
    await expect(render(request([...transcript,invalid]))).rejects.toThrow();
  expect(infer).not.toHaveBeenCalled();
});
