import { addCreation, creations, elements, newId } from '@openhiggsfield/studio-core';
import { Button, Field, LinkButton, toast } from '@openhiggsfield/ui';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLive } from '../../kit/live.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import type { Media } from '../../kit/media.ts';
import { go, to } from '../../kit/router.ts';

export const looks = [
  { id: 'natural', title: 'Natural', cover: 'headshot', traits: { who: 'woman', hair: 'long red waves', style: 'soft knitwear', face: 'round and soft', mood: 'amused' } },
  { id: 'classic', title: 'Classic', cover: 'older', traits: { who: 'man', hair: 'short black curls', style: 'sharp tailoring', face: 'square jaw', mood: 'serious' } },
  { id: 'bold', title: 'Bold', cover: 'animate', traits: { who: 'woman', hair: 'silver bob', style: 'bright colours', face: 'strong cheekbones', mood: 'confident' } }
];
export function Intro() {
  const [look, choose] = useState(looks[1]!);
  return <div className="persona-intro">
    <section>
      <img className="persona-scene" src={'./reel/' + look.cover + '.jpg'} alt=""/>
      <div className="persona-text">
        <h1 className="display">AI Influencer</h1>
        <div><p>Design a fictional character or start with an authorized portrait. Choose a camera move, add a voice or match the motion in a video.</p>
          <LinkButton tone="lime" size="big" href={to('ai-influencer-studio', { look: look.id })}>Create AI Influencer</LinkButton>
        </div>
      </div>
      <div className="persona-looks">{looks.map(item => <button type="button" key={item.id} aria-pressed={item === look} onClick={() => choose(item)}>
        <img src={'./reel/' + item.cover + '.jpg'} alt=""/><span>{item.title}{look === item && <Check size={13}/>}</span>
      </button>)}</div>
      <button type="button" className="persona-scroll" onClick={() => document.getElementById('portrait-start')?.scrollIntoView()}>Start with a photo <ChevronDown size={16}/></button>
    </section>
    <div className="page page-narrow" id="portrait-start">
      <h2 className="display page-title">Bring a portrait to life</h2>
      <p className="dim">The examples suggest styling only. Choose a portrait you have permission to animate.</p>
      <LinkButton tone="white" href="#/ai-influencer-studio?mode=photo">Use my portrait</LinkButton>
    </div>
  </div>;
}
const destinations = [
  ['camera', 'Camera move', 'Animate the framing on this device.'],
  ['recreate', 'Follow a video', 'Add a motion clip and open Recreate.'],
  ['speak', 'Lip sync', 'Add a recording in the local LTX workflow.'],
  ['video', 'Image to video', 'Use the portrait as the first frame.'],
] as const;
type Next = typeof destinations[number][0];
export function destination(mode: Next, id: string, move: string, video?: string) {
  if (mode === 'speak') return to('video/lip-sync', { ref: id });
  if (mode === 'camera') return to('motion', { use: id, move });
  if (mode === 'recreate') return to('video/recreate', { ref: id, video, model: 'comfyui/swap' });
  return to('ai/video', { start: id, move, prompt: 'A subtle shift in expression and a natural turn toward the camera. Preserve facial features, clothing and light.' });
}

export function Portrait() {
  const [photo, set] = useState<Media>();
  const [clip, select] = useState<Media>();
  const [mode, change] = useState<Next>('camera');
  const [move, choose] = useState('dolly-in');
  const [ok, consent] = useState(false);
  const [name, rename] = useState('');
  const [busy, wait] = useState(false);
  const list = useLive(creations.items);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo?.url]);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  async function use(save = false) {
    if (!ok || !photo || busy || (!save && mode === 'recreate' && !clip)) return;
    wait(true);
    try {
      const store = async (media: Media) => list.find(c => c.assetId && c.assetId === media.assetId) ??
        (await addCreation(media.blob, { kind: media.kind, from: 'portrait', modelName: 'Imported', prompt: media.name }));
      const person = await store(photo);
      if (save) {
        await elements.save({ id: newId('el'), kind: 'character', name: name.trim(), about: 'Portrait reference', wardrobe: '', imageIds: [person.assetId!], createdAt: Date.now() });
        set({ ...photo, assetId: person.assetId });
        rename(''); toast('Saved as an element.', { href: '#/character', link: 'See elements' });
      } else {
        const video = mode === 'recreate' && clip ? await store(clip) : undefined;
        window.location.hash = destination(mode, person.id, move, video?.id);
      }
    } catch (e) { toast((e as Error).message, { bad: true }); }
    finally { wait(false); }
  }
  return <div className="page page-narrow">
    <div className="row between wrap"><h1 className="display page-title">Animate a portrait</h1><Button onClick={() => go('ai-influencer-studio')}>Design a character</Button></div>
    <div className="portrait-work">
      <div className="panel stack">
        <MediaSlot accept="image" label="Choose portrait" hint="Upload or select from Library" value={photo} onChange={item => { set(item); consent(false); }}/>
        <label className="small"><input type="checkbox" checked={ok} onChange={e => consent(e.target.checked)}/> I have permission to use this portrait and any motion reference.</label>
        <Field label="Save a reusable character"><input className="input" placeholder="Character name" value={name} onChange={e => rename(e.target.value)}/></Field>
        <Button disabled={busy || !photo || !ok || !name.trim()} onClick={() => void use(true)}>Save as element</Button>
      </div>
      <div className="stack panel">
        {destinations.map(([id, title, about]) => <button key={id} type="button" className="persona-action" aria-pressed={mode === id} onClick={() => change(id)}>
          <strong>{title}</strong><span>{about}</span>
        </button>)}
        {mode === 'recreate' && <MediaSlot accept="video" label="Motion reference" value={clip} onChange={v => { select(v); consent(false); }}/>}
        {(mode === 'camera' || mode === 'video') && <Field label="Camera move"><select className="input" value={move} onChange={e => choose(e.target.value)}>
          <option value="dolly-in">Dolly in</option><option value="dolly-out">Dolly out</option><option value="arc-left">Arc left</option><option value="tracking">Tracking</option>
        </select></Field>}
        <p className="small dim">Continuing saves new uploads in this browser’s Library. Review settings before starting a render.</p>
        <Button tone="lime" disabled={busy || !photo || !ok || (mode === 'recreate' && !clip)} onClick={() => void use()}>Continue</Button>
      </div>
    </div>
  </div>;
}
