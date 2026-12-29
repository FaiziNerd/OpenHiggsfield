import { scanCuts, selectCuts, type CutAnalysis } from '@openhiggsfield/on-device';
import { Button, Field, IconButton, Range, Segments, Switch, toast } from '@openhiggsfield/ui';
import { ArrowRight, Play, Scissors, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cameraClip } from '../../kit/local.ts';
import { MediaButton, MediaSlot } from '../../kit/media-pick.tsx';
import { toMedia, type Media } from '../../kit/media.ts';
import { go } from '../../kit/router.ts';
import { assemble, equalCuts, join, layout, moves, needsClip, resize, seconds, split, type Part } from './parts.ts';
import './style.css';

const stamp = (time: number) => time.toFixed(3) + ' s';
export default function MatchCuts() {
  const [source, setSource] = useState<Media>();
  const [photos, setPhotos] = useState<Media[]>([]);
  const [scan, setScan] = useState<CutAnalysis>();
  const [parts, setParts] = useState<Part[]>([]);
  const [mode, choose] = useState<'auto' | 'equal'>('auto');
  const [threshold, sensitivity] = useState(27);
  const [count, setCount] = useState(4);
  const [aspect, shape] = useState('16:9');
  const [sound, setSound] = useState(true);
  const [problem, explain] = useState('');
  const [busy, status] = useState<{ text: string; value: number; stop?: AbortController }>();
  const [cursor, seek] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const live = useRef(new Set<string>());
  const job = useRef<AbortController | undefined>(undefined);
  const selected = (part: Part) => photos.find(p => p.url === part.photo);
  const pending = parts.filter(needsClip);
  useEffect(() => () => {
    job.current?.abort();
    for (const url of live.current) URL.revokeObjectURL(url);
  }, []);
  function release(file?: Media) {
    if (file) { URL.revokeObjectURL(file.url); live.current.delete(file.url); }
  }
  function replace(next: Part[]) {
    for (const part of parts) if (!next.some(p => p.clip === part.clip)) release(part.clip);
    setParts(next);
  }
  function reset(file?: Media) {
    release(source);
    if (file) live.current.add(file.url);
    setSource(file); setScan(undefined); replace([]); explain(''); seek(0);
  }
  function distribute(result: CutAnalysis) {
    const cuts = mode === 'auto' ? selectCuts(result.frames, result.duration, threshold) : equalCuts(result.duration, count);
    replace(layout(cuts, result.duration, photos));
  }
  async function detect() {
    if (busy || !source) return;
    if (scan) { distribute(scan); return; }
    const stop = job.current = new AbortController();
    explain('');
    const progress = (value: number) => status({ text: 'Finding cuts', value, stop });
    try {
      progress(0);
      const result = await scanCuts(source.blob, stop.signal, progress);
      setScan(result); setSound(!!result.sound);
      shape(result.width === result.height ? '1:1' : result.width > result.height ? '16:9' : '9:16');
      distribute(result);
    } catch (e) { if (!stop.signal.aborted) explain((e as Error).message); }
    finally { job.current = undefined; status(undefined); }
  }
  function edit(part: Part, fields: Partial<Part>) {
    replace(parts.map(p => p === part ? { ...p, ...fields, clip: undefined, error: undefined } : p));
  }
  function add(files: Media[]) {
    const room = 5 - photos.length;
    if (files.length > room) toast('Using the first five photos.');
    files.slice(room).forEach(release);
    const accepted = files.slice(0, room);
    accepted.forEach(m => live.current.add(m.url));
    setPhotos([...photos, ...accepted]);
  }
  function remove(file: Media) {
    release(file); setPhotos(photos.filter(p => p !== file));
    replace(parts.map(p => p.photo === file.url ? { ...p, photo: undefined, clip: undefined, error: undefined } : p));
  }
  function jump(time: number) {
    const player = video.current;
    if (player) { player.pause(); player.currentTime = time; seek(time); }
  }
  async function prepare(only?: string) {
    if (busy) return;
    const stop = job.current = new AbortController();
    const next = [...parts];
    explain('');
    try {
      for (const [i, part] of next.entries()) {
        const file = selected(part);
        if (!file || !needsClip(part) || (only && part.id !== only)) continue;
        const progress = (value: number) => status({ text: 'Preparing segment ' + (i+1) + ' of ' + next.length, value, stop });
        progress(0);
        try {
          const blob = await cameraClip(file.blob, { move: part.move, seconds: seconds(part), aspect, quickDepth: true }, progress, stop.signal);
          stop.signal.throwIfAborted();
          const clip = toMedia(blob, file.name + ' · camera');
          live.current.add(clip.url);
          next[i] = { ...part, clip, error: undefined };
        } catch {
          if (stop.signal.aborted) return;
          next[i] = { ...part, error: 'The camera move could not be rendered. Try again, pick a different picture or use Still.' };
        }
        setParts([...next]);
      }
    } finally { job.current = undefined; status(undefined); }
  }
  async function open() {
    if (!source || !scan || busy) return;
    status({ text: 'Saving the edit', value: 1 }); explain('');
    try {
      const timeline = await assemble(parts, source, photos, aspect, sound ? scan.sound : undefined);
      go('editor/' + timeline.id);
    } catch (e) { explain((e as Error).message); }
    finally { status(undefined); }
  }
  return <div className="page match-cuts">
    <header><span className="badge">VIDEO</span><h1 className="display page-title">Match cuts</h1>
      <p>Use a reference clip’s timing. Keep the shots you like and replace the rest with your pictures.</p></header>
    {busy && <div className="cut-progress" role="status">
      <span>{busy.text}</span><progress value={busy.value} max={1} />
      {busy.stop && <Button size="small" onClick={() => busy.stop?.abort()}>Stop</Button>}
    </div>}
    {problem && <p role="alert">{problem}</p>}
    <fieldset disabled={!!busy}>
      <div className="cut-source stack">
        {source ? <>
          <video ref={video} src={source.url} controls playsInline aria-label="Reference preview" onTimeUpdate={e => seek(e.currentTarget.currentTime)} />
          <div className="row wrap between"><strong className="cut">{source.name}</strong><Button size="small" onClick={() => reset()}>Change clip</Button></div>
        </> : <MediaSlot label="Add a reference clip" accept="video" value={source} onChange={reset} />}
        <div className="row wrap between">
          <h2>Pictures · {photos.length}/5</h2>
          {photos.length < 5 && <MediaButton label="Add pictures" accept="image" many onPick={add}>Add pictures</MediaButton>}
        </div>
        {!!photos.length && <div className="cut-photos">{photos.map((p, i) => <div key={p.url}>
          <img src={p.url} alt={p.name} /><small>{i+1}</small><IconButton label={'Remove picture ' + (i+1)} onClick={() => remove(p)}><X size={13} /></IconButton>
        </div>)}</div>}
        <Segments label="Cut method" value={mode} onChange={choose} options={[[ 'auto', 'Detect changes' ], [ 'equal', 'Equal lengths' ]]} />
        {mode === 'auto' ? <Range label="Cut threshold" value={threshold} min={5} max={80} onChange={sensitivity} /> :
          <Range label="Number of segments" min={1} max={12} value={count} onChange={setCount} />}
        <p className="small dim">{mode === 'auto' ? 'Lower the threshold to detect smaller changes. Review up to twelve segments.' : 'Divide into equal segments at least a quarter second long.'}
          {scan && ' Rebuilding replaces manual edits and applies the pictures in order.'}</p>
        <Button tone="lime" disabled={!source} onClick={() => void detect()}><Scissors size={16} />{scan ? 'Rebuild segments' : 'Find cuts'}</Button>
        {scan && <Range label="Reference position" value={cursor} min={0} max={scan.duration} step={.05} show={stamp(cursor)} onChange={jump} />}
        {scan && <div className="row wrap between"><span className="small">{stamp(cursor)}</span>
          <Button size="small" disabled={parts.length >= 12} onClick={() => {
            const next = split(parts, video.current?.currentTime ?? cursor);
            if (next === parts) toast('Choose a point at least a quarter second from both edges.');
            else replace(next);
          }}>Split at playhead</Button></div>}
        <small className="dim">Free on this device. Camera moves estimate depth locally and need no model downloads.</small>
      </div>
      <section className="stack cut-parts">
        {!scan ? <div className="cut-instructions">
          <Scissors size={28} /><h2>Build your sequence</h2>
          <p>Add a reference and up to five pictures. Find cuts, adjust timing and choose a still or camera move for each segment.</p>
          <p className="dim">Open the result in Editing Room to preview, change the mix or export.</p>
        </div> : <>
          <div className="row wrap between"><h2>{parts.length} segments · {stamp(scan.duration)}</h2>
            <Segments label="Output shape" value={aspect} options={[[ '16:9','16:9' ],[ '9:16','9:16' ],[ '1:1','1:1' ]]} onChange={value => {
              shape(value); replace(parts.map(p => ({ ...p, clip: undefined, error: undefined })));
            }} /></div>
          {scan.sound ? <div className="row"><Switch label="Keep reference sound" on={sound} onChange={setSound} />Keep reference sound</div> :
            <small className="dim">{scan.audioProblem ?? 'The reference is silent.'}</small>}
          {parts.map((part, i) => {
            const photo = selected(part);
            return <article className="panel stack" key={part.id} aria-label={'Segment ' + (i+1)}>
              <div className="row wrap between">
                <Button size="small" aria-label={'Review segment ' + (i+1)} onClick={() => jump(part.start)}><Play size={13} />{i+1} · {stamp(part.start)} – {stamp(part.end)}</Button>
                <small>{part.error ? 'Needs attention' : needsClip(part) ? 'Waiting' : 'Ready'}</small>
              </div>
              <div className="cut-settings">
                {part.clip ? <video src={part.clip.url} muted controls playsInline aria-label={'Move ' + (i+1)} /> :
                  photo ? <img src={photo.url} alt={photo.name} /> : <video muted playsInline preload="metadata" src={source!.url + '#t=' + (part.start + .05)} />}
                <div className="stack">
                  <Field label="Picture"><select className="input" aria-label={'Picture for segment ' + (i+1)} value={part.photo ?? ''} onChange={e => edit(part, { photo: e.target.value || undefined })}>
                    <option value="">Keep the reference</option>{photos.map((p, j) => <option key={p.url} value={p.url}>{j+1} · {p.name}</option>)}
                  </select></Field>
                  {photo && <Field label="Motion"><select className="input" aria-label={'Motion for segment ' + (i+1)} value={part.move} onChange={e => edit(part, { move: e.target.value })}>
                    {moves.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                  </select></Field>}
                </div>
              </div>
              {parts[i+1] && <div className="row between wrap">
                <Range label={'Cut ' + (i+1)} min={part.start + .25} max={parts[i+1]!.end - .25} step={.001} value={part.end} show={stamp(part.end)} onChange={end => replace(resize(parts, i, end))} />
                <Button size="small" aria-label={'Join after segment ' + (i+1)} onClick={() => replace(join(parts, i))}>Join next</Button>
              </div>}
              {part.error && <p className="small" role="alert">{part.error}</p>}
              {needsClip(part) && <Button size="small" onClick={() => void prepare(part.id)}>{part.error ? 'Retry' : 'Prepare'} segment {i+1}</Button>}
            </article>;
          })}
          {!!pending.length && <Button tone="lime" onClick={() => void prepare()}>Prepare remaining moves · {pending.length}</Button>}
          <Button disabled={!!pending.length} tone={pending.length ? 'soft' : 'lime'} onClick={() => void open()}>Open in Editing Room <ArrowRight size={16} /></Button>
          <small className="dim">This saves an editable local timeline. The reference audio stays synchronized on a separate track when enabled.</small>
        </>}
      </section>
    </fieldset>
  </div>;
}
