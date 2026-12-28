import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Compare, Segments, toast } from '@openhiggsfield/ui';
import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ModelSpec } from '@openhiggsfield/contracts';
import type { PageProps } from '../../features.ts';
import { GenerateButton, SettingChips } from '../../kit/composer.tsx';
import { useDraft } from '../../kit/draft.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { fileName, fromCreation, input, picture, save, type Media } from '../../kit/media.ts';
import { ModelChip } from '../../kit/model-pick.tsx';
import { Results, useMade } from '../../kit/results.tsx';
import { Art } from '../../kit/scene.tsx';
import './upscale.css';

export default function Upscale({ query }: PageProps) {
  const [kind, setKind] = useState<'image' | 'video'>('image'); const [way, setWay] = useState<'here' | 'model'>('here'); const [file, setFile] = useState<Media>(); const [factor, setFactor] = useState<'2' | '4'>('2'); const [busy, setBusy] = useState<{ at: number; words: string }>(); const [out, setOut] = useState<{ blob: Blob; url: string; size: string }>(); const [note, setNote] = useState(''); const made = useMade((c) => c.from === 'upscale');
  const filter = useCallback((m: ModelSpec) => /upscal|enhance|crisp/i.test(`${m.id} ${m.name}`) && (kind === 'video' ? Boolean(m.slots.video) : Boolean(m.slots.references || m.slots.start)), [kind]); const draft = useDraft({ kind, from: 'upscale', filter }); const local = kind === 'image' && way === 'here';
  useEffect(() => { void fromCreation(query.get('use')).then((m) => { if (m) { setFile(m); if (m.kind === 'video') setKind('video'); } }); void import('@openhiggsfield/on-device').then((k) => k.firstUse('esrgan')).then((w) => setNote(typeof w === 'string' ? w : '')).catch(() => {}); }, []);
  const start = async () => {
    if (!file) { toast('Add a file first.'); return; } if (!local) { void draft.send('Upscale and restore fine detail. Change nothing else.', kind === 'video' ? { video: input(file)! } : { references: [input(file)!] }); return; }
    setBusy({ at: 0, words: 'Starting' }); setOut(undefined);
    try { const k = await import('@openhiggsfield/on-device'); const image = await picture(file.blob); const f = Number(factor) as 2 | 4; const limit = k.enlargeLimit(image.width, image.height, f); if (limit) throw new Error(limit); const blob = await k.enlarge(file.blob, f, (at, words) => setBusy({ at, words })); setOut({ blob, url: URL.createObjectURL(blob), size: `${image.width} × ${image.height} → ${image.width * f} × ${image.height * f}` }); await addCreation(blob, { kind: 'image', prompt: `${file.name}, ${factor} times bigger`, from: 'upscale', modelName: 'Enlarge' }); } catch (e) { toast((e as Error).message, { bad: true }); } finally { setBusy(undefined); }
  };
  return <div className="page page-narrow"><div className="center"><h1 className="display page-title">Small in.<br /><span className="title-lime">Sharp out.</span></h1><p>Enlarge pictures in this browser for free, or send pictures and clips to a model.</p></div>
    <div className="upscale-box">{out && file ? <Compare before={<img src={file.url} alt="Before" />} after={<img src={out.url} alt="After" />} /> : file ? <MediaSlot accept={kind} label="Your file" value={file} onChange={(f) => { setFile(f); setOut(undefined); }} /> : <div className="upscale-empty"><Compare before={<div className="blurry"><Art name="Upscale" scene={{ world: 'peaks', mood: 'golden', seed: 0.62 }} /></div>} after={<Art name="Upscale" scene={{ world: 'peaks', mood: 'golden', seed: 0.62 }} />} /><MediaSlot accept={kind} label={`Add a ${kind === 'image' ? 'picture' : 'clip'}`} hint="Drop it here" value={undefined} onChange={setFile} /></div>}{busy && <div className="upscale-busy"><p>{busy.words}</p><div className="progress"><i style={{ width: `${busy.at * 100}%` }} /></div></div>}</div>
    <div className="upscale-bar"><Segments label="Kind" value={kind} options={[['image', 'Picture'], ['video', 'Clip']]} onChange={(k) => { setKind(k); setFile(undefined); setOut(undefined); }} />{kind === 'image' && <Segments label="Where" value={way} options={[['here', 'In this browser'], ['model', 'With a model']]} onChange={setWay} />}{local ? <Segments label="How much" value={factor} options={[['2', '2×'], ['4', '4×']]} onChange={setFactor} /> : <><ModelChip draft={draft} /><SettingChips draft={draft} /></>}<span className="grow" />{out && <><span className="small dim">{out.size}</span><Button onClick={() => save(out.blob, fileName('enlarged', out.blob.type))}><Download size={15} />Download</Button></>}<GenerateButton draft={{ sending: Boolean(busy) || draft.sending }} onClick={() => void start()}>Enlarge</GenerateButton></div>{local && note && <p className="center faint small" style={{ marginTop: 10 }}>{note}</p>}
    {made.length > 0 && <section className="section"><div className="section-head"><h2>Enlarged</h2></div><Results list={made} /></section>}</div>;
}
