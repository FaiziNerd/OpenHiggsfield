import { asset, type Framing } from '@openhiggsfield/studio-core';
import { Button, Dialog, Range } from '@openhiggsfield/ui';
import { Crosshair } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { centered, subjectAt } from './framing.tsx';
import { useAsset } from './live.ts';
import './follow.css';

type Props = {
  source?: { url: string; blob: Blob }; assetId?: string;
  framing?: Framing; change: (next: Framing) => void;
};

export function TrackButton(props: Props) {
  const [open, show] = useState(false);
  const stored = useAsset(props.assetId);
  const url = props.source?.url ?? stored;
  return <>
    <Button size="small" disabled={!url} onClick={() => show(true)}>
      <Crosshair size={15} />{props.framing?.track ? 'Review tracking' : 'Follow subject'}
    </Button>
    {open && url && <TrackDialog {...props} url={url} close={() => show(false)} />}
  </>;
}

function TrackDialog({ source, assetId, framing, change, url, close }: Props & { url: string; close: () => void }) {
  const [time, setTime] = useState(0);
  const [ratio, setRatio] = useState(16 / 9);
  const [duration, setDuration] = useState(0);
  const [marks, setMarks] = useState(() => framing?.track?.filter(p => p.manual) ?? []);
  const [path, setPath] = useState(framing?.track);
  const [progress, report] = useState<number>();
  const [error, warn] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const job = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => job.current?.abort(), []);
  const busy = progress !== undefined;
  const marked = marks.find(p => p.time === time);
  const point = marked ?? (path && subjectAt(path, time));
  const reviews = path?.filter((sample, i) => !sample.manual &&
    (sample.cut || (sample.lost && !path[i - 1]?.lost))) ?? [];
  function choose(x: number, y: number) {
    const keep = marks.filter(p => p.time !== time);
    setMarks([...keep, { time, x, y, manual: true }].sort((a, b) => a.time - b.time));
    setPath(undefined);
    warn('');
  }
  function select(e: MouseEvent<HTMLButtonElement>) {
    if (e.detail === 0) { choose(point?.x ?? 50, point?.y ?? 50); return; }
    const box = e.currentTarget.getBoundingClientRect();
    const percent = (n: number) => Math.max(0, Math.min(100, Math.round(n * 1000) / 10));
    choose(percent((e.clientX - box.left) / box.width), percent((e.clientY - box.top) / box.height));
  }
  function nudge(e: KeyboardEvent<HTMLButtonElement>) {
    const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
    const y = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
    if (!x && !y) return;
    e.preventDefault();
    const limit = (n: number) => Math.min(100, Math.max(0, n));
    const step = e.shiftKey ? 5 : 1;
    choose(limit((point?.x ?? 50) + x * step), limit((point?.y ?? 50) + y * step));
  }
  function seek(value: number) {
    if (busy || !video.current || !duration) return;
    setTime(value);
    video.current.currentTime = Math.min(value, Math.max(0, duration - .001));
  }
  async function track() {
    if (busy) return;
    const controller = new AbortController();
    job.current = controller;
    report(0);
    warn('');
    try {
      const file = source?.blob ?? await asset(assetId);
      if (!file) throw Error('Choose the source video again.');
      const { followSubject } = await import('@openhiggsfield/on-device');
      const result = await followSubject(file, marks, controller.signal, report);
      if (!controller.signal.aborted) setPath(result);
    } catch (e) {
      if (!controller.signal.aborted) warn((e as Error).message);
    } finally {
      if (job.current === controller) report(undefined);
    }
  }
  function apply(next: Framing) { change(next); close(); }
  return <Dialog open title="Follow subject" width={740} onClose={close}>
    <div className="stack follow">
      <p className="small dim">Select a distinct detail on the first frame. Track it, then scrub through the source and select it again wherever the marker slips. Recheck scene changes before saving.</p>
      <button className="follow-area" type="button" aria-label="Mark subject" disabled={!duration || busy} onClick={select}
        onKeyDown={nudge} title="Use the arrow keys to adjust the marker"
        style={{ width: 'min(100%, ' + ratio * 38 + 'dvh)', aspectRatio: ratio }}>
        <video ref={video} muted playsInline preload="auto" src={url}
          onLoadedData={e => {
            const el = e.currentTarget;
            if (!el.videoHeight || !Number.isFinite(el.duration)) { warn('Choose a clip with a known duration.'); return; }
            setRatio(el.videoWidth / el.videoHeight);
            setDuration(el.duration);
          }}
          onError={() => warn('This video could not be decoded. Choose another clip.')} />
        {point && <i className="follow-point" data-lost={point.lost || undefined}
          style={{ left: point.x + '%', top: point.y + '%' }} />}
      </button>
      {marks.length > 0 && <Range label="Source time" min={0} max={Math.floor(duration * 1000) / 1000}
        step={.001} value={time} show={time.toFixed(3) + ' s'} onChange={seek} />}
      <div className="row wrap">
        {marks.map(mark => <Button key={mark.time} size="small" disabled={busy} onClick={() => seek(mark.time)}>
          {mark.time ? 'Correction ' + mark.time.toFixed(2) + ' s' : 'Start'}
        </Button>)}
        {marked && marked.time > 0 && <Button size="small" disabled={busy} onClick={() => {
          setMarks(marks.filter(p => p !== marked)); setPath(undefined);
        }}>Remove correction</Button>}
      </div>
      {!!reviews.length && <label className="field">
        <span>Review cuts and uncertain matches</span>
        <select className="input" value={reviews.some(p => p.time === time) ? time : ''} disabled={busy} onChange={e => seek(+e.target.value)}>
          <option value="" disabled>Jump to a frame</option>
          {reviews.map(p => <option key={p.time} value={p.time}>{p.lost ? 'Check subject' : 'Cut'} · {p.time.toFixed(3)} s</option>)}
        </select>
      </label>}
      {point?.lost && <p className="small">Match uncertain. Select the subject here to correct it.</p>}
      {error && <p role="alert">{error}</p>}
      {busy && <progress value={progress} max={1} aria-label="Tracking progress" />}
      <div className="row wrap between">
        {framing?.track && <Button size="small" disabled={busy} onClick={() => {
          const { track: _removed, ...rest } = framing;
          apply(rest);
        }}>Remove tracking</Button>}
        {busy ? <Button onClick={() => job.current?.abort()}>Stop tracking</Button> :
          path ? <Button tone="lime" onClick={() => apply({ ...centered, zoom: framing?.zoom ?? 100,
            x: framing?.track ? framing.x : 50, y: framing?.track ? framing.y : 50, track: path })}>Apply tracking</Button> :
          <Button tone="lime" disabled={!marks.length || !duration} onClick={() => void track()}>Track subject</Button>}
      </div>
      <p className="small dim">Tracking runs in this browser. Fill keeps the subject in the crop where the source allows it. Fit and Blur pause tracking.</p>
    </div>
  </Dialog>;
}
