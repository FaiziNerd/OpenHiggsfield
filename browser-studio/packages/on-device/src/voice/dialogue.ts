import { speak } from './client.ts';
import { voices } from './files.ts';
import { levelSpeech, wave } from './kokoro.ts';

export interface DialogueLine { text:string; voice:string; speed:number; pauseMs:number }
interface Render {
  lines: DialogueLine[];
  signal: AbortSignal;
  localFiles?: boolean;
  onStatus:(label:string)=>void;
}
const rate=24000;
export function checkLines(lines:DialogueLine[]){
  if(!lines.length||lines.length>200||lines.reduce((sum,line)=>sum+line.text.length,0)>5000)
    throw Error('Enter up to 200 turns and 5,000 characters.');
  for(const [index,line] of lines.entries()){
    if(!/[a-z0-9]/i.test(line.text.normalize('NFKD')))throw Error('Use English words or numbers on line '+(index+1)+'.');
    if(!Object.hasOwn(voices,line.voice))throw Error('Select a supported voice.');
    if(!Number.isFinite(line.speed)||line.speed<.75||line.speed>1.5)throw Error('Choose a speed between 0.75× and 1.5×.');
    if(!Number.isInteger(line.pauseMs)||line.pauseMs<0||line.pauseMs>10000)throw Error('Choose a pause of up to ten seconds.');
  }
}

/** One cache per open editor, keyed by the inputs to inference. Changing a
 * pause or the order of lines only requires another sample-accurate assembly. */
export function dialogueRenderer(infer:typeof speak=speak){
  const clips=new Map<string,Blob>();
  return async ({lines,signal,localFiles,onStatus}:Render)=>{
    checkLines(lines);
    const key=(line:DialogueLine)=>JSON.stringify([line.text,line.voice,line.speed]);
    const used=new Set(lines.map(key));
    for(const id of clips.keys())if(!used.has(id))clips.delete(id);
    const timing:{start:number;length:number}[]=[];
    const parts:Int16Array<ArrayBuffer>[]=[];
    let offset=0,reused=0;
    for(const [index,line] of lines.entries()){
      signal.throwIfAborted();
      const update=(note:string)=>onStatus('Line '+(index+1)+' of '+lines.length+' · '+note);
      const id=key(line);
      let sound=clips.get(id);
      if(!sound){
        const rendered=await infer({...line,signal,localFiles,onStatus:update});
        signal.throwIfAborted();
        sound=await levelSpeech(rendered,-3);
        clips.set(id,sound);
      }else{
        reused++;update('Using saved take');
      }
      const audio=new Int16Array(await sound.arrayBuffer(),44);
      const pause=(index+1<lines.length?line.pauseMs:0)*(rate/1000);
      timing.push({start:offset/rate,length:audio.length/rate});
      offset+=audio.length+pause;
      if(offset>rate*30*60)throw Error('Shorten the conversation to less than 30 minutes.');
      parts.push(audio);
      if(pause)parts.push(new Int16Array(pause));
    }
    signal.throwIfAborted();
    const joined=new Int16Array(offset);
    let cursor=0;
    for(const part of parts){joined.set(part,cursor);cursor+=part.length;}
    return {file:wave([joined]),timing,reused};
  };
}
