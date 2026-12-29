import { addCreation, creations, sourceIds, hasExtent, previewSize, revise, sources, type DrawingHistory, type Mark, type Point } from '@openhiggsfield/studio-core';
import { Button, Compare, IconButton, LinkButton, Range, Segments, toast } from '@openhiggsfield/ui';
import { Brush, Eraser, Redo2, Sparkles, Square, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { useLive } from '../../kit/live.ts';
import { MediaButton } from '../../kit/media-pick.tsx';
import { fromCreation, picture, save, toMedia, type Media } from '../../kit/media.ts';
import { paint, surface } from '../../kit/paint.ts';
import { to } from '../../kit/router.ts';
import { askForSource, modelLists, pairedImageEdit } from '../../kit/studio.ts';
import { Surface, surfaceHelp } from '../../kit/surface.tsx';
import { initial, revision, type Mode } from './region.ts';
import './retouch.css';

const tools = [['brush', 'Brush', Brush], ['box', 'Box', Square], ['eraser', 'Subtract', Eraser]] as const;
const modes = [['adjust', 'Adjust'], ['erase', 'Remove'], ['prompt', 'AI edit']] as const;
function Retouch({ photo, source, reset }: { photo: Media; source: ImageBitmap; reset: () => void }) {
  const [tool, select] = useState<typeof tools[number][0]>('brush');
  const [size, change] = useState(85);
  const [history, set] = useState<DrawingHistory>({ marks: [], past: [], future: [] });
  const [mode, choose] = useState<Mode>('adjust');
  const [values, adjust] = useState({ ...initial, brightness: 120 });
  const [prompt, instruct] = useState('');
  const [proposal, preview] = useState<Media & { strength?: number }>();
  const [strength, changeStrength] = useState(75);
  const [method, selectMethod] = useState<'paired'|'qwen'>('paired');
  const direct = useLive(sources).comfyui?.on;
  useLive(modelLists);
  const installed = pairedImageEdit();
  const paired = mode === 'prompt' && installed && (method === 'paired' || !direct);
  const [saved, remember] = useState('');
  const [busy, status] = useState('');
  const [problem, error] = useState('');
  const job = useRef<AbortController | null>(null);
  const { marks, past, future } = history;
  const ratio = source.width / source.height;
  const { width, height } = previewSize(ratio);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => () => { if (proposal) URL.revokeObjectURL(proposal.url); }, [proposal]);
  const mark = (points: Point[]): Mark => ({ tool, points, size, colour: '#ffffff' });
  const render = (g: CanvasRenderingContext2D, points: Point[]) => {
    g.drawImage(source, 0, 0, width, height);
    const overlay = surface(width, height);
    paint(overlay, points.length ? [...marks, mark(points)] : marks, true);
    overlay.globalCompositeOperation = 'source-in'; overlay.fillStyle = '#c2fc0c'; overlay.fillRect(0, 0, width, height);
    g.save(); g.globalAlpha = .55; g.drawImage(overlay.canvas, 0, 0); g.restore();
  };
  async function propose() {
    if (mode === 'prompt' && !paired && !direct) { askForSource('Set up Z-Image Turbo for this computer or connect ComfyUI with Qwen Image Edit.'); return; }
    const controller = new AbortController();
    job.current = controller;
    error(''); status('Preparing preview…');
    try {
      const blob = await revision(source, marks, mode, values, prompt, controller.signal, status, paired ? strength/100 : undefined);
      if (!controller.signal.aborted) preview({ ...toMedia(blob, 'revision.png'), ...(paired && {strength}) });
    } catch (e) { if (!controller.signal.aborted) error((e as Error).message); }
    finally { status(''); }
  }
  async function accept() {
    if (!proposal) return;
    status('Saving…'); error('');
    try {
      const parents = sourceIds(photo.assetId);
      const original = parents[0] && creations.find(parents[0]);
      const name = original && (original.title || (original.from === 'upload' && original.prompt));
      const result = await addCreation(proposal.blob, { kind: 'image', from: 'image-editing', sourceIds: parents,
        modelName: proposal.strength ? 'Z-Image Turbo · masked' : mode === 'prompt' ? 'Qwen Image Edit · masked' : mode === 'adjust' ? 'Local adjustment' : 'Texture fill',
        ...(proposal.strength && {provider:'device',model:'Z-Image Turbo',note:'Edit strength '+proposal.strength+'%'}),
        prompt: mode === 'prompt' ? prompt : 'Edited ' + (name || photo.name) });
      remember(result.id);
    } catch (e) { error((e as Error).message); }
    finally { status(''); }
  }
  return <div className="page retouch">
    <section className="stack">
      <div className="row between wrap"><h1 className="section-title">Edit image</h1><Button size="small" onClick={reset} disabled={!!busy}>Use another image</Button></div>
      {!proposal && <div className="row wrap">
        {tools.map(([id, title, Icon]) => <Button key={id} tone={tool === id ? 'lime' : 'soft'} aria-pressed={tool === id} size="small" onClick={() => select(id)} disabled={!!busy}><Icon size={14}/>{title}</Button>)}
        <IconButton label="Undo selection" disabled={!past.length || !!busy} onClick={() => set(revise(history, 'undo'))}><Undo2 size={16}/></IconButton>
        <IconButton label="Redo selection" disabled={!future.length || !!busy} onClick={() => set(revise(history, 'redo'))}><Redo2 size={16}/></IconButton>
        <Button size="small" disabled={!marks.length || !!busy} onClick={() => set(revise(history, []))}>Clear</Button>
      </div>}
      <div className="retouch-mat">
        <div className="paint-frame" style={{ width: 'min(100%, ' + 63 * ratio + 'dvh)', aspectRatio: ratio }}>
          {proposal ? <Compare before={<img src={photo.url} alt="Original"/>} after={<img src={proposal.url} alt="Edited preview"/>}/> :
            <Surface key={tool} width={width} height={height} label="Select area" trail={tool !== 'box'} disabled={!!busy}
              render={render} commit={path => { if (hasExtent(tool, path)) { set(revise(history, [...marks, mark(path)])); error(''); } }}/>}
        </div>
      </div>
      <p className="small dim">{proposal ? 'Drag to compare the original on the left with the revision on the right.' : surfaceHelp}</p>
      {!proposal && tool !== 'box' && <Range label="Brush size" value={size} min={5} max={350} onChange={change}/>}
    </section>
    <fieldset className="panel stack" disabled={!!busy}>
      {proposal ? <>
        <h2>{saved ? 'Saved to Library' : 'Review the edit'}</h2>
        <p className="dim">The original stays unchanged. Your revision keeps the original dimensions of {source.width} × {source.height}.</p>
        {!saved ? <Button tone="lime" onClick={() => void accept()}>Save revision to Library</Button> :
          <><LinkButton tone="lime" href={to('ai/video', { start: saved })}>Turn into video</LinkButton>
            <LinkButton href={to('image-editing', { use: saved })}>Edit this revision</LinkButton>
            <LinkButton href={to('layers', { use: saved })}>Open in Layers</LinkButton></>}
        <Button onClick={() => save(proposal.blob, 'revision.png')}>Download PNG</Button>
        <Button onClick={() => { preview(undefined); remember(''); error(''); }}>Back to selection</Button>
      </> : <>
        <h2>Change the selection</h2>
        <Segments value={mode} onChange={id => { choose(id); error(''); }} label="Edit mode" options={modes}/>
        {mode === 'adjust' && <>
          {(['brightness', 'contrast', 'saturation'] as const).map(key => <Range key={key} label={key[0]!.toUpperCase() + key.slice(1)}
            value={values[key]} min={0} max={200} show={values[key] + '%'} onChange={v => adjust({ ...values, [key]: v })}/>)}
          <Button size="small" onClick={() => adjust(initial)}>Reset adjustments</Button>
        </>}
        {mode === 'erase' && <p className="dim">Fill the selection using nearby texture. Leave some background around the object.</p>}
        {mode === 'prompt' && <>
          {installed && direct && <Segments label="Editing model" value={method} onChange={selectMethod}
            options={[['paired','Z-Image Turbo'],['qwen','Qwen Image Edit']]}/>}
          <textarea className="input" rows={5} aria-label="Edit instruction" maxLength={paired?2000:undefined} placeholder={paired ? 'A blue ceramic pitcher with a curved handle' : 'Replace the vase with a blue ceramic pitcher'} value={prompt} onChange={e => instruct(e.target.value)}/>
          {paired ? <>
            <Range label="Edit strength" min={1} max={100} value={strength} show={strength+'%'} onChange={changeStrength}/>
            <p className="dim small">Describe what should appear in the selection. Z-Image Turbo redraws it on this computer at 512 × 512. Higher strength allows larger changes. The browser keeps the original pixels outside your selection.</p>
          </> : direct ? <p className="dim small">Qwen Image Edit receives the full image and a black and white guide on your connected ComfyUI server. The browser applies its result only inside the mask.</p> :
            <p className="dim small">Choose <button type="button" onClick={() => askForSource()}><u>Set up a model</u></button> → Edit a picture for Z-Image Turbo. Qwen Image Edit is available under Advanced. Adjust and Remove work here without a model.</p>}
        </>}
        {mode !== 'prompt' && <p className="dim small">Runs in this browser. Your image stays on this device.</p>}
        <Button tone="lime" disabled={!marks.length || mode === 'prompt' && !prompt.trim()} onClick={() => void propose()}>Preview edit</Button>
      </>}
      {busy && <p role="status">{busy}</p>}{problem && <p role="alert">{problem}</p>}
    </fieldset>
  </div>;
}

export default function ImageEditing({ query }: PageProps) {
  const [media, set] = useState<Media>();
  const [source, show] = useState<ImageBitmap>();
  const [loading, wait] = useState(!!query.get('use'));
  useEffect(() => {
    if (!query.get('use')) return;
    let active = true;
    void fromCreation(query.get('use')).then(photo => {
      if (active && photo?.kind === 'image') set(photo);
      else { if (photo) URL.revokeObjectURL(photo.url); if (active) toast('Choose an image from this browser.', { bad: true }); }
    }).catch(e => toast(e.message, { bad: true })).finally(() => wait(false));
    return () => { active = false; };
  }, [query]);
  useEffect(() => {
    if (!media) return;
    let active = true;
    let bitmap: ImageBitmap | undefined;
    void picture(media.blob).then(b => {
      if (active) { bitmap = b; show(b); window.scrollTo(0, 0); } else b.close();
    }).catch(e => { if (active) { toast(e.message, { bad: true }); set(undefined); } });
    return () => { active = false; bitmap?.close(); URL.revokeObjectURL(media.url); };
  }, [media]);
  if (source && media) return <Retouch source={source} photo={media} reset={() => { show(undefined); set(undefined); }}/>;
  if (loading || media) return <p className="page" role="status">Opening image…</p>;
  return <>
    <section className="retouch-hero">
      <img src="./reel/relight.jpg" alt=""/>
      <div><span>Edit images with AI</span><h1 className="display">AI image editing<br/>&amp; inpainting</h1>
        <p>Brush over a detail, change the light or remove an object. Use an instruction with your own model and compare the result before saving.</p>
        <MediaButton accept="image" label="Edit it now" className="btn btn-lime btn-big" onPick={([item]) => set(item)}>Edit it now <Sparkles size={18}/></MediaButton>
      </div>
    </section>
    <section className="page retouch-guide">
      <h2 className="display">Edit any image with inpainting</h2>
      <div className="grid grid-3">
        <article><img src="./reel/product-shot.jpg" alt=""/><h3>1. Choose an image</h3><p>Upload an image, pick a saved result or try a sample.</p></article>
        <article><img src="./reel/relight.jpg" alt=""/><h3>2. Mark the area</h3><p>Use the brush and box to add to your mask. Subtract to refine edges.</p></article>
        <article><img src="./reel/interior.jpg" alt=""/><h3>3. Compare and save</h3><p>Inspect the revision, save a new PNG or send it to Video.</p></article>
      </div>
    </section>
  </>;
}
