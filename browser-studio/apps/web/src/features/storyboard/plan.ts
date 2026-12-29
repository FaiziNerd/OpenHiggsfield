import type { Character, Project, Shot } from '@openhiggsfield/contracts';
import { addClip, breakdown, newEdit, newId, newProject, newShot, syncAnimatic, type Edit } from '@openhiggsfield/studio-core';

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
  return newProject({title:title.trim()||'Storyboard',aspect,look,characters,shots:shots.map((s, i)=>({...s,id:newId('shot'),
    title: /^Frame \d+$/.test(s.title) ? 'Frame ' + (i + 1) : s.title,
    characterIds:characters.map(c=>c.id)})),extras:{storyboard:true}});
}

export interface AnimaticSound {
  assetId: string;
  name: string;
  full: number;
  delay: number;
  volume: number;
}
export interface AnimaticMix { soundtrack?: AnimaticSound; shots?: (AnimaticSound | undefined)[] }
export function animatic(project:Project,assets:string[],mix:AnimaticMix = {}) {
  if(!project.shots.length || project.shots.length!==assets.length || assets.some(id=>!id)) throw Error('Each frame needs an image.');
  let edit: Edit = {...newEdit(project.title),aspect:project.aspect};
  const sound = (source?: AnimaticSound, shotId?: string) => {
    if (!source) return;
    const { assetId, name, full, volume, delay } = source;
    if (!assetId || !Number.isFinite(full) || full <= 0 || !Number.isFinite(volume) || volume < 0 || volume > 1 ||
      !Number.isFinite(delay) || delay < 0) throw Error('Check the sound duration, start and volume.');
    edit.sounds.push({ id: newId('clip'), assetId, name, kind: 'audio', full, from: 0, length: full, start: 0, volume, follow: { shotId, delay } });
  };
  sound(mix.soundtrack);
  for(const [i,shot] of project.shots.entries()){
    edit=addClip(edit,{assetId:assets[i]!,kind:'image',name:shot.title,length:shot.durationSec,full:shot.durationSec});
    const clip=edit.clips[i]!;
    sound(mix.shots?.[i], clip.id);
    edit.captions=[...edit.captions??[],{id:newId('caption'),shotId:clip.id,start:clip.start,length:clip.length,text:shot.action}];
  }
  return syncAnimatic(edit);
}
