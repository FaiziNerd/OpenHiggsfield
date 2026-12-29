import { Button, Field, Segments, toast } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import { go } from '../../../kit/router.ts';
import { exportTimeline } from '../../../kit/edit-renderer/transport.ts';
import { newerDraft } from '../../../kit/shared-draft.ts';
import { addTake, begin, episode, move, parseScript, part, replaceScene, selected, seriesDraft, status,
  type Episode, type Part, type Series } from './script.ts';
import { Cast, Fields, Preview, Settings } from './details.tsx';
import { renderScene, timeline } from './render.ts';
import './style.css';

type Tab = 'scene' | 'cast' | 'script' | 'style';
export default function SeriesStudio({vertical}:{vertical:boolean}) {
  const key = vertical ? 'drama':'anime';
  const [show,set] = useState(()=>begin(vertical));
  const [shared] = useState(()=>seriesDraft(key));
  const [open,ready] = useState(false);
  const [warning,warn] = useState('');
  const [draft,write] = useState('');
  const [panel,tab] = useState<Tab>('scene');
  const [episodeAt,pick] = useState(0);
  const [sceneAt,select] = useState(0);
  const [problem,explain] = useState('');
  const [progress,report] = useState<{label:string;fraction:number}>();
  const job = useRef<AbortController>(undefined);
  // Another tab can remove the episode or scene that is selected here.
  const e = Math.min(episodeAt,show.episodes.length-1), ep = show.episodes[e]!;
  const i = Math.min(sceneAt,ep.scenes.length-1), scene = ep.scenes[i]!;
  const checked = ep.scenes.filter(s=>status(show,s)==='Ready').length;
  const busy = !!progress;
  useEffect(()=>{
    let here = true;
    const stop = shared.follow(set);
    void shared.load().then(saved=>{
      if (!here) return;
      if(saved) set(saved);
      write(saved?.script ?? show.script);
    }).catch(()=>{ if(here) warn('The saved series could not be opened. Reload before editing.'); })
      .finally(()=>{if(here)ready(true);});
    return ()=>{ here=false; stop(); job.current?.abort(); };
  },[shared]);
  useEffect(()=>{
    if (!open || warning) return;
    void shared.save(show).then(saved=>{ if(!saved) toast(newerDraft,{bad:true}); }).catch(()=>warn('The series could not be saved. Free space before closing this page.'));
  },[shared,open,show,warning]);
  function patch(data:Partial<Series>) { set({ ...show,...data }); }
  function change(data:Partial<Episode>) { patch({ episodes:show.episodes.with(e,{...ep,...data}) }); }
  function edit(data:Partial<Part>) { set(replaceScene(show,ep,scene,data)); }
  function jump(next:number,at=0) { pick(next);select(at);tab('scene');explain(''); }
  function importScript() {
    try {
      const parsed = parseScript(draft,show.sampleCast ? [] : show.cast);
      if (!confirm('Replace the episodes and their takes? Your shared cast and previously exported movies stay available.')) return;
      patch({...parsed,sampleCast:false,title:parsed.title || show.title});
      jump(0);
    } catch (err) { explain((err as Error).message); }
  }
  async function chooseFile(file:File) {
    try {
      if(file.size>600000)throw Error('Choose a shorter script under 600 KB.');
      write(await file.text());explain('');
    } catch(err) { explain((err as Error).message); }
  }
  async function run(single:boolean) {
    if (job.current) return;
    const control = job.current = new AbortController();
    let working = show;
    explain(''); tab('scene');
    try {
      for (const [n,row] of ep.scenes.entries()) {
        if (single ? n!==i : status(show,row)==='Ready') continue;
        select(n);
        const progress = (fraction:number)=>report({label:'Rendering scene '+(n+1)+' of '+ep.scenes.length,fraction});
        progress(0);
        try {
          const take = await renderScene(show,row,control.signal,progress);
          const done = (now:Series)=>addTake(now,ep,row,take);
          working = done(working); set(done);
        } catch (err) {
          if(control.signal.aborted) break;
          const failed = (now:Series)=>replaceScene(now,ep,row,{error:(err as Error).message});
          working = failed(working); set(failed);
        }
        if (control.signal.aborted) break;
      }
      const failed = working.episodes[e]!.scenes.findIndex(s=>s.error);
      if (failed>=0) select(failed);
    } finally { job.current=undefined;report(undefined); }
  }
  async function finish(download:boolean) {
    if (job.current) return;
    const control = job.current = new AbortController();
    const progress = (fraction:number)=>report({label:download?'Exporting episode':'Preparing the timeline',fraction});
    explain(''); progress(0);
    try {
      const cut = await timeline(show,ep);
      control.signal.throwIfAborted();
      if (!download) { go('editor/'+cut.id); return; }
      await exportTimeline(cut,control.signal,progress);
      if(!control.signal.aborted)toast('Episode saved to Library. Use Reopen edit to add sound.');
    } catch (err) { if(!control.signal.aborted)explain((err as Error).message); }
    finally {job.current=undefined;report(undefined);}
  }
  if (!open) return <p className="page">Opening episodes…</p>;
  return <div className="page series">
    <div className="series-head row between wrap">
      <div><small>{vertical?'SHORT DRAMA':'ANIME STUDIO'}</small><h1 className="display">Original Series</h1></div>
      <a href={vertical?'#/short-drama':'#/anime-studio'}>Build a shot list →</a>
    </div>
    <p className="dim">Plan episodes with a shared cast. Render silent animatics with 3D locations and caption cards in this browser.</p>
    {warning && <p role="alert">{warning}</p>}
    <fieldset disabled={busy} className="series-grid">
      <aside className="series-tree panel stack">
        <Field label="Series name"><input className="input" value={show.title} onChange={event=>patch({title:event.target.value})}/></Field>
        <Field label="Episode"><select className="input" value={e} onChange={event=>jump(+event.target.value)}>
          {show.episodes.map((item,n)=><option key={item.id} value={n}>{n+1} · {item.title}</option>)}
        </select></Field>
        <div className="row wrap">
          <Button size="small" onClick={()=>{patch({episodes:[...show.episodes,episode()]});jump(show.episodes.length);}}>Add episode</Button>
          <Button size="small" disabled={!e} onClick={()=>{patch({episodes:move(show.episodes,e,-1)});pick(e-1);}}>Earlier</Button>
          <Button size="small" disabled={e===show.episodes.length-1} onClick={()=>{patch({episodes:move(show.episodes,e,1)});pick(e+1);}}>Later</Button>
        </div>
        <Field label="Episode title"><input className="input" value={ep.title} onChange={event=>change({title:event.target.value})}/></Field>
        <div className="row between wrap"><strong>Scenes</strong><small>{checked} of {ep.scenes.length} ready</small></div>
        <div className="series-scenes">
          {ep.scenes.map((s,n)=><button key={s.id} aria-label={'Scene '+(n+1)} aria-pressed={s===scene} onClick={()=>jump(e,n)}>
            <strong className="cut">{n+1} · {s.title}</strong>
            <small>{s.seconds} s　{status(show,s)}</small></button>)}
        </div>
        <div className="row wrap">
          <Button size="small" onClick={()=>{change({scenes:[...ep.scenes,part()]});jump(e,ep.scenes.length);}}>Add scene</Button>
          <Button size="small" disabled={show.episodes.length===1} onClick={()=>{
            if(confirm('Remove this episode and its takes?')) { patch({episodes:show.episodes.toSpliced(e,1)});jump(Math.max(0,e-1)); }
          }}>Remove episode</Button>
        </div>
      </aside>
      <div className="series-player stack">
        <Preview key={scene.id+scene.takes.length} show={show} scene={scene} choose={chosen=>edit({chosen})}/>
        {scene.error && <p role="alert">{scene.error}</p>}
        <div className="row wrap">
          <Button tone="lime" onClick={()=>void run(true)}>{scene.error?'Retry scene':selected(show,scene)?'New take':'Render scene'}</Button>
          <Button disabled={checked===ep.scenes.length} onClick={()=>void run(false)}>Render pending</Button>
        </div>
        <div className="row wrap">
          <Button disabled={checked!==ep.scenes.length} onClick={()=>void finish(true)}>Export episode</Button>
          <Button disabled={checked!==ep.scenes.length} onClick={()=>void finish(false)}>Open in Editing Room</Button>
        </div>
        <small className="dim">Drafts and takes stay in this browser. Download takes or export an episode before clearing site data.</small>
      </div>
      <div className="series-details panel stack">
        <Segments label="Series editor" value={panel} onChange={v=>{tab(v);explain('');}} options={[[ 'scene','Scene'],['cast','Cast'],['script','Script'],['style','Style']]}/>
        {panel==='scene' && <>
          <div className="row wrap">
            <Button size="small" disabled={!i} onClick={()=>{change({scenes:move(ep.scenes,i,-1)});select(i-1);}}>Move up</Button>
            <Button size="small" disabled={i===ep.scenes.length-1} onClick={()=>{change({scenes:move(ep.scenes,i,1)});select(i+1);}}>Move down</Button>
            <Button size="small" disabled={ep.scenes.length===1} onClick={()=>{
              if (confirm('Remove this scene and its takes?')) { change({scenes:ep.scenes.toSpliced(i,1)}); select(Math.max(0,i-1)); }
            }}>Remove scene</Button>
          </div>
          <Fields show={show} scene={scene} patch={edit}/>
        </>}
        {panel==='cast' && <Cast show={show} set={cast=>patch({cast,sampleCast:false})}/>}
        {panel==='style' && <Settings show={show} patch={patch}/>}
        {panel==='script' && <>
          <p className="dim">Import Fountain or plain text. A # section opens an episode. Start scenes with INT. or EXT. and put character names on a separate line above the dialogue. Separate paragraphs become scenes in plain text.</p>
          <Field label="Open script"><input type="file" accept=".txt,.fountain,text/plain" onChange={event=>{
            const file=event.target.files?.[0]; if(file)void chooseFile(file);event.target.value='';
          }}/></Field>
          <Field label="Source script"><textarea className="input" rows={14} maxLength={150000} value={draft} onChange={event=>write(event.target.value)}/></Field>
          <small className="dim">Import replaces all episodes. Later edits in Scene and Cast leave this source unchanged.</small>
          <Button tone="lime" onClick={importScript}>Import episodes</Button>
        </>}
        {problem && <p role="alert">{problem}</p>}
      </div>
    </fieldset>
    {progress && <div className="series-progress panel row wrap">
      <span role="status">{progress.label}</span><progress value={progress.fraction} max={1}/>
      <Button onClick={()=>job.current?.abort()}>Stop</Button>
    </div>}
  </div>;
}
