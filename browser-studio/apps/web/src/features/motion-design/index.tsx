import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Field, Range, Segments, toast } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { fileName, picture, save, type Media } from '../../kit/media.ts';
import { useKept } from '../../kit/live.ts';
import { ratioOf } from '../../kit/local.ts';
import { Results, useMade } from '../../kit/results.tsx';
import { bars, first, paint, type Design } from './paint.ts';
import './style.css';

export default function MotionDesign(){
  const [design,set] = useKept<Design>('motion.design.v1',first);
  const [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [file,attach]=useState<Media>(); const [logo,bitmap]=useState<ImageBitmap>();
  const [at,seek]=useState(.55); const [progress,tell]=useState<number>();
  const active=useRef<AbortController>(undefined);
  const canvas=useRef<HTMLCanvasElement>(null);
  const made=useMade(c=>c.from==='motion-design');
  const busy=progress!==undefined;
  const change=(patch:Partial<Design>)=>set(d=>({...d,...patch}));
  const ratio=ratioOf(design.aspect);
  let error='';
  if(!design.text.trim() || design.text.split('\n').length>6) error='Enter one to six lines of type.';
  if(design.mode==='chart') try{bars(design.rows);}catch(e){error=(e as Error).message;}
  useEffect(()=>{
    if(!file) return;
    let current=true; let loaded:ImageBitmap|undefined;
    void picture(file.blob).then(img=>{
      if(current){loaded=img;bitmap(img);}else img.close();
    }).catch(()=>{if(current){attach(undefined); toast('Choose a readable picture.',{bad:true});}});
    return ()=>{current=false;loaded?.close();URL.revokeObjectURL(file.url);};
  },[file]);
  useEffect(()=>()=>active.current?.abort(),[]);
  useEffect(()=>{
    if(!playing || busy || error)return;
    let last=performance.now(), id=0;
    const tick=(now:number)=>{const dt=(now-last)/(design.seconds*1000);last=now;seek(t=>(t+dt)%1);id=requestAnimationFrame(tick);};
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[playing,busy,error,design.seconds]);
  useEffect(()=>{if(canvas.current && !error)paint(canvas.current,design,at,logo);},[design,logo,at,error]);
  async function render(still=false) {
    if(busy || error || !canvas.current) return;
    play(false); tell(0);
    const controller=new AbortController();active.current=controller;
    try{
      const {movieSize,writeMovie}=await import('@openhiggsfield/on-device');
      const out=Object.assign(document.createElement('canvas'),movieSize(ratio,1280));
      paint(out,design,at,logo);
      const blob=still ? await new Promise<Blob>((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('Snapshot failed.')))) :
        await writeMovie({canvas:out,seconds:design.seconds,fps:design.fps,signal:controller.signal,onProgress:tell,draw:t=>paint(out,design,t,logo)});
      controller.signal.throwIfAborted();
      await addCreation(blob,{kind:still?'image':'video',from:'motion-design',modelName:'Motion Design',prompt:design.text});
      save(blob,fileName(design.text,blob.type));
      toast('Saved to your library.');
    }catch(e){if(!controller.signal.aborted)toast((e as Error).message,{bad:true});}
    finally{tell(undefined);}
  }
  return <div className="page md-page">
    <div className="center"><small>TYPE　/　DATA　/　IDENTITY</small><h1 className="display page-title">Motion Design</h1>
      <p className="dim">Design a silent title, chart or logo reveal. Preview and render in this browser.</p></div>
    <div className="md-grid">
      <div className="stack">
        <div className="md-canvas"><canvas aria-label="Motion preview" ref={canvas} width={Math.round(1080*Math.min(1,ratio))} height={Math.round(1080/Math.max(1,ratio))}/></div>
        <div className="md-track"><Button disabled={busy || !!error} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</Button>
        <input type="range" aria-label="Preview position" min={0} max={1} step={.001} value={at} onChange={e=>{play(false);seek(+e.target.value);}}/>
        <span>{(at*design.seconds).toFixed(1)} / {design.seconds}s</span></div>
      </div>
      <fieldset disabled={busy} className="panel stack md-form">
        <Segments label="Animation" value={design.mode} onChange={mode=>{change({mode});seek(.55);}} options={[[ 'type','Type'],['chart','Chart'],['logo','Logo']]}/>
        <Field label="Headline"><textarea className="input" rows={2} maxLength={128} value={design.text} onChange={e=>change({text:e.target.value})}/></Field>
        <Field label="Eyebrow"><input className="input" maxLength={62} value={design.label} onChange={e=>change({label:e.target.value})}/></Field>
        {design.mode==='chart' && <Field label="Data · Label, value"><textarea className="input" rows={4} value={design.rows} maxLength={650} onChange={e=>change({rows:e.target.value})}/></Field>}
        {design.mode==='logo' && <MediaSlot accept="image" label="Upload your logo" value={file} onChange={f=>{bitmap(undefined);attach(f);}}/>}
        <div className="row wrap">{(['accent','ink','background'] as const).map(key=><Field key={key} label={key}><input type="color" value={design[key]} onChange={e=>change({[key]:e.target.value})}/></Field>)}</div>
        <div className="row wrap"><Segments label="Shape" value={design.aspect} onChange={aspect=>change({aspect})} options={[['16:9','16:9'],['9:16','9:16'],['1:1','1:1']]}/>
          <select className="chip" aria-label="Frame rate" value={design.fps} onChange={e=>change({fps:+e.target.value})}>{[24,30,60].map(n=><option value={n} key={n}>{n} fps</option>)}</select></div>
        <Range label="Duration" value={design.seconds} min={2} max={15} show={design.seconds+' s'} onChange={seconds=>change({seconds})}/>
        <Range label="Entrance speed" value={design.speed} min={.8} max={2} step={.1} show={design.speed+'×'} onChange={speed=>change({speed})}/>
        {error && <p role="alert">{error}</p>}
        <div className="row wrap"><Button tone="lime" disabled={!!error || !!(file&&!logo)} onClick={()=>void render()}>Render video</Button>
          <Button disabled={!!error || !!(file&&!logo)} onClick={()=>void render(true)}>Save frame</Button>
          <Button onClick={()=>{set(first);bitmap(undefined);attach(undefined);}}>Reset</Button></div>
      </fieldset>
    </div>
    {busy && <div className="row"><progress value={progress} max={1}/><Button onClick={()=>active.current?.abort()}>Cancel</Button></div>}
    {!!made.length && <section className="section"><div className="section-head"><h2>Your renders</h2><a href="#/library">Library</a></div><Results list={made}/></section>}
  </div>;
}
