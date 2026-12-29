import { APPS, fillPrompt } from '@openhiggsfield/catalog';
import { type ModelSpec } from '@openhiggsfield/contracts';
import { browserSpeech, mediaConflict, pixelArt, wan } from '@openhiggsfield/providers';
import { expect, it } from 'vitest';
import { type Media } from '../../kit/media.ts';
import { appFiles, fitsApp } from './inputs.ts';

it('matches each form to a compatible model and passes every required file in input order',()=>{
  for(const app of APPS) {
    const images=app.inputs.filter(i=>i.type==='image');
    const slots:ModelSpec['slots']={};
    if(images.some(i=>i.id==='end')) {
      slots.start={accept:'image',key:'start',required:true,max:1,list:false};
      slots.end={accept:'image',key:'end',required:true,max:1,list:false};
    } else if(images.length) slots.references={accept:'image',key:'images',required:true,list:true,max:images.length};
    if(app.inputs.some(i=>i.type==='video'))slots.video={accept:'video',key:'video',required:true,max:1,list:false};
    if(app.inputs.some(i=>i.type==='audio'))slots.audio={accept:'audio',key:'audio',required:true,max:1,list:false};
    const model:ModelSpec={...wan,output:app.output,id:app.id,name:app.name,slots};
    expect(fitsApp(app,model),app.id).toBe(true);
    const files:Record<string,Media>={};
    for(const i of app.inputs)if(i.type==='image'||i.type==='video'||i.type==='audio'){
      files[i.id]={blob:new Blob([i.id]),url:'blob:test',name:i.id,kind:i.type};
    }
    const fields=appFiles(app,model,files);
    expect(mediaConflict(model,fields),app.id).toBe('');
    expect([fields.start,fields.end,...fields.references??[]].filter(Boolean).map(x=>x!.name)).toEqual(images.map(i=>i.id));
    expect(fields.audio?.name).toBe(files.audio?.name);
    expect(fields.video?.name).toBe(files.video?.name);
    const answers=Object.fromEntries(app.inputs.map(i=>[i.id,i.initial||'sample']));
    expect(fillPrompt(app.prompt,answers)).not.toMatch(/\{\w+\}/);
    expect(fitsApp(app,browserSpeech)).toBe(false);
    if(images.length || files.audio || files.video)expect(fitsApp(app,pixelArt)).toBe(false);
  }
});

it('routes a picture to a start-frame-only model and keeps endpoints together',()=>{
  const app=APPS.find(a=>a.id==='headshot')!;
  const start={accept:'image',key:'start',required:true,max:1,list:false} as const;
  const model:ModelSpec={...wan,output:'image',slots:{start}};
  const photo:Media={blob:new Blob(['photo']),url:'blob:test',name:'photo',kind:'image'};
  expect(fitsApp(app,model)).toBe(true);
  expect(appFiles(app,model,{photo}).start?.name).toBe('photo');
  expect(fitsApp(APPS.find(a=>a.id==='start-end')!,wan)).toBe(false);
});
