import { elements, newId } from '@openhiggsfield/studio-core';
import { Button, Dialog, Field, toast } from '@openhiggsfield/ui';
import { Shuffle, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { PageProps } from '../../features.ts';
import { CountStepper, GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { Intro, looks, Portrait } from './portrait.tsx';
import { Fan } from '../../kit/fan.tsx';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import './influencer.css';

const TRAITS: Record<string, { label: string; options: string[] }> = {
  who: { label: 'Presents as', options: ['woman', 'man', 'androgynous person'] }, age: { label: 'Age', options: ['in their twenties', 'in their thirties', 'in their forties', 'in their sixties', 'in their eighties'] }, face: { label: 'Face', options: ['round and soft', 'long and narrow', 'square jaw', 'heart-shaped', 'strong cheekbones'] }, skin: { label: 'Skin', options: ['very fair with freckles', 'light olive', 'warm brown', 'deep brown', 'with vitiligo', 'sun-worn'] },
  hair: { label: 'Hair', options: ['short black curls', 'long red waves', 'shaved head', 'silver bob', 'box braids', 'messy blond', 'dark hair under a headscarf'] }, eyes: { label: 'Eyes', options: ['dark brown', 'hazel', 'grey', 'green', 'one brown, one blue'] }, style: { label: 'Style', options: ['workwear', 'soft knitwear', 'sharp tailoring', 'vintage sportswear', 'all black', 'bright colours'] }, place: { label: 'Place', options: ['plain studio', 'small kitchen', 'city roof', 'plant shop', 'seaside in winter'] }, mood: { label: 'Mood', options: ['calm', 'amused', 'serious', 'daydreaming', 'confident'] },
};
const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]!; const shuffle = () => Object.fromEntries(Object.entries(TRAITS).map(([k, t]) => [k, pick(t.options)]));
export default function Influencer({ path, query }: PageProps) {
  if (!path[0]) return <Intro/>;
  return query.get('mode') === 'photo' ? <Portrait/> : <Designer look={query.get('look')}/>;
}
function Designer({ look }: { look: string | null }) {
  const draft = useDraft({ kind: 'image', from: 'influencer' }); const [t, set] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(Object.entries(TRAITS).map(([k, x]) => [k, x.options[0]!])), ...looks.find(item => item.id === look)?.traits })); const [extra, setExtra] = useState(''); const [naming, setNaming] = useState(false); const [name, setName] = useState(''); const made = useMade((c) => c.from === 'influencer'); const latest = made.filter((c) => c.status === 'done');
  const words = `Fictional ${t.who} ${t.age}, ${t.face} face, skin ${t.skin}, hair: ${t.hair}, ${t.eyes} eyes, ${t.style} clothes`; const send = () => void draft.send(`Natural portrait photo of a person who does not exist. ${words}. ${t.mood} expression, ${t.place}. ${extra.trim()} Real skin texture, soft daylight, looking at the camera, waist up. Not resembling any real public person.`);
  return <div className="split"><aside className="side"><div className="side-body"><div className="row between"><h1 className="section-title">Persona Builder</h1><Button size="small" onClick={() => set(shuffle())}><Shuffle size={13} />Surprise me</Button></div><a href="#/ai-influencer-studio?mode=photo" className="btn btn-lime">Use a portrait or motion clip</a>{Object.entries(TRAITS).map(([k, x]) => <fieldset key={k} className="trait"><legend className="label">{x.label}</legend>{x.options.map((o) => <button key={o} type="button" aria-pressed={t[k] === o} onClick={() => set({ ...t, [k]: o })}>{o}</button>)}</fieldset>)}<Field label="Anything else"><textarea className="input" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="A gap between the front teeth" /></Field><ModelChip draft={draft} look="row" /><div className="row wrap"><SettingChips draft={draft} /><CountStepper draft={draft} /></div></div><div className="side-foot"><GenerateButton draft={draft} onClick={send} /></div></aside>
    <div className="main">{made.length ? <><div className="section-head"><h2>Your personas</h2><Button disabled={!latest.length} onClick={() => setNaming(true)}><UserPlus size={15} />Save newest as element</Button></div><Results list={made} /></> : <div className="center" style={{ paddingTop: '8vh' }}><Fan names={['Round face portrait', 'Silver bob portrait', 'Vintage jacket person', 'Freckles portrait face', 'Rooftop person portrait']} /><h1 className="display page-title">Nobody you know.<br /><span className="title-lime">Someone to remember.</span></h1><p>Choose traits, make a few pictures, then save the one you like. Reuse the portrait as a reference for your next scene.</p></div>}</div>
    <Dialog open={naming} onClose={() => setNaming(false)} title="Save as element" width={420}><div className="stack"><Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} data-focus /></Field><Button tone="lime" disabled={!name.trim()} onClick={() => { void elements.save({ id: newId('el'), kind: 'character', name: name.trim(), about: words, wardrobe: t.style!, imageIds: [latest[0]!.assetId!], createdAt: Date.now() }); setNaming(false); toast('Saved.', { href: '#/character', link: 'See elements' }); }}>Save</Button></div></Dialog></div>;
}
