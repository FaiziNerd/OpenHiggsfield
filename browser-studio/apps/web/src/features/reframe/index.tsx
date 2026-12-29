import { addClip, addCreation, creations, edits, keep, newEdit, sourceIds, type Framing } from '@openhiggsfield/studio-core';
import { Button, Pick, toast } from '@openhiggsfield/ui';
import { ArrowRight, Crop, Download, Film, ImageIcon, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { lengthOfMedia } from '../../kit/duration.ts';
import { TrackButton } from '../../kit/follow.tsx';
import { centered, FramingControls, paintFramed, shapes } from '../../kit/framing.tsx';
import { ratioOf } from '../../kit/local.ts';
import { MediaButton } from '../../kit/media-pick.tsx';
import { fileName, fromCreation, picture, save, type Media } from '../../kit/media.ts';
import { png } from '../../kit/paint.ts';
import { go } from '../../kit/router.ts';
import './reframe.css';

function Preview({ media, aspect, frame, ready }: {
  media: Media; aspect: string; frame: Framing; ready: (enabled: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, play] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const ratio = ratioOf(aspect);
  useEffect(() => {
    if (!loaded) return;
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    let raf = 0;
    const paint = () => {
      const source = video.current ?? still.current;
      if (!source) return;
      const w = video.current?.videoWidth ?? still.current!.naturalWidth;
      const h = video.current?.videoHeight ?? still.current!.naturalHeight;
      g.fillStyle = '#000';
      g.fillRect(0, 0, surface.width, surface.height);
      if (w && h) paintFramed(g, source, w, h, frame, video.current?.currentTime ?? 0);
      if (playing) raf = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(raf);
  }, [loaded, playing, frame, aspect]);
  const loadedMedia = () => { setLoaded(true); ready(true); };
  const failed = () => { ready(false); toast('This browser cannot open that file.', { bad: true }); };
  return <>
    {media.kind === 'video'
      ? <video ref={video} hidden playsInline preload="auto" muted loop src={media.url} onLoadedData={loadedMedia} onError={failed} onPlay={() => play(true)} onPause={() => play(false)} />
      : <img ref={still} hidden alt="" src={media.url} onLoad={loadedMedia} onError={failed} />}
    <canvas ref={canvas} aria-label="Reframed preview" width={Math.round(960 * Math.min(1, ratio))} height={Math.round(960 / Math.max(1, ratio))} />
    {media.kind === 'video' && <Button className="reframe-play" size="small" disabled={!loaded}
      onClick={() => playing ? video.current?.pause() : void video.current?.play().catch(failed)}>
      {playing ? <><Pause size={14} />Pause</> : <><Play size={14} />Play</>}
    </Button>}
  </>;
}

export default function Reframe({ query }: PageProps) {
  const [source, pick] = useState<Media>();
  const [aspect, shape] = useState('9:16');
  const [framing, adjust] = useState<Framing>(centered);
  const [busy, wait] = useState(false);
  const [ready, enable] = useState(false);
  function select(next: Media) {
    enable(false);
    adjust(current => current.track ? centered : current);
    pick(next);
  }
  useEffect(() => {
    const id = query.get('use');
    if (!id) return;
    let active = true;
    void fromCreation(id).then((media) => {
      if (!active) { if (media) URL.revokeObjectURL(media.url); return; }
      if (!media || media.kind === 'audio') { if (media) URL.revokeObjectURL(media.url); toast('Select a video or still from Library.', { bad: true }); return; }
      const item = creations.find(id);
      select({ ...media, name: item?.title || item?.prompt || media.name });
    }).catch((error) => { if (active) toast((error as Error).message, { bad: true }); });
    return () => { active = false; };
  }, [query]);
  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);
  async function saveStill() {
    if (!source || source.kind !== 'image' || !ready || busy) return;
    wait(true);
    try {
      const { movieSize } = await import('@openhiggsfield/on-device');
      const canvas = Object.assign(document.createElement('canvas'), movieSize(ratioOf(aspect), 1920));
      const ctx = canvas.getContext('2d')!;
      const image = await picture(source.blob);
      try {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        paintFramed(ctx, image, image.width, image.height, framing);
      } finally { image.close(); }
      const result = await png(canvas);
      const prompt = 'Reframe · ' + source.name.slice(0, 54);
      save(result, fileName(prompt, result.type));
      try {
        const copy = await addCreation(result, {
          kind: 'image', modelName: 'Reframe', from: 'reframe', aspect, prompt,
          resolution: canvas.width + '×' + canvas.height, sourceIds: sourceIds(source.assetId),
        });
        toast('Picture saved to Library.', { href: '#/assets?open=' + copy.id, link: 'Open' });
      } catch { toast('Keep the downloaded picture. Browser storage could not save a Library copy.', { bad: true }); }
    } catch (error) { toast((error as Error).message, { bad: true }); }
    finally { wait(false); }
  }
  async function create() {
    if (!source || !ready || busy) return;
    wait(true);
    try {
      const full = source.kind === 'image' ? 60 : await lengthOfMedia(source.blob, source.kind);
      const assetId = source.assetId ?? await keep(source.blob, source.name);
      const name = source.name.slice(0, 54);
      const edit = addClip({ ...newEdit(`Reframe · ${name}`), aspect }, {
        kind: source.kind, name, assetId, full, length: source.kind === 'image' ? 3 : full, framing,
      });
      await edits.save(edit);
      go('editor/' + edit.id, { clip: edit.clips[0]!.id });
    } catch (error) { toast((error as Error).message, { bad: true }); wait(false); }
  }
  return <div className="reframe-page">
    <aside className="stack">
      <h1 className="display">Reframe</h1>
      <p className="dim">Adapt a clip or photo for a different screen. Your file stays in this browser.</p>
      <div className="row">
        <MediaButton label="Choose video" className="btn btn-soft grow" accept="video" onPick={([m]) => m && select(m)}><Film size={16} />Video</MediaButton>
        <MediaButton label="Choose image" className="btn btn-soft grow" accept="image" onPick={([m]) => m && select(m)}><ImageIcon size={16} />Image</MediaButton>
      </div>
      <div className="row between"><span className="label">Output shape</span><Pick label="Shape" value={aspect} values={shapes} onChange={shape} /></div>
      <FramingControls label="Crop and zoom" value={framing} change={(next) => adjust(next ?? centered)} />
      {source?.kind === 'video' && ready && <TrackButton key={source.url} source={source} framing={framing} change={adjust} />}
      {source?.kind === 'image' && <Button disabled={!ready || busy} onClick={() => void saveStill()}>
        <Download size={16} />Save PNG
      </Button>}
      <Button tone="lime" disabled={!ready} busy={busy} onClick={() => void create()}>Open in Editing Room <ArrowRight size={16} /></Button>
      <p className="small dim">{source?.kind === 'image' && 'PNG uses a 1920 px long edge. '}Editing Room creates a new timeline. Trim, add captions and export there.</p>
    </aside>
    <section className="reframe-stage" aria-label="Preview">
      {source ? <Preview key={source.url} media={source} frame={framing} aspect={aspect} ready={enable} /> :
        <div className="reframe-example">
          <img src="./reel/after-hours.jpg" alt="" />
          <div style={{ aspectRatio: String(ratioOf(aspect)), width: `min(88cqw, ${88 * ratioOf(aspect)}cqh)` }}><Crop size={24} />{aspect}</div>
        </div>}
      <span className="small cut">{source ? source.name : 'Choose a video or image to start'}</span>
    </section>
  </div>;
}
