import { EFFECTS, type EffectData } from '@openhiggsfield/catalog';
import { Button, Dialog, Field, SearchBox } from '@openhiggsfield/ui';
import { useState } from 'react';
import type { PageProps } from '../../features.ts';
import { GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { input } from '../../kit/media.ts';
import { useFormMemory } from '../../kit/form-memory.ts';
import { askForSource } from '../../kit/studio.ts';
import { go,to } from '../../kit/router.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { Art } from '../../kit/scene.tsx';
import type { ModelSpec } from '@openhiggsfield/contracts';
import './effects.css';

const GROUPS = ['All', ...new Set(EFFECTS.map((e) => e.category))]; const fits = (m: ModelSpec) => Boolean((m.slots.start || m.slots.references) && !m.slots.video?.required && !m.slots.audio?.required && !m.slots.end?.required && m.promptKey);
function EffectForm({ effect, onClose }: { effect: EffectData; onClose: () => void }) {
  const draft = useDraft({ kind: 'video', from: `effects/${effect.id}`, filter: fits });
  const {media,answers,setFile,setAnswer,dirty,reset}=useFormMemory('effects/'+effect.id);
  const photo=media.photo;
  const answer=answers.text??'';
  const blocked=!photo?'Add your picture first.':effect.asks&&!answer.trim()?'Describe the '+effect.asks.toLowerCase()+'.':'';
  const prompt=effect.prompt.replaceAll('{text}',answer.trim()||'…');
  const send = async () => {
    if (blocked || !photo) return;
    if (!draft.model) { askForSource('Choose a video model that accepts a picture. Your inputs will stay here.'); return; }
    const files=draft.model.slots.start ? {start:input(photo)!} : {references:[input(photo)!]};
    const result=await draft.send(prompt,files);
    if(result.some(c=>c.status==='done')&&new URLSearchParams(location.hash.split('?')[1]).get('use')===effect.id)onClose();
  };
  return <div className="effect-form"><div className="effect-art hover-play"><Art name={effect.name} about={effect.about} /></div><div className="stack"><p className="dim">{effect.about}</p><MediaSlot accept="image" label="Your picture" hint={effect.needs} value={photo} onChange={m=>setFile('photo',m)} />{effect.asks && <Field label={effect.asks}><input className="input" value={answer} onChange={(e) => setAnswer('text',e.target.value)} /></Field>}{dirty&&<div className="row between small"><span className="dim">Kept in this tab</span><button type="button" onClick={reset}>Clear inputs</button></div>}
    {draft.model&&<><ModelChip draft={draft} look="row" /><div className="row wrap"><SettingChips draft={draft} only={['aspect', 'duration', 'resolution', 'sound']} /></div></>}
    {blocked&&<small className="dim">{blocked}</small>}
    <GenerateButton draft={draft} blocked={blocked} onClick={()=>void send()}>{draft.model?'Generate':'Set up a model'}</GenerateButton><details className="small dim"><summary>See the prompt</summary><p>{prompt}</p></details></div></div>;
}
export default function EffectsPage({ query }: PageProps) {
  const [group,setGroup]=useState(GROUPS.find(g=>g===query.get('group'))??'All');
  const [find,setFind]=useState(query.get('q')??'');
  const [count,setCount]=useState(40);
  const made=useMade(c=>c.from.startsWith('effects/'));
  const open=EFFECTS.find(e=>e.id===query.get('use'));
  const params=(q:string,category:string)=>({q,group:category==='All'?undefined:category});
  function filter(q:string,category:string){
    setFind(q);setGroup(category);setCount(40);
    history.replaceState(history.state,'',to('effects',params(q,category)));
  }
  const close=()=>go('effects',params(find,group));
  const list = EFFECTS.filter((e) => (group === 'All' || e.category === group) && `${e.name} ${e.about}`.toLowerCase().includes(find.toLowerCase()));
  return <div className="page"><h1 className="display effects-title">Effects</h1><p className="center dim">One picture in. One clip out. {EFFECTS.length} to choose from.</p><div className="cloud">{GROUPS.map((g) => <button key={g} type="button" className="pill" aria-pressed={g === group} onClick={()=>filter(find,g)}>{g}</button>)}</div><div className="effects-find"><SearchBox value={find} onChange={q=>filter(q,group)} label="Search effects" /></div>
    {made.length > 0 && <section style={{ marginBottom: 32 }}><div className="section-head"><h2>Yours</h2></div><Results list={made.slice(0, 8)} /></section>}
    <div className="masonry">{list.slice(0, count).map((e, i) => <button key={e.id} type="button" className="effect" style={{ aspectRatio: ['3/4', '1/1', '4/5', '2/3'][(e.name.length + i) % 4] }} onClick={()=>go('effects',{...params(find,group),use:e.id})}><Art name={e.name} about={e.about} move={i % 3 ? 'dolly-in' : 'arc-left'} /><span><strong>{e.name}</strong><small>{e.about}</small></span></button>)}</div>{count < list.length && <div className="center" style={{ marginTop: 24 }}><Button onClick={() => setCount(count + 40)}>Show more ({list.length - count})</Button></div>}{!list.length && <p className="center dim">Nothing found.</p>}
    <Dialog open={Boolean(open)} onClose={close} title={open?.name ?? ''} width={820}>{open && <EffectForm key={open.id} effect={open} onClose={close} />}</Dialog></div>;
}
