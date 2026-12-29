import { centered } from '../../../kit/framing.tsx';
import { newEdit, newId, parseCaptions, previewAsset, sentences, type Caption, type CaptionStyle, type Edit } from '@openhiggsfield/studio-core';
import type { WorldId } from '@openhiggsfield/scenes';
import { createStore, get, set } from 'idb-keyval';

export interface Sound { name:string; file:Blob; seconds:number }
export interface Scene {
  id:string; text:string; description:string; world?:WorldId; start:number; end:number;
  picture?:{file:Blob; key?:string}; speech?:(Sound & {key:string}); error?:string; retryPicture?:boolean;
}
export interface Episode {
  id:string; title:string; topic:string; draft:string; url:string; script:string; scenes:Scene[]; selected:number;
  aspect:string; palette:string; illustrator:string; narrator:string; voice:string; speed:string;
  narration?:Sound; bed?:Sound; level:number; style:CaptionStyle; captions:boolean; target:number; writer?:string;
}
export interface Series { title:string; episodes:Episode[]; active:number; tab:'source'|'edit'|'finish' }
export const localVoice = 'browser-voice/kokoro-82m';
export const example = 'A light moved across the water.\nThe last ferry had already left the harbour.\nThen the moon rose above the mountains.';
export function episode(title:string,topic='',draft=''):Episode {
  return {id:newId('episode'),title,topic,draft,url:'',script:'',scenes:[],selected:0,
    aspect:'9:16',palette:'dusk',illustrator:'stage',narrator:localVoice,voice:'af_heart',speed:'1',
    level:0.18,style:'box',captions:true,target:30};
}
export function variant(show:Series):Series {
  const source=show.episodes[show.active]!;
  const copy={...source,id:newId('episode'),title:source.title+' · variant'};
  return {...show,active:show.episodes.length,episodes:[...show.episodes,copy]};
}
export function patch(show:Series,change:Partial<Episode>):Series {
  return {...show,episodes:show.episodes.with(show.active,{...show.episodes[show.active]!,...change})};
}
export function changeScene(ep:Episode,index:number,change:Partial<Scene>):Episode {
  return {...ep,scenes:ep.scenes.with(index,{...ep.scenes[index]!,error:undefined,retryPicture:undefined,...change})};
}

const ms=(n:number)=>Math.round(1000*n)/1000;
export function fromCues(cues:Pick<Caption,'text'|'start'|'length'>[]):Scene[] {
  if(!cues.length)throw Error('No lines found. Add a script or a clearer recording.');
  if(cues.length>200)throw Error('Choose a shorter section of up to 200 lines.');
  return cues.map(({text,start,length})=>({
    id:newId('line'),text:text.trim(),description:text.trim(),start:ms(start),end:ms(start+length),
  }));
}
export function fromScript(text:string,seconds?:number):Scene[] {
  if(!text.trim())throw Error('Write a script or open a document first.');
  if(text.length>30000)throw Error('Select up to 30,000 characters for this episode.');
  if(/\d+:\d+[.,]\d+\s*-->/.test(text))return fromCues(parseCaptions(text));
  const lines=sentences(text);
  const lengths=lines.map(line=>Math.max(2,line.split(/\s+/).length/2.5));
  const total=lengths.reduce((sum,n)=>sum+n,0);
  let cursor=0;
  return fromCues(lines.map((text,i)=>{
    const start=cursor;
    cursor+=lengths[i]!*(seconds===undefined?1:seconds/total);
    return {text,start,length:cursor-start};
  }));
}
export const voiceKey=(ep:Episode,s:Scene)=>JSON.stringify([ep.narrator,ep.voice,ep.speed,s.text]);
export const artKey=(ep:Episode,s:Scene)=>JSON.stringify([ep.illustrator,s.description,ep.aspect,
  ...(ep.illustrator==='stage'?[ep.palette,s.world]:[])]);
export const hasPicture=(ep:Episode,s:Scene)=>!!s.picture&&(!s.picture.key||s.picture.key===artKey(ep,s));
export const hasVoice=(ep:Episode,s:Scene)=>!!ep.narration||s.speech?.key===voiceKey(ep,s);
export const ready=(ep:Episode,s:Scene)=>!s.error&&hasPicture(ep,s)&&hasVoice(ep,s);
export const duration=(ep:Episode)=>Math.max(ep.narration?.seconds??0,ep.scenes.at(-1)?.end??0);
export const captions=(ep:Episode):Caption[]=>ep.scenes.map(s=>({id:s.id,text:s.text,start:s.start,length:ms(s.end-s.start)}));

/** Extend only where needed. Later lines keep their gaps and can never cut off the new voice. */
export function withSpeech(ep:Episode,i:number,sound:Sound):Episode {
  const current=ep.scenes[i]!;
  const extension=Math.max(0,Math.ceil(sound.seconds*1000)/1000-ms(current.end-current.start));
  return {...ep,scenes:ep.scenes.map((s,n)=>n<i?s:n===i?{
    ...s,speech:{...sound,key:voiceKey(ep,s)},end:ms(s.end+extension),error:undefined,
  }:{...s,start:ms(s.start+extension),end:ms(s.end+extension)})};
}

export function timingError(ep:Episode):string {
  if(!ep.scenes.length)return 'Add a script or narration first.';
  for(const [i,s] of ep.scenes.entries()){
    if(!s.text.trim())return 'Add words to scene '+(i+1)+' or remove it.';
    if(!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<0||s.end<=s.start)
      return 'Check the start and end of scene '+(i+1)+'.';
    if(i&&ep.scenes[i-1]!.end>s.start)return 'Scene '+(i+1)+' starts before the previous line ends.';
    if(!ep.narration&&s.speech?.key===voiceKey(ep,s)&&ms(s.end-s.start)<s.speech.seconds-0.0001)
      return 'Extend scene '+(i+1)+' to fit the voice ('+s.speech.seconds.toFixed(3)+' s).';
  }
  if(duration(ep)>600)return 'Split this into episodes of up to ten minutes.';
  return '';
}

/** Picture changes follow caption starts. Hold the previous picture over pauses and preserve the whole recording. */
export function compose(ep:Episode) {
  const issue=timingError(ep);
  if(issue)throw Error(issue);
  const pending=ep.scenes.findIndex(s=>!ready(ep,s));
  if(pending>=0)throw Error('Finish scene '+(pending+1)+' first.');
  const inputs:ReturnType<typeof previewAsset>[]=[];
  const add=(blob:Blob)=>{const media=previewAsset(blob);inputs.push(media);return media.id;};
  const edit:Edit={...newEdit(ep.title),aspect:ep.aspect,captionStyle:ep.style,captions:ep.captions?captions(ep):[]};
  const play=(sound:Sound,start:number,volume:number)=>{
    edit.sounds.push({id:newId('clip'),assetId:add(sound.file),name:sound.name,kind:'audio',start,volume,from:0,follow:{delay:start},
      length:Math.min(sound.seconds,duration(ep)-start),full:sound.seconds});
  };
  if(ep.narration)play(ep.narration,0,1);
  if(ep.bed)play(ep.bed,0,ep.level);
  ep.scenes.forEach((s,i)=>{
    const start=i===0?0:s.start;
    const length=(ep.scenes[i+1]?.start??duration(ep))-start;
    edit.clips.push({id:newId('clip'),assetId:add(s.picture!.file),kind:'image',start,from:0,name:'Scene '+(i+1),
      length,full:length,volume:0,framing:{...centered}});
    if(!ep.narration)play(s.speech!,s.start,1);
  });
  return {edit,release:()=>inputs.forEach(item=>item.release())};
}

let store:ReturnType<typeof createStore>|undefined;
const db=()=>store??=createStore('openhiggsfield-episodes','series');
export const loadSeries=(key:string)=>get<Series>(key,db());
export const saveSeries=(key:string,show:Series)=>set(key,show,db());
