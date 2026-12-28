import type { Character, Project, Shot } from '@openhiggsfield/contracts';
import { addClip, breakdown, newEdit, newId, newProject, newShot } from '@openhiggsfield/studio-core';

const framing = ['wide','medium','close-up','insert','medium','wide','insert','close-up'] as const;
const moves = ['static','tracking','dolly-in','static','arc-left','crane-up','static','dolly-out'];
/** Group complete sentences so choosing fewer panels never truncates the story. */
export function plan(text:string,manual:boolean,count:number) {
  const lines = text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if (!lines.length) throw Error('Enter a brief or write one line per frame.');
  if (manual) {
    if (lines.length>8) throw Error('Manual mode supports eight lines. Combine lines or use Auto.');
    return lines.map((line,i)=>newShot({title:'Frame '+(i+1),action:line,framing:framing[i]!,move:moves[i]!}));
  }
  const shots=breakdown(text);
  if (!shots.length) throw Error('Add an action after the scene heading.');
  if (!Number.isInteger(count) || count<1 || count>8) throw Error('Choose one to eight frames.');
  return Array.from({length:count},(_,i)=>{
    const start=Math.floor(i*shots.length/count);
    const end=Math.max(start+1,Math.floor((i+1)*shots.length/count));
    const batch=shots.slice(start,end);
    const seed=batch[0]!;
    return newShot({title:'Frame '+(i+1),action:batch.map(b=>b.action).join(' '),
      durationSec: Math.min(12,batch.reduce((total,s)=>total+s.durationSec,0)),
      framing:seed.framing==='medium' ? framing[i]! : seed.framing,
      move:seed.move==='static'?moves[i]!:seed.move});
  });
}

export function storyProject(title:string,aspect:string,look:string,shots:Shot[],characters:Character[]) {
  return newProject({title:title.trim()||'Storyboard',aspect,look,characters,shots:shots.map(s=>({...s,id:newId('shot'),
    characterIds:characters.map(c=>c.id)})),extras:{storyboard:true}});
}

export function animatic(project:Project,assets:string[]) {
  if(!project.shots.length || project.shots.length!==assets.length || assets.some(id=>!id)) throw Error('Each frame needs an image.');
  let edit={...newEdit(project.title),aspect:project.aspect};
  for(const [i,shot] of project.shots.entries()){
    edit=addClip(edit,{assetId:assets[i]!,kind:'image',name:shot.title,length:shot.durationSec,full:shot.durationSec});
    const clip=edit.clips[i]!;
    edit.captions=[...edit.captions??[],{id:newId('caption'),start:clip.start,length:clip.length,text:shot.action}];
  }
  return edit;
}
