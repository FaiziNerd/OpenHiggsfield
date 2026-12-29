import { useState } from 'react';
import type { Media } from './media.ts';

interface Fields {
  answers: Record<string,string>;
  media: Record<string,Media | undefined>;
}
// Keep unfinished forms in this tab while navigating. Never serialize uploads
// into the URL or browser storage. Release previews as drafts are evicted.
const recent = new Map<string,Fields>();
function remember(key:string,next?:Fields) {
  const old=recent.get(key);
  if(old) for(const [id,file] of Object.entries(old.media)) {
    if(file && file.url!==next?.media[id]?.url) URL.revokeObjectURL(file.url);
  }
  recent.delete(key);
  if(next) recent.set(key,next);
  if(recent.size>8)remember(recent.keys().next().value!);
}

/** The form must be keyed by the app or effect id, so React resets it on navigation. */
export function useFormMemory(key:string,defaults:Record<string,string>={}) {
  const empty={answers:defaults,media:{}};
  const [form,setForm]=useState<Fields>(()=>recent.get(key) ?? empty);
  const save=(fields:Fields)=>{ remember(key,fields);setForm(fields); };
  return {
    ...form,
    dirty:recent.has(key),
    setAnswer:(id:string,value:string)=>save({...form,answers:{...form.answers,[id]:value}}),
    setFile:(id:string,value:Media|undefined)=>save({...form,media:{...form.media,[id]:value}}),
    reset:()=>{remember(key);setForm(empty);}
  };
}
