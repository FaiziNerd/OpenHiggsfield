import { EFFECTS, type EffectData } from '@openhiggsfield/catalog';
import { Button, Dialog, Field, SearchBox } from '@openhiggsfield/ui';
import { useState } from 'react';
import type { PageProps } from '../../features.ts';
import { GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { input, type Media } from '../../kit/media.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { Art } from '../../kit/scene.tsx';
import type { ModelSpec } from '@openhiggsfield/contracts';
import './effects.css';

const GROUPS = ['All', ...new Set(EFFECTS.map((e) => e.category))]; const fits = (m: ModelSpec) => Boolean((m.slots.start || m.slots.references) && !m.slots.video?.required && !m.slots.audio?.required);
function EffectForm({ effect, onClose }: { effect: EffectData; onClose: () => void }) {
  const draft = useDraft({ kind: 'video', from: `effects/${effect.id}`, filter: fits }); const [photo, setPhoto] = useState<Media>(); const [answer, setAnswer] = useState('');
  const send = () => { void draft.send(effect.prompt.replaceAll('{text}', answer.trim() || effect.asks || ''), photo ? { start: input(photo)! } : {}); if (photo) onClose(); };
  return <div className="effect-form"><div className="effect-art hover-play"><Art name={effect.name} about={effect.about} /></div><div className="stack"><p className="dim">{effect.about}</p><MediaSlot accept="image" label="Your picture" hint={effect.needs} value={photo} onChange={setPhoto} />{effect.asks && <Field label={effect.asks}><input className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} /></Field>}<ModelChip draft={draft} look="row" /><div className="row wrap"><SettingChips draft={draft} only={['aspect', 'duration', 'resolution', 'sound']} /></div><GenerateButton draft={draft} onClick={send} /><details className="small dim"><summary>See the prompt</summary><p>{effect.prompt}</p></details></div></div>;
}
export default function EffectsPage({ query }: PageProps) {
  const [group, setGroup] = useState('All'); const [find, setFind] = useState(''); const [open, setOpen] = useState<EffectData | undefined>(() => EFFECTS.find((e) => e.id === query.get('use'))); const [count, setCount] = useState(40); const made = useMade((c) => c.from.startsWith('effects/'));
  const list = EFFECTS.filter((e) => (group === 'All' || e.category === group) && `${e.name} ${e.about}`.toLowerCase().includes(find.toLowerCase()));
  return <div className="page"><h1 className="display effects-title">Effects</h1><p className="center dim">One picture in. One clip out. {EFFECTS.length} to choose from.</p><div className="cloud">{GROUPS.map((g) => <button key={g} type="button" className="pill" aria-pressed={g === group} onClick={() => { setGroup(g); setCount(40); }}>{g}</button>)}</div><div className="effects-find"><SearchBox value={find} onChange={setFind} label="Search effects" /></div>
    {made.length > 0 && <section style={{ marginBottom: 32 }}><div className="section-head"><h2>Yours</h2></div><Results list={made.slice(0, 8)} /></section>}
    <div className="masonry">{list.slice(0, count).map((e, i) => <button key={e.id} type="button" className="effect" style={{ aspectRatio: ['3/4', '1/1', '4/5', '2/3'][(e.name.length + i) % 4] }} onClick={() => setOpen(e)}><Art name={e.name} about={e.about} move={i % 3 ? 'dolly-in' : 'arc-left'} /><span><strong>{e.name}</strong><small>{e.about}</small></span></button>)}</div>{count < list.length && <div className="center" style={{ marginTop: 24 }}><Button onClick={() => setCount(count + 40)}>Show more ({list.length - count})</Button></div>}{!list.length && <p className="center dim">Nothing found.</p>}
    <Dialog open={Boolean(open)} onClose={() => setOpen(undefined)} title={open?.name ?? ''} width={820}>{open && <EffectForm key={open.id} effect={open} onClose={() => setOpen(undefined)} />}</Dialog></div>;
}
