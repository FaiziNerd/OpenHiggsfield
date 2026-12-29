import { expect, it, vi } from 'vitest';
import { launcherImage, preferredImage } from '../src/index.ts';

const status = {providers:['fal','replicate','imagineart'],preferredProvider:'fal' as const};
const model = preferredImage(status)!;
const request = {model,prompt:'A lighthouse'};
const local = {url:'http://127.0.0.1:47800',key:'local-test'};

it('only shows a provider selected explicitly in the launcher with an active account',()=>{
  expect(launcherImage.local).toBe(false);
  expect(preferredImage({providers:['fal']})).toBeUndefined();
  expect(preferredImage({...status,providers:['replicate']})).toBeUndefined();
  expect(preferredImage({...status,preferredProvider:'__proto__' as 'fal'})).toBeUndefined();
  expect(preferredImage({...status,preferredProvider:'imagineart'})).toMatchObject({
    maker:'ImagineArt',output:'image',slots:{},promptMax:2000,
  });
});

it('keeps prompts local on missing approval, provider change or unsupported files',async()=>{
  const fetch=vi.fn(async()=>Response.json(status));
  await expect(launcherImage.generate(request,{ ...local,fetch })).rejects.toThrow(/Cancelled/);
  await expect(launcherImage.generate({...request,prompt:'  '},{...local,fetch})).rejects.toThrow(/prompt/);
  await expect(launcherImage.generate({...request,references:[{blob:new Blob(['photo']),name:'photo'}]},{...local,fetch})).rejects.toThrow(/media/);
  const approveImage=vi.fn(()=>true);
  fetch.mockImplementationOnce(async()=>Response.json({...status,preferredProvider:'replicate'}));
  await expect(launcherImage.generate(request,{...local,approveImage,fetch})).rejects.toThrow(/provider changed/);
  expect(approveImage).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenLastCalledWith(local.url+'/status',expect.objectContaining({method:'GET'}));
});

it('never retries a paid request or treats a lost response as free',async()=>{
  const fetch=vi.fn(async()=>Response.json(status));
  fetch.mockResolvedValueOnce(Response.json(status)).mockRejectedValueOnce(Error('Offline'));
  const approveImage=vi.fn(()=>true);
  await expect(launcherImage.generate(request,{...local,approveImage,fetch})).rejects.toMatchObject({maybeCharged:true});
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(approveImage).toHaveBeenCalledExactlyOnceWith('fal','FLUX.1 Schnell',request.prompt);
  expect(fetch).toHaveBeenLastCalledWith(local.url+'/generate',expect.objectContaining({
    method:'POST',body:JSON.stringify({provider:'fal',prompt:request.prompt}),redirect:'error',credentials:'omit',
  }));
});
