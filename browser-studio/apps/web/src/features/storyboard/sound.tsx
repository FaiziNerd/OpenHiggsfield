import { Button, Dialog, IconButton, Range, toast } from '@openhiggsfield/ui';
import { clipAt, lengthOf, saveAnimatic, type Edit } from '@openhiggsfield/studio-core';
import { Download, Music, Pause, Play, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { drawFrame, Pictures } from '../../kit/edit-renderer/film.ts';
import { exportTimeline, playTimeline } from '../../kit/edit-renderer/transport.ts';
import { ratioOf } from '../../kit/local.ts';
import { MediaButton } from '../../kit/media-pick.tsx';
import { clock, type Media } from '../../kit/media.ts';

export interface DraftSound { file: Media; full: number; volume: number; delay: number }

export function SoundPicker({ label, value, duration, pick, change }: {
  label: string; value?: DraftSound; duration: number; pick: (file: Media) => void;
  change: (sound?: DraftSound) => void;
}) {
  const Icon = label === 'Soundtrack' ? Music : Volume2;
  const audible = value ? Math.min(value.full, Math.max(0, duration - value.delay)) : 0;
  return <div className="story-sound" role="group" aria-label={label}>
    <div className="row between">
      <MediaButton accept="audio" label={(value ? 'Replace ' : 'Add ') + label.toLowerCase()} onPick={files => pick(files[0]!)}>
        <Icon size={15} />{value ? 'Replace audio' : label}
      </MediaButton>
      {value && <IconButton label={'Remove ' + label.toLowerCase()} onClick={() => change()}><X size={15} /></IconButton>}
    </div>
    {value && <>
      <strong>{value.file.name}</strong>
      <Range label={label + ' volume'} min={0} max={100} value={Math.round(value.volume * 100)} show={Math.round(value.volume * 100) + '%'}
        onChange={percent => change({ ...value, volume: percent / 100 })} />
      <Range label={label + ' delay'} min={0} max={Math.max(duration, value.delay)} step={0.05} value={value.delay}
        show={value.delay.toFixed(2) + ' s'} onChange={delay => change({ ...value, delay })} />
      <small className="dim">{!value.volume ? 'Muted' : audible > 0 ? audible.toFixed(2) + ' s used of ' + value.full.toFixed(2) + ' s' : 'Starts after this interval. Reduce the delay to hear it.'}</small>
    </>}
  </div>;
}

export function Review({ edit, close, create }: { edit: Edit; close: () => void; create: () => void }) {
  const [time, seek] = useState(0);
  const [playing, play] = useState(false);
  const [progress, show] = useState<number>();
  const [error, warn] = useState('');
  const cancel = useRef<AbortController | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pictures] = useState(() => new Pictures());
  const total = lengthOf(edit);
  const ratio = ratioOf(edit.aspect);
  const current = clipAt(edit, time) ?? edit.clips.at(-1)!;
  function jump(t: number) { play(false); seek(t); }

  useEffect(() => () => { cancel.current?.abort(); pictures.dispose(); }, [pictures]);
  useEffect(() => {
    if (!playing && canvas.current) void drawFrame(canvas.current, edit, time, pictures, true)
      .catch(error => warn((error as Error).message));
  }, [edit, time, playing, pictures]);
  useEffect(() => {
    if (!playing || !canvas.current) return;
    warn('');
    return playTimeline({ edit, canvas: canvas.current, pictures, from: time, tick: seek,
      end: message => { play(false); if (message) warn(message); } });
  }, [playing, edit, pictures]);
  async function render() {
    play(false);
    warn('');
    const control = cancel.current = new AbortController();
    show(0);
    try {
      await exportTimeline(edit, control.signal, show, saveAnimatic);
      if (!control.signal.aborted) toast('Animatic saved to Library. Use Reopen edit to change the timing or sound.');
    } catch (e) {
      if (!control.signal.aborted) warn((e as Error).message);
    } finally { show(undefined); }
  }
  return <Dialog open title="Preview animatic" width={850} onClose={close}>
    <div className="story-review">
      <canvas ref={canvas} width={Math.round(1280 * Math.min(1, ratio))} height={Math.round(1280 / Math.max(1, ratio))} aria-label="Animatic preview" />
      <div className="story-scrub">
        <IconButton label={playing ? 'Pause animatic' : 'Play animatic'} disabled={progress !== undefined} onClick={() => play(!playing)}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </IconButton>
        <input aria-label="Animatic position" type="range" min={0} max={total} step={0.01} value={time} onChange={e => jump(+e.target.value)} />
        <span>{clock(time)} / {clock(total)}</span>
      </div>
      <div className="story-cuts" role="group" aria-label="Shots">
        {edit.clips.map((shot, i) => <button key={shot.id} type="button" aria-label={'Go to shot ' + (i + 1)}
          aria-current={current.id === shot.id ? 'true' : undefined} style={{ flexGrow: shot.length }}
          onClick={() => jump(shot.start)}>{i + 1}
          {edit.sounds.some(c => c.follow?.shotId === shot.id && c.volume && c.length) && <Volume2 size={12} />}
        </button>)}
      </div>
      <div className="row between wrap">
        <span className="small dim">{current.name} · {edit.sounds.length} audio {edit.sounds.length === 1 ? 'clip' : 'clips'}</span>
        <div className="row wrap">
          <Button size="small" disabled={progress !== undefined} onClick={create}>Open in Editing Room</Button>
          {progress === undefined ? <Button tone="lime" size="small" onClick={() => void render()}><Download size={14} />Export animatic</Button>
            : <Button size="small" onClick={() => cancel.current?.abort()}>Stop · {Math.round(progress * 100)}%</Button>}
        </div>
      </div>
      <small className="dim">Export saves the movie to Library and keeps an editable timeline with its source files on this device.</small>
      {error && <p role="alert">{error}</p>}
    </div>
  </Dialog>;
}
