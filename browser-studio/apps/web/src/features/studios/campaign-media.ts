import { toast } from '@openhiggsfield/ui';
import { del, get, set } from 'idb-keyval';
import { useEffect, useRef, useState } from 'react';
import { toMedia, type Media } from '../../kit/media.ts';
import type { Photo } from './ads/document.ts';

export function useCampaignMedia(slot:'product'|'presenter') {
  const key='openhiggsfield.campaign.'+slot+'-photo';
  const [file,attach]=useState<Media>();
  const picked=useRef(false);
  useEffect(()=>{
    let active=true;
    void get<Photo>(key).then(saved=>{
      if(active && !picked.current && saved)attach(toMedia(saved.blob,saved.name));
    }).catch(()=>{if(active)toast('The saved '+slot+' photo could not open. Choose it again.',{bad:true});});
    return ()=>{active=false;};
  },[key,slot]);
  function photo(next?:Media) {
    picked.current=true;
    attach(next);
    void (next ? set(key,{name:next.name,blob:next.blob}) : del(key)).catch(()=>
      toast('The '+slot+' photo could not be saved. Free some space and try again.',{bad:true}));
  }
  useEffect(()=>()=>{if(file)URL.revokeObjectURL(file.url);},[file]);
  return [file,photo] as const;
}
