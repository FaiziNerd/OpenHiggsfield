import type { AppData } from '@openhiggsfield/catalog';
import type { GenerateRequest, ModelSpec } from '@openhiggsfield/contracts';
import { input, type Media } from '../../kit/media.ts';

/** Match the form's file requirements before showing a model. */
export function fitsApp(app:AppData,model:ModelSpec):boolean {
  if(app.output!==model.output)return false;
  const needed=app.inputs.filter(i=>!i.optional);
  const images=needed.filter(i=>i.type==='image').length;
  const slots=model.slots;
  if(needed.some(i=>i.type==='video') ? !slots.video : slots.video?.required)return false;
  if(needed.some(i=>i.type==='audio') ? !slots.audio : slots.audio?.required)return false;
  if(app.output==='audio')return /sound|sfx|effect/i.test(model.id+' '+model.name) && !model.voice;
  if(!model.promptKey && !/\b(cutout|upscale)\b/.test(model.id))return false;
  if(!images)return !slots.start?.required && !slots.end?.required && !slots.references?.required;
  if(needed.some(i=>i.id==='end'))return Boolean(slots.start && slots.end);
  if(slots.end?.required)return false;
  if(images===1)return Boolean(slots.start||slots.references);
  return (slots.references?.max ?? 0)>=images && !slots.start?.required;
}

export function appFiles(app:AppData,model:ModelSpec,media:Record<string,Media|undefined>): Partial<GenerateRequest> {
  const files:Partial<GenerateRequest>={};
  const pictures=app.inputs.filter(i=>i.type==='image'&&i.id!=='end')
    .flatMap(i=>media[i.id]?[input(media[i.id])!]:[]);
  if(media.video)files.video=input(media.video);
  if(media.audio)files.audio=input(media.audio);
  if(media.end)files.end=input(media.end);
  if(pictures.length===1&&model.slots.start)files.start=pictures[0]!;
  else if(pictures.length)files.references=pictures;
  return files;
}
