import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Field, Range, Segments, toast } from '@openhiggsfield/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DraftActions, useDraftSave, useTimelineHistory } from '../../kit/timeline-history.tsx';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { fileName, picture, save, toMedia, type Media } from '../../kit/media.ts';
import { ratioOf } from '../../kit/local.ts';
import { Results, useMade } from '../../kit/results.tsx';
import { Art } from '../../kit/scene.tsx';
import { first, paint, type Design } from './paint.ts';
import { draft, dropVersion, frames, history, initial, issue, keepVersion, locate, saveDraft, scene, startOf, templates, type Composition, type Scene, type Tab, type Version } from './project.ts';
import { Layers, Timing } from './controls.tsx';
import './style.css';

function Logo({ mark, change }: { mark?: Scene['mark']; change: (file?: Media) => void }) {
  const [file, select] = useState<Media>();
  useEffect(() => {
    if (!mark) { select(undefined); return; }
    const media = toMedia(mark.blob, mark.name);
    select(media);
    return () => URL.revokeObjectURL(media.url);
  }, [mark]);
  return <MediaSlot accept="image" label="Upload your logo" value={file} onChange={change} />;
}
const previousDesign = () => {
  try { return JSON.parse(localStorage.getItem('openhiggsfield.motion.design.v1') ?? 'null') as Design | null; }
  catch { return null; }
};
export default function MotionDesign() {
  const [base] = useState(() => initial(previousDesign() ?? first));
  const [ready, open] = useState(false);
  const [versions, list] = useState<Version[]>([]);
  const [warning, warn] = useState('');
  const [panel, tab] = useState<Tab>('design');
  const [playing, play] = useState(false);
  const [at, seek] = useState(0);
  const [selection, pick] = useState<string>();
  const [progress, tell] = useState<number>();
  const [logos, load] = useState(new Map<Blob, ImageBitmap>());
  const active = useRef<AbortController>(undefined);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sample = useRef<HTMLCanvasElement>(null);
  const headline = useRef<HTMLTextAreaElement>(null);
  const timeline = useRef<HTMLInputElement>(null);
  const entry = location.hash.split('?')[0];
  const designer = entry === '#/ai-motion-designer';
  const intro = designer || entry === '#/ai-motion-design';
  const made = useMade(c => c.from === 'motion-design');
  const busy = progress !== undefined;
  const changes = useTimelineHistory(base, ready && !busy, () => play(false));
  const project = changes.current;
  const update = (next: Composition) => { play(false); changes.update(next); };
  const total = frames(project);
  useEffect(() => { if (at >= total) seek(total - 1); }, [total, at]);
  const position = playing ? undefined : at;
  const paused = useRef(at);
  if (position !== undefined) paused.current = at;
  const session = useMemo(() => ({ project, at: paused.current, panel, selection }), [project,position,panel,selection]);
  const saving = useDraftSave(session, ready && !warning, saveDraft);
  const { index, scene: design, frame, t } = locate(project, at);
  const count = design.seconds * project.fps;
  const ratio = ratioOf(project.aspect);
  const missing = project.scenes.some(d => d.mode === 'logo' && d.mark && !logos.has(d.mark.blob));
  const problem = project.scenes.findIndex(d => !!issue(d));
  const error = problem < 0 ? '' : 'Scene ' + (problem+1) + ' · ' + issue(project.scenes[problem]!);
  const jump = (n: number) => { play(false); seek(Math.max(0, Math.min(total - 1, n))); };
  const change = (patch: Partial<Scene>) => {
    play(false);
    const next = { ...project, scenes: project.scenes.with(index, { ...design, ...patch }) };
    if (patch.seconds) seek(startOf(next,index) + Math.round(t * (patch.seconds*project.fps-1)));
    update(next);
  };
  function arrange(next: Scene[], i: number) {
    const p = { ...project, scenes: next };
    play(false); update(p); seek(startOf(p,i)+Math.floor(.55*next[i]!.seconds*p.fps));
  }
  function swap(by: number) {
    const next = [...project.scenes];
    next.splice(index+by,0,...next.splice(index,1));
    arrange(next,index+by);
  }
  function restore(p: Composition) {
    play(false); update(p); seek(Math.floor(p.scenes[0]!.seconds*p.fps*.55)); tab('design');
  }
  useEffect(() => {
    let here = true;
    void Promise.all([draft(), history()]).then(([p, saved]) => {
      if (!here) return;
      changes.reset(p?.project ?? base);
      seek(p?.at ?? Math.floor(base.scenes[0]!.seconds * base.fps * .55));
      tab(p?.panel ?? 'design');
      pick(p?.selection);
      list(saved);
      play(!p && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    }).catch(() => {
      if (here) warn('The saved designs could not be opened. Check storage and reload before editing.');
    }).finally(() => { if (here) open(true); });
    return () => { here = false; active.current?.abort(); };
  }, []);
  useEffect(() => {
    const marks = new Set(project.scenes.flatMap(d => d.mark ? [d.mark.blob] : []));
    let cancelled = false;
    for (const [file, image] of logos) if (!marks.has(file)) { image.close(); logos.delete(file); }
    for (const blob of marks) if (!logos.has(blob)) {
      void picture(blob).then(image => {
        if (cancelled) image.close();
        else load(map => new Map(map).set(blob, image));
      }).catch(() => { if (!cancelled) toast('The logo could not be opened. Choose a readable picture.', { bad: true }); });
    }
    return () => { cancelled = true; };
  }, [project,logos]);
  const available = useRef(logos); available.current = logos;
  useEffect(() => () => { for (const image of available.current.values()) image.close(); }, []);
  useEffect(() => {
    if (!playing || busy || error || missing) return;
    const began = performance.now(), offset = at;
    let timer = 0;
    const tick = (now: number) => {
      seek((offset + Math.floor((now-began)*project.fps/1000)) % total);
      timer = requestAnimationFrame(tick);
    };
    timer = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(timer);
  }, [playing,busy,error,missing,project.fps,total]);
  function draw(target: HTMLCanvasElement, n: number) {
    const point = locate(project, n);
    const logo = point.scene.mark && logos.get(point.scene.mark.blob);
    paint(target,point.scene,point.t,logo);
  }
  useEffect(() => {
    if (ready && canvas.current && !issue(design)) draw(canvas.current,at);
  }, [ready,design,project,at,logos]);
  useEffect(() => {
    const preview = sample.current;
    if (ready && preview && preview.getBoundingClientRect().bottom > 0) paint(preview,templates['Data story']!,t);
  }, [ready,entry,t]);
  function focusEditor(target:'headline'|'timeline') {
    play(false);
    if (target === 'headline') tab('design');
    requestAnimationFrame(() => {
      const field = target === 'headline' ? headline.current : timeline.current;
      field?.focus({preventScroll:true});
      field?.scrollIntoView({block:'center'});
    });
  }
  const currentProject = useRef(project); currentProject.current = project;
  async function snapshot() {
    if (!canvas.current || error || missing) return;
    play(false);
    const thumbnail = Object.assign(document.createElement('canvas'), { width: 224, height: Math.round(224 / ratio) });
    thumbnail.getContext('2d')!.drawImage(canvas.current,0,0,thumbnail.width,thumbnail.height);
    try {
      const version = await keepVersion({ id: crypto.randomUUID(), saved: Date.now(), project, thumbnail: thumbnail.toDataURL('image/jpeg',.8) });
      list(items => [version,...items]);
      if (currentProject.current === project) changes.replace({ ...project, parent: version.id });
      toast('Version saved in this browser.');
    } catch { toast('The version could not be saved. Check available storage.', { bad:true }); }
  }
  async function render(still=false) {
    if (busy || error || missing || !canvas.current) return;
    play(false); tell(0);
    const controller = new AbortController(); active.current=controller;
    try {
      const {movieSize,writeMovie}=await import('@openhiggsfield/on-device');
      // The preview already has the full output resolution. Take PNG pixels
      // directly from it so a second canvas cannot rasterize the text differently.
      const out=still ? canvas.current : Object.assign(document.createElement('canvas'),movieSize(ratio,1280));
      await document.fonts.ready;
      const blob=still ? await new Promise<Blob>((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('Snapshot failed.')))) :
        await writeMovie({canvas:out,seconds:total/project.fps,fps:project.fps,signal:controller.signal,onProgress:tell,
          draw:(_t,s) => draw(out, Math.round(s*project.fps))});
      controller.signal.throwIfAborted();
      const title = project.name.trim() || design.text;
      await addCreation(blob,{ kind:still?'image':'video',from:'motion-design',modelName:'Motion Design',prompt:title, aspect:project.aspect,
        ...(still ? {} : { duration:String(total/project.fps) }) });
      save(blob,fileName(title,blob.type));
      toast('Saved to your library.');
    } catch (e) { if (!controller.signal.aborted) toast((e as Error).message,{bad:true}); }
    finally { tell(undefined); }
  }
  if (!ready) return <p className="page">Opening motion designs…</p>;
  return <div className="page md-page" data-intro={intro || undefined}>
    {intro ? <section className={designer ? 'md-intro md-designer' : 'md-intro md-design'}>
      {designer && <Art name="Folded light" scene={{world:'silk', mood:'teal'}} />}
      <h1>{designer ? 'Motion in layers' : 'Motion Design'}</h1>
      <p>{designer ? 'Shape a title, chart or logo with layers and timing curves. Preview each frame before you export.' :
        'Animate your titles, charts and logos. Adjust the timing of each layer and save editable versions of your project in this browser.'}</p>
      <button type="button" className="btn btn-lime" disabled={busy} onClick={() => focusEditor('headline')}>Edit title</button>
      {designer ? <button type="button" className="md-jump" disabled={busy} onClick={() => focusEditor('timeline')}>Inspect timeline ↓</button> :
        <div className="md-example">
          <canvas ref={sample} aria-label="Data story template example" width={1248} height={616} />
        </div>}
    </section> : <div className="center"><small>TYPE　/　DATA　/　IDENTITY</small><h1 className="display page-title">Motion Design</h1>
      <p className="dim">Animate a title, chart or logo. Save editable versions in this browser.</p></div>}
    {warning && <p role="alert">{warning}</p>}
    <div className="md-grid" onPointerDownCapture={changes.separate}>
      <fieldset className="stack md-composition" disabled={busy}>
        {!warning && <DraftActions controls={changes} save={saving}/>}
        <div className="md-canvas"><canvas aria-label="Motion preview" ref={canvas} width={Math.round(1280*Math.min(1,ratio))} height={Math.round(1280/Math.max(1,ratio))}/></div>
        <div className="md-track"><Button disabled={!!error || missing} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</Button>
          <input ref={timeline} type="range" aria-label="Preview position" min={0} max={total-1} step={1} value={at} onChange={e=>jump(+e.target.value)} />
          <span>{(at/project.fps).toFixed(2)} / {total/project.fps}s</span></div>
        <div className="row wrap between">
          <div className="row"><Button size="small" disabled={at === 0} onClick={()=>jump(at-1)}>Previous frame</Button>
            <Button size="small" disabled={at === total-1} onClick={()=>jump(at+1)}>Next frame</Button></div>
          <span className="small dim">Frame {at + 1} / {total}</span>
        </div>
        <div className="md-scenes" role="group" aria-label="Scenes">{project.scenes.map((d,i) =>
          <button key={d.id} aria-pressed={index===i} style={{ flexGrow:d.seconds }} onClick={()=>jump(startOf(project,i)+Math.floor(.55*d.seconds*project.fps))}>
            <span>{i+1} · {d.mode}</span><small>{d.seconds}s</small>
          </button>)}</div>
        <div className="row wrap">
          <Button size="small" onClick={()=>arrange([...project.scenes,scene()],project.scenes.length)}>Add scene</Button>
          <Button size="small" onClick={()=>arrange(project.scenes.toSpliced(index+1,0,scene(design)),index+1)}>Duplicate</Button>
          <Button size="small" disabled={!index} onClick={()=>swap(-1)}>Earlier</Button>
          <Button size="small" disabled={index===project.scenes.length-1} onClick={()=>swap(1)}>Later</Button>
          <Button size="small" disabled={project.scenes.length<2} onClick={()=>arrange(project.scenes.toSpliced(index,1),Math.max(0,index-1))}>Remove scene</Button>
        </div>
      </fieldset>
      <fieldset disabled={busy} className="panel stack md-form">
        <div className="row between wrap"><strong>Scene {index+1}</strong><small className="dim">Frame {frame+1} of {count}</small></div>
        <Segments label="Edit motion" value={panel} onChange={v=>{play(false);tab(v);}} options={[[ 'design','Design'],['layers','Layers'],['curve','Curve'],['versions','Versions']]} />
        {panel==='design' && <>
          <Field label="Apply template"><select className="input" value="" onChange={e=>{
            const d=templates[e.target.value]; if (!d) return;
            arrange(project.scenes.with(index,scene({ ...d,seconds:design.seconds })),index);
          }}><option value="">Choose a template…</option>{Object.keys(templates).map(key=><option key={key}>{key}</option>)}</select></Field>
          <Segments label="Animation" value={design.mode} onChange={mode=>change({mode})} options={[[ 'type','Type'],['chart','Chart'],['logo','Logo']]}/>
          <Field label="Headline"><textarea ref={headline} className="input" rows={2} maxLength={128} value={design.text} onChange={e=>change({text:e.target.value})}/></Field>
          <Field label="Eyebrow"><input className="input" maxLength={62} value={design.label} onChange={e=>change({label:e.target.value})}/></Field>
          {design.mode==='chart' && <Field label="Data · Label, value"><textarea className="input" rows={4} value={design.rows} maxLength={650} onChange={e=>change({rows:e.target.value})}/></Field>}
          {design.mode==='logo' && <Logo mark={design.mark} change={file=>{
            if(file)URL.revokeObjectURL(file.url);
            change({ mark: file && { blob:file.blob, name:file.name } });
          }}/>}
          <div className="row wrap">{(['accent','ink','background'] as const).map(key=><Field key={key} label={key}><input type="color" value={design[key]} onChange={e=>change({[key]:e.target.value})}/></Field>)}</div>
          <Range label="Duration" value={design.seconds} min={2} max={15} show={design.seconds+' s'} onChange={seconds=>change({seconds})}/>
          <Range label="Entrance speed" value={design.speed} min={.8} max={2} step={.1} show={design.speed+'×'} onChange={speed=>change({speed})}/>
        </>}
        {panel==='layers' && <Layers selection={selection} pick={pick} key={design.id} layers={design.layers!} chart={design.mode!=='type'} change={layers=>change({layers})}/>}
        {panel==='curve' && <Timing curve={design.curve} change={curve=>change({curve})}/>}
        {panel==='versions' && <>
          <Field label="Variant name"><input className="input" maxLength={90} value={project.name} onChange={e=>update({...project,name:e.target.value})} /></Field>
          <Button onClick={()=>void snapshot()} disabled={!!error || missing}>Save version</Button>
          <small className="dim">Open a copy to try a variation. Each version includes its source logos and all scenes.</small>
          <div className="md-versions">{versions.map(v=><div key={v.id}>
            <img src={v.thumbnail} alt="" /><strong className="cut">{v.project.name}</strong>
            <small>V{v.number} · {v.project.scenes.length} scenes</small>
            <Button size="small" aria-label={'Open version '+v.number} onClick={()=>restore({...v.project,parent:v.id})}>Open copy</Button>
            <Button size="small" tone="plain" aria-label={'Delete version '+v.number} onClick={async()=>{
              if (!confirm('Delete this saved version? Your current draft stays open.')) return;
              try { await dropVersion(v.id); list(items=>items.filter(item=>item.id!==v.id)); }
              catch { toast('This version could not be removed.',{bad:true}); }
            }}>Delete</Button>
          </div>)}</div>
        </>}
        <div className="row wrap"><Segments label="Shape" value={project.aspect} onChange={aspect=>update({...project,aspect})} options={[['16:9','16:9'],['9:16','9:16'],['1:1','1:1']]}/>
          <select className="chip" aria-label="Frame rate" value={project.fps} onChange={e=>{
            const fps=+e.target.value;play(false);seek(Math.min(Math.round(at*fps/project.fps),total*fps/project.fps-1));update({...project,fps});
          }}>{[24,30,60].map(n=><option value={n} key={n}>{n} fps</option>)}</select></div>
        {error && <p role="alert">{error}</p>}
        <div className="row wrap"><Button tone="lime" disabled={!!error || missing} onClick={()=>void render()}>Render video</Button>
          <Button disabled={!!error || missing} onClick={()=>void render(true)}>Save frame</Button>
          <Button onClick={()=>restore(initial())}>Reset</Button></div>
      </fieldset>
    </div>
    {busy && <div className="row"><progress value={progress} max={1}/><Button onClick={()=>active.current?.abort()}>Cancel</Button></div>}
    {!!made.length && <section className="section"><div className="section-head"><h2>Your renders</h2><a href="#/library">Library</a></div><Results list={made}/></section>}
  </div>;
}
