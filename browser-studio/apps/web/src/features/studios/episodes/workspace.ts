import { useEffect, useRef, useState } from 'react';
import { loadSeries, saveSeries, type Series } from './plan.ts';

interface History { past:Series[]; now:Series; next:Series[] }
export function useWorkspace(key:string,initial:Series) {
  const [history,put]=useState<History>();
  const [warning,warn]=useState('');
  const [saved,mark]=useState<Series>();
  const revision=useRef(0);
  const requested=useRef<Series>(undefined);
  const group=useRef<string>(undefined);
  const persist=async(show:Series)=>{
    const current=++revision.current;
    requested.current=show;
    mark(undefined);
    try{
      await saveSeries(key,show);
      if(revision.current===current){mark(show);warn('');}
    }catch{
      if(revision.current===current)warn('Changes could not be saved. Free browser storage and save again before leaving.');
    }
  };
  useEffect(()=>{
    let here=true;
    void loadSeries(key).then(show=>{
      if(!here)return;
      requested.current=show;
      mark(show);
      put({past:[],now:show??initial,next:[]});
    }).catch(()=>{if(here)warn('Could not open your episodes. Check browser storage and reload.');});
    return ()=>{here=false;};
  },[key]);
  // An immediate undo must queue a write even if the preceding save is still in flight.
  useEffect(()=>{if(history&&requested.current!==history.now)void persist(history.now);},[history]);
  const commit=(now:Series,field?:string)=>{
    const merge=field!==undefined&&group.current===field;
    group.current=field;
    put(old=>old&&({past:merge?old.past:[...old.past.slice(-39),old.now],now,next:[]}));
  };
  const select=(now:Series)=>{group.current=undefined;put(old=>old&&({...old,now}));};
  const step=(redo:boolean)=>{
    group.current=undefined;
    put(old=>{
      if(!old)return old;
      const now=(redo?old.next:old.past).at(-1);
      if(!now)return old;
      return redo?{now,past:[...old.past,old.now],next:old.next.slice(0,-1)}
        :{now,past:old.past.slice(0,-1),next:[...old.next,old.now]};
    });
  };
  return {history,commit,step,select,persist,warning,saved:saved===history?.now};
}
