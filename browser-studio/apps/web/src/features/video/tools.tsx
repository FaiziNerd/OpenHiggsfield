import { Button, Field } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import { addCreation } from '@openhiggsfield/studio-core';
import { run, askForSource, isOn } from '../../kit/studio.ts';
import { LOCAL_MODELS } from '@openhiggsfield/providers';
import { input, type Media } from '../../kit/media.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import type { Mode } from '../../kit/convert.ts';

export function VideoTools({ clip }: { clip?: Media }) {
  const [mode, choose] = useState<Mode>('60');
  const [status, tell] = useState('');
  const [working, busy] = useState(false);
  const control = useRef<AbortController | null>(null);
  async function start() {
    if (!clip) return;
    const task = new AbortController();
    control.current = task;
    busy(true);
    try {
      const { convert } = await import('../../kit/convert.ts');
      const blob = await convert(clip.blob, mode, task.signal, tell);
      await addCreation(blob, { kind: 'video', from: 'video', modelName: 'Browser export', prompt: mode === 'hdr' ? '10-bit PQ · ' + clip.name : mode + ' fps · ' + clip.name });
      tell('Saved to your video library.');
    } catch (e) { tell(task.signal.aborted ? 'Stopped.' : (e as Error).message); }
    finally { busy(false); }
  }
  return <div className="panel stack">
    <Field label="Local video export">
      <select className="input" value={mode} disabled={working} onChange={e => choose(e.target.value as Mode)}>
        {['30','48','60'].map(f => <option key={f} value={f}>Smoother video · {f} fps</option>)}
        <option value="hdr">SDR to HDR · 10-bit PQ</option>
      </select>
    </Field>
    <p className="small dim">{mode === 'hdr' ? 'Maps Rec. 709 to BT.2020 PQ with 203 nit white. Use a 10-bit VP9 player. Lost highlights stay clipped.' : 'Motion interpolation estimates the frames between existing frames.'} Runs in this browser. Short clips work best.</p>
    {working ? <Button onClick={() => control.current?.abort()}>Stop export</Button> : <Button disabled={!clip} onClick={() => void start()}>Convert locally</Button>}
    <small role="status">{status}</small>
  </div>;
}

export function LipSync({ portrait }: { portrait?: Media }) {
  const [audio, set] = useState<Media>();
  const [duration, length] = useState('5');
  const [aspect, size] = useState('16:9');
  const [seconds, measure] = useState<number>();
  const [error, fail] = useState(false);
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio.url); }, [audio]);
  const short = seconds !== undefined && seconds + 0.02 < Number(duration);
  const [consent, allow] = useState(false);
  useEffect(() => allow(false), [portrait]);
  const [working, busy] = useState(false);
  const model = LOCAL_MODELS.find(m => m.id === 'lip-sync')!;
  async function start() {
    if (!isOn('comfyui')) { askForSource('Connect ComfyUI for local lip sync.'); return; }
    busy(true);
    try { await run({ model, prompt: 'Natural expression', start: input(portrait), audio: input(audio), duration, aspect }, 'video'); }
    finally { busy(false); }
  }
  return <div className="panel stack"><h3>Local lip sync · LTX 2.5</h3>
    <p className="small dim">Pick a recording at least as long as the shot. The model approximates speech movements.</p>
    <MediaSlot label="Recording" accept="audio" value={audio} onChange={a => { set(a); allow(false); measure(undefined); fail(false); }} />
    {audio && <audio key={audio.url} src={audio.url} controls preload="metadata"
      onLoadedMetadata={e => { if (Number.isFinite(e.currentTarget.duration)) measure(e.currentTarget.duration); }}
      onError={() => fail(true)}/>}
    {error && <p className="small dim">This browser cannot preview the recording. Verify its duration before continuing.</p>}
    {short && <p role="alert" className="small">The recording is too short for this duration.</p>}
    <select aria-label="Lip sync aspect" className="input" value={aspect} onChange={e => size(e.target.value)}>{model.aspect!.values.map(a => <option key={a} value={a}>{a}</option>)}</select>
    <select aria-label="Lip sync duration"  className="input" value={duration} onChange={e => length(e.target.value)}>{model.duration!.values.map(s => <option key={s} value={s}>{s} seconds</option>)}</select>
    <label><input type="checkbox" checked={consent} onChange={e => allow(e.target.checked)} /> I have permission to animate this person with this recording.</label>
    <Button disabled={!audio || !portrait || !consent || short || working} onClick={() => void start()}>Animate portrait locally</Button>
  </div>;
}
