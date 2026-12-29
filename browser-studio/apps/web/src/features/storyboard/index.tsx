import { FRAMINGS, type Character, type Shot, type Framing } from '@openhiggsfield/contracts';
import { MOVES } from '@openhiggsfield/catalog';
import { edits, forget, inUse, keep, newId, newShot, previewAsset, projects, toCsv, type Edit } from '@openhiggsfield/studio-core';
import { sceneFor, scenePicture } from '@openhiggsfield/scenes';
import { Button, Field, Segments, toast } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import { useKept } from '../../kit/live.ts';
import { ratioOf } from '../../kit/local.ts';
import { MediaButton, MediaSlot } from '../../kit/media-pick.tsx';
import { save, type Media } from '../../kit/media.ts';
import { go } from '../../kit/router.ts';
import { Art } from '../../kit/scene.tsx';
import type { PageProps } from '../../features.ts';
import { Review, SoundPicker, type DraftSound } from './sound.tsx';
import { animatic, plan, storyProject } from './plan.ts';
import './storyboard.css';

const demo = 'A paper boat floats down a canal. A child runs alongside it. The current pulls the boat under a bridge. It emerges into the sunlight.';
export default function Storyboard({ query }: PageProps){
  const [text,write]=useKept('storyboard.brief',demo);
  const [title,name]=useKept('storyboard.title','Paper boat');
  const [look,style]=useKept('storyboard.look','Soft summer light, warm film grain');
  const [mode,setMode]=useKept('storyboard.mode','auto');
  const [count,frames]=useKept('storyboard.count',4);
  const [aspect,shape]=useKept('storyboard.aspect','16:9');
  const [sample] = useState(() => query.get('mode') === 'animatic' ? plan(demo, false, 4) : []);
  const [shots,update]=useKept<Shot[]>('storyboard.frames',sample);
  const [sounds, setSounds] = useState<Record<string, DraftSound>>({});
  const [preview, review] = useState<Edit>();
  const temp = useRef<(() => void)[]>([]);
  const clearTemp = () => { for (const release of temp.current.splice(0)) release(); };
  const closePreview = () => { review(undefined); clearTemp(); };
  const [images,change]=useState<Record<string,Media>>({});
  const [refs,attach]=useState<Media[]>([]);
  const [busy,lock]=useState(false);
  const [error,warn]=useState('');
  const urls=useRef(new Set<string>());
  useEffect(()=>()=>{
    clearTemp();
    for(const url of urls.current) URL.revokeObjectURL(url);
  },[]);
  function release(m?:Media){
    if(m){URL.revokeObjectURL(m.url);urls.current.delete(m.url);}
  }
  function setImage(id:string,file?:Media){
    release(images[id]);
    if(file)urls.current.add(file.url);
    const next={...images}; if(file)next[id]=file;else delete next[id];change(next);
  }
  function sound(id: string, label: string, duration: number) {
    const value = sounds[id];
    function change(next?: DraftSound) {
      if (value && next?.file !== value.file) release(value.file);
      const tracks = { ...sounds };
      if (next) tracks[id] = next;
      else delete tracks[id];
      setSounds(tracks);
    }
    async function pick(file: Media) {
      lock(true);
      warn('');
      try {
        const audio = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.blob.arrayBuffer());
        if (!Number.isFinite(audio.duration) || audio.duration < 0.001) throw Error();
        urls.current.add(file.url);
        change({ file, full: audio.duration, volume: value?.volume ?? (id === 'score' ? 0.35 : 1), delay: value?.delay ?? 0 });
      } catch {
        release(file);
        toast('Choose a sound file this browser can decode, such as a WAV recording.', { bad: true });
      } finally { lock(false); }
    }
    return <SoundPicker label={label} value={value} duration={duration} change={change} pick={pick} />;
  }
  function clearSounds(keepScore = false) {
    for (const [key, track] of Object.entries(sounds)) if (!keepScore || key !== 'score') release(track.file);
    setSounds(keepScore && sounds.score ? { score: sounds.score } : {});
  }
  function build(){
    try {
      const next=plan(text,mode==='manual',count);
      if(shots.length && !confirm('Replace the frames, attached stills and shot audio? Cast references and soundtrack stay.'))return;
      Object.values(images).forEach(release);clearSounds(true);change({});update(next);warn('');
    }catch(e){warn((e as Error).message);}
  }
  function patch(id:string,data:Partial<Shot>){update(shots.map(s=>s.id===id?{...s,...data}:s));}
  function move(i:number,n:number){const next=[...shots];next.splice(i+n,0,...next.splice(i,1));update(next);}
  async function open(target:'cinema'|'editor'|'preview'){
    if(busy)return;
    lock(true);warn('');
    const allocated:string[]=[];
    const saveInput = async (blob: Blob, name: string) => {
      if (target === 'preview') {
        const source = previewAsset(blob);
        temp.current.push(source.release);
        return source.id;
      }
      const id = await keep(blob, name);
      allocated.push(id);
      return id;
    };
    const store=async (m:Media)=>{
      if(m.assetId)return m.assetId;
      return saveInput(m.blob, m.name);
    };
    try{
      const prepared:Shot[]=[]; const cast:Character[]=[];
      if(target==='cinema')for(const m of refs)cast.push({id:newId('char'),name:m.name.replace(/\.[^.]+$/,''),description:'',wardrobe:'',imageId:await store(m)});
      for(const shot of shots){
        const image=images[shot.id];
        let imageId=image?await store(image):undefined;
        if(!imageId && target!=='cinema'){
          const ratio=ratioOf(aspect);
          const still=await scenePicture(sceneFor(shot.action,look),Math.round(1280*Math.min(1,ratio)),Math.round(1280/Math.max(1,ratio)));
          imageId=await saveInput(still, shot.title);
        }
        prepared.push({...shot,...(imageId?{imageId}:{})});
      }
      const project=storyProject(title,aspect,look,prepared,cast);
      if(target==='cinema'){await projects.save(project);go('cinema/'+project.id);}
      else{
        const prepareSound = async (track?: DraftSound) => {
          if (!track) return;
          const { file, ...settings } = track;
          return { ...settings, assetId: await store(file), name: file.name };
        };
        const tracks = [];
        for (const shot of shots) tracks.push(await prepareSound(sounds[shot.id]));
        const edit=animatic(project,prepared.map(s=>s.imageId!), {
          soundtrack: await prepareSound(sounds.score), shots: tracks
        });
        if (target === 'preview') { review(edit); return; }
        await edits.save(edit);go('editor/'+edit.id);
      }
    }catch(e){clearTemp();warn((e as Error).message);await Promise.all(allocated.filter(id=>!inUse(id)).map(forget));}
    finally{lock(false);}
  }
  const duration=shots.reduce((total,s)=>total+s.durationSec,0);
  const invalid=shots.some(s=>!s.action.trim());
  return <div className="page story-page">
    <section className="story-launch">
      <span className="badge">PREPRODUCTION</span>
      <h1 className="display page-title">Storyboard Generator</h1>
      <p>Plan up to eight shots. Add narration and a soundtrack, then preview or export the animatic.</p>
      <fieldset className="stack story-input" disabled={busy}>
        <div className="row between wrap">
          <Segments label="Planning mode" value={mode} onChange={setMode} options={[[ 'auto','Auto'],['manual','Manual']]}/>
          <div className="row wrap">
            {mode==='auto' && <select className="chip" aria-label="Frame count" value={count} onChange={e=>frames(+e.target.value)}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>{i+1} {i?'frames':'frame'}</option>)}</select>}
            <Segments label="Aspect ratio" value={aspect} onChange={shape} options={[[ '16:9','16:9'],['9:16','9:16'],['1:1','1:1']]}/>
          </div>
        </div>
        <Field label={mode==='auto'?'Story or script':'One frame per line'}><textarea rows={4} className="input" value={text} onChange={e=>write(e.target.value)} maxLength={12000}/></Field>
        <div className="row between wrap">
          <div className="row wrap">
            {refs.map((ref,i)=><button className="chip" key={ref.url} type="button" aria-label={'Remove reference '+(i+1)} onClick={()=>{release(ref);attach(refs.filter(m=>m!==ref));}}><img src={ref.url} alt=""/>×</button>)}
            {refs.length<4 && <MediaButton accept="image" label="Add cast references" many onPick={files=>{
              const room=4-refs.length;
              if(files.length>room)toast('Using the first four references.',{bad:true});
              files.slice(room).forEach(release);
              const picked=files.slice(0,room); picked.forEach(m=>urls.current.add(m.url));
              attach([...refs,...picked]);
            }}>+ Cast {refs.length}/4</MediaButton>}
          </div>
          <Button tone="lime" onClick={build}>{shots.length?'Rebuild storyboard':'Create storyboard'}</Button>
        </div>
        <small className="dim">Auto groups sentences and suggests framing locally. Repeated views cover a short brief. Only use pictures you have permission to use.</small>
      </fieldset>
    </section>
    {error && <p role="alert">{error}</p>}
    {shots.length>0 && <fieldset disabled={busy} className="stack story-list">
      <div className="story-meta">
        <Field label="Project title"><input className="input" value={title} maxLength={100} onChange={e=>name(e.target.value)}/></Field>
        <Field label="Look across all shots"><input className="input" value={look} maxLength={500} onChange={e=>style(e.target.value)}/></Field>
      </div>
      <div className="story-mix">
        <div><h2>Animatic audio</h2><p className="dim">One soundtrack spans the film. Each shot can have its own recording. Short clips leave silence. Long clips stop at the cut.</p>
          <Button tone="lime" disabled={invalid} onClick={() => void open('preview')}>Preview &amp; export</Button></div>
        {sound('score','Soundtrack',duration)}
      </div>
      <div className="section-head"><h2>{shots.length} shots · {duration}s</h2>
        <Button disabled={shots.length>=8} onClick={()=>update([...shots,newShot({title:'Frame '+(shots.length+1)})])}>Add frame</Button></div>
      <div className="story-frames">{shots.map((shot,i)=><article key={shot.id} className="panel stack">
        <div className="row between"><strong>{i+1} / {shots.length}</strong>
          <div className="row"><Button size="small" aria-label={'Move frame '+(i+1)+' earlier'} disabled={!i} onClick={()=>move(i,-1)}>←</Button>
            <Button size="small" aria-label={'Move frame '+(i+1)+' later'} disabled={i===shots.length-1} onClick={()=>move(i,1)}>→</Button>
            <Button size="small" disabled={shots.length===1} onClick={()=>{setImage(shot.id);
              release(sounds[shot.id]?.file);
              setSounds(prev => { const next = { ...prev }; delete next[shot.id]; return next; });
              update(shots.filter(s=>s.id!==shot.id));}}>Remove</Button></div>
        </div>
        <div className="story-stage" style={{aspectRatio:String(ratioOf(aspect))}}>
          {!images[shot.id] && <Art name={shot.action} about={look} move={shot.move}/>}
          <MediaSlot accept="image" label={'Set still '+(i+1)} value={images[shot.id]} onChange={m=>setImage(shot.id,m)}/>
        </div>
        <textarea className="input" rows={3} aria-label={'Action '+(i+1)} value={shot.action} onChange={e=>patch(shot.id,{action:e.target.value})}/>
        <div className="row wrap">
          <select aria-label={'Framing '+(i+1)} className="chip" value={shot.framing} onChange={e=>patch(shot.id,{framing:e.target.value as Framing})}>{FRAMINGS.map(s=><option key={s}>{s}</option>)}</select>
          <select aria-label={'Move '+(i+1)} className="chip" value={shot.move} onChange={e=>patch(shot.id,{move:e.target.value})}>{MOVES.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
          <select aria-label={'Seconds '+(i+1)} className="chip" value={shot.durationSec} onChange={e=>patch(shot.id,{durationSec:+e.target.value})}>{Array.from({length:12},(_,j)=><option key={j} value={j+1}>{j+1}s</option>)}</select>
        </div>
        {sound(shot.id, 'Shot audio ' + (i + 1), shot.durationSec)}
      </article>)}</div>
      <p className="dim">The draft remembers text and timing. Create an animatic to keep your stills, audio and captions in Editing Room. Cinema saves cast and stills only. Use files you have permission to share.</p>
      <div className="row wrap">
        <Button tone="lime" disabled={invalid} onClick={()=>void open('cinema')}>Open in Cinema Studio</Button>
        <Button disabled={invalid} onClick={()=>void open('editor')}>Create animatic</Button>
        <Button onClick={()=>save(new Blob([toCsv(storyProject(title,aspect,look,shots,[]))],{type:'text/csv'}),'shot-list.csv')}>Export shot list</Button>
        <Button onClick={()=>{if(confirm('Clear the draft, including all attached pictures and sounds?')){Object.values(images).forEach(release);refs.forEach(release);clearSounds();change({});attach([]);update([]);write('');name('');style('');}}}>Clear draft</Button>
      </div>
    </fieldset>}
    {preview && <Review edit={preview} close={closePreview} create={() => {
      const saved = edits.find(preview.id);
      closePreview();
      if (saved) go('editor/' + saved.id);
      else void open('editor');
    }} />}
  </div>;
}
