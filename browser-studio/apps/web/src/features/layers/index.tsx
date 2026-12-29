import { addCreation, hasExtent, sourceIds, type Mark, type Point } from '@openhiggsfield/studio-core';
import { Button, Field, IconButton, Range, Segments, toast } from '@openhiggsfield/ui';
import { ArrowDown, ArrowUp, Brush, Download, Eraser, Eye, EyeOff, Move, Scaling, Scissors, Square, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { Fan } from '../../kit/fan.tsx';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { fromCreation, save, type Media } from '../../kit/media.ts';
import { paint, png, surface } from '../../kit/paint.ts';
import { Surface, surfaceHelp } from '../../kit/surface.tsx';
import { exportLayers, type Format } from './export.ts';
import { composite, extract, frame, layer, masked, readImage, reorder, transform, typeset, type Layer, type Scene, type Tool } from './stack.ts';
import { readProject } from './project.ts';
import { SubjectLanding } from './subject.tsx';
import './layers.css';

const tools = [['box', 'Box', Square], ['brush', 'Paint', Brush], ['move', 'Move', Move], ['scale', 'Scale', Scaling]] as const;
const colours = ['none', '#ffffff', '#111111', '#d1fe17', '#ff4a90', '#2a6bff', '#f0cfc4'];
function Editor({ photo, original, reset, restored, quick }: { quick?:boolean; photo: Pick<Media, 'name' | 'assetId'>; original: Layer; reset: () => void; restored?: Scene }) {
  const [scene, setScene] = useState<Scene>(restored ?? { layers: [original], id: original.id, back: 'none' });
  const [past, setPast] = useState<Scene[]>([]); const [marks, setMarks] = useState<Mark[]>([]);
  const [tool, setTool] = useState<Tool>(restored ? 'move' : 'box'); const [size, setSize] = useState(60);
  const [brush, setBrush] = useState<'eraser' | 'brush'>('eraser');
  const [matte, setMatte] = useState(false);
  const [what, setWhat] = useState<'any' | 'person' | 'exact' | 'quick'>(quick ? 'quick' : 'exact'); const [busy, setBusy] = useState<{ at: number; words: string }>();
  const { layers, id, back } = scene; const { width, height } = original.image;
  const base = layers.find((l) => l.id === original.id)!; const current = layers.find((l) => l.id === id)!;
  const selecting = tool === 'box' || tool === 'brush';
  const masking = tool === 'mask';
  const view = masking ? current.image : original.image;
  const update = (patch: Partial<Scene>) => { setPast([...past.slice(-19), scene]); setScene({ ...scene, ...patch }); };
  const replace = (l: Layer) => layers.map((x) => x.id === l.id ? l : x);
  const change = (patch: Partial<Layer>) => update({ layers: replace({ ...current, ...patch }) });
  const pick = (next: string) => { setScene({ ...scene, id: next }); setTool('move'); };
  const mark = (points: Point[]): Mark => ({ tool: tool === 'box' ? 'box' : 'brush', points, colour: '#d1fe17', size });
  const stroke = (points: Point[]) => [...current.mask ?? [], { tool: brush, points, colour: '#ffffff', size }];
  const addText = () => {
    const lettering = typeset({ words: 'Title', colour: '#ffffff' }, width, height);
    const caption = { ...layer(lettering.image, 'Text', width / 2, height / 2), ...lettering };
    update({ layers: [caption, ...layers], id: caption.id }); setTool('move');
  };
  const commit = (points: Point[]) => {
    if (busy) return;
    if (masking) { if (points.length) change({ mask: stroke(points) }); }
    else if (selecting) {
      if (tool === 'box' && !hasExtent(tool, points)) { toast('Drag a box around the object.'); return; }
      setMarks([...marks, mark(points)]);
    } else if (current.visible && points.length > 1) change(transform(current, tool, points, width, height));
  };
  const render = (g: CanvasRenderingContext2D, path: Point[]) => {
    if (masking) {
      g.drawImage(masked(path.length ? { ...current, mask: stroke(path) } : current, matte), 0, 0);
    } else if (selecting) {
      g.drawImage(base.image, 0, 0); g.globalAlpha = 0.5;
      paint(g, path.length ? [...marks, mark(path)] : marks, true); g.globalAlpha = 1;
    } else {
      if (back !== 'none') { g.fillStyle = back; g.fillRect(0, 0, width, height); }
      const l = transform(current, tool, path, width, height); composite(g, replace(l));
      if (l.visible && layers.length > 1) {
        const f = frame(l); g.save(); g.strokeStyle = '#d1fe17'; g.lineWidth = Math.max(1, width / 600);
        g.setLineDash([g.lineWidth * 4, g.lineWidth * 3]); g.strokeRect(f.x, f.y, f.width, f.height); g.restore();
      }
    }
  };
  const tell = (at: number, words: string) => setBusy({ at, words });
  const work = async (job: () => Promise<void>) => {
    tell(0, 'Starting');
    try { await job(); } catch (e) { toast((e as Error).message, { bad: true }); } finally { setBusy(undefined); }
  };
  const separate = (mode: 'lift' | 'erase' | 'subject') => void work(async () => {
    const { object, background, fallback } = await extract(base, marks, mode, what, tell);
    if (fallback) toast('The high-resolution fill failed. Used a lighter texture fill.');
    const next = replace(background);
    if (object) { object.name = `Object ${layers.length}`; next.unshift(object); }
    update({ layers: next, id: object?.id ?? base.id }); setTool('move'); setMarks([]);
    const name = object ? 'Cut out' : 'Erase';
    await addCreation(await png(masked(object ?? background)), { kind: 'image', prompt: `${name} from ${photo.name}`, from: 'layers', modelName: object && what==='quick' ? 'U²-NetP' : name, sourceIds: sourceIds(photo.assetId) });
  });
  const download = (format: Format) => void work(async () => {
    const all = [...layers];
    if (back !== 'none') {
      const g = surface(width, height); g.fillStyle = back; g.fillRect(0, 0, width, height);
      all.push(layer(g.canvas, 'Colour', width / 2, height / 2));
    }
    const output = await exportLayers(all, width, height, format, { scene, base: original.id });
    save(output, `layers.${format}`);
    if (format === 'png') await addCreation(output, { kind: 'image', prompt: `Layers from ${photo.name}`, from: 'layers', modelName: 'Visible layers', sourceIds: sourceIds(photo.assetId) });
  });
  const hint = masking ? 'Paint on this layer alone. Black hides pixels in the mask. White shows them.' : selecting ? 'Select one object on the base picture. Other layers are out of view.' : !current.visible ? 'Show this layer to move or scale it.' : tool === 'move' ? 'Drag to move the selected layer.' : 'Drag right or up to enlarge the selected layer.';
  return <div className="page layers">
    <section className="layers-stage stack">
      <div className="row wrap">{tools.map(([t, label, Icon]) => <Button key={t} size="small" aria-pressed={tool === t} tone={tool === t ? 'lime' : 'soft'} disabled={!!busy} onClick={() => setTool(t)}><Icon size={15} />{label}</Button>)}</div>
      <p className="small dim">{hint}</p>
      <div className="layers-mat"><div className="paint-frame checker" style={{ width: `min(100%, ${64 * view.width / view.height}dvh)`, aspectRatio: view.width / view.height, cursor: selecting || masking ? 'crosshair' : tool === 'move' ? 'move' : 'nesw-resize' }}>
        <Surface key={tool + id} width={view.width} height={view.height} label={tool} trail={tool === 'brush' || masking} disabled={!!busy || !selecting && !masking && !current.visible} render={render} commit={commit} />
      </div>{busy && <div className="layers-progress" role="status"><p>{busy.words}</p><div className="progress"><i style={{ width: `${busy.at * 100}%` }} /></div></div>}</div>
      <p className="small faint">{surfaceHelp}</p>
      {(tool === 'brush' || masking) && <Range label="Brush size" min={4} max={300} value={size} onChange={setSize} />}
      {masking && <>
        <Segments label="Mask brush" value={brush} onChange={setBrush} options={[[ 'eraser', 'Hide pixels' ], [ 'brush', 'Restore pixels' ]]} />
        <div className="row wrap">
          <Button size="small" aria-pressed={matte} onClick={() => setMatte(!matte)}>{matte ? 'View picture' : 'View mask'}</Button>
          <Button size="small" disabled={!current.mask?.length} onClick={() => change({ mask: [] })}>Clear mask</Button>
          <Button size="small" tone="lime" onClick={() => pick(id)}>Done masking</Button>
        </div>
      </>}
      {selecting && <div className="row wrap"><Button disabled={!!busy || !marks.length} onClick={() => setMarks(marks.slice(0, -1))}><Undo2 size={15} />Undo mark</Button><Button disabled={!!busy || !marks.length} onClick={() => setMarks([])}>Clear</Button></div>}
    </section>
    <fieldset className="panel stack" disabled={!!busy}>
      <div className="row between"><h1 className="display">Layers</h1><Button size="small" disabled={!past.length} onClick={() => { setScene(past.at(-1)!); setPast(past.slice(0, -1)); setTool('move'); setMarks([]); }}><Undo2 size={15} />Undo</Button></div>
      {selecting ? <>
        <Segments label="Subject" value={what} options={[['quick', 'Quick'], ['any', 'Anything'], ['person', 'Person'], ['exact', 'Exact area']]} onChange={setWhat} />
        <p className="small dim">{what === 'quick' ? 'U²-NetP finds the main subject. First use needs up to 5 MB. Runs on the CPU.' : what === 'exact' ? 'Keep the exact shape you draw. Fill with nearby texture. No downloads.' : <>Find edges inside your selection. First use downloads about {what === 'any' ? '100–192' : '7'} MB for cut-out, plus the runtime. Erasing uses nearby texture without a download.</>} Your picture stays here.</p>
        <Button tone="lime" disabled={!marks.length} onClick={() => separate('lift')}><Scissors size={15} />Lift object and fill hole</Button>
        <Button disabled={!marks.length} onClick={() => separate('erase')}><Eraser size={15} />Erase selection</Button>
        {what !== 'exact' && !marks.length && <><Button tone="line" onClick={() => separate('subject')}>Cut out the whole subject</Button>
        <small className="faint">Whole subject hides the base and leaves it intact.</small></>}
      </> : <Button tone="lime" onClick={() => setTool('box')}><Scissors size={15} />{marks.length ? 'Resume selection' : 'Select another object'}</Button>}
      <div className="layer-list">{layers.map((l, i) => <div className="row" key={l.id} data-selected={!selecting && l.id === id}>
        <IconButton label={`${l.visible ? 'Hide' : 'Show'} ${l.name}`} onClick={() => { setTool('move'); update({ layers: replace({ ...l, visible: !l.visible }) }); }}>{l.visible ? <Eye size={16} /> : <EyeOff size={16} />}</IconButton>
        <button type="button" className="grow cut" aria-pressed={!selecting && l.id === id} onClick={() => pick(l.id)}>{l.name || 'Unnamed'}</button>
        <IconButton label={`Raise ${l.name}`} disabled={i === 0} onClick={() => update({ layers: reorder(layers, i, -1) })}><ArrowUp size={15} /></IconButton>
        <IconButton label={`Lower ${l.name}`} disabled={i === layers.length - 1} onClick={() => update({ layers: reorder(layers, i, 1) })}><ArrowDown size={15} /></IconButton>
      </div>)}</div>
      {!selecting && <>
        <div className="row wrap">
          <Button size="small" onClick={addText}>Add text</Button>
          <Button size="small" aria-pressed={masking} onClick={() => setTool(masking ? 'move' : 'mask')}>Edit mask</Button>
          {current.id !== base.id && <Button size="small" onClick={() => { update({ layers: layers.filter(l => l !== current), id: base.id }); setTool('move'); }}>Remove layer</Button>}
        </div>
        {current.type && <>
          <Field label="Text"><input className="input" value={current.type.words} maxLength={80} onChange={e => change(typeset({ ...current.type!, words: e.target.value }, width, height))} /></Field>
          <Field label="Text colour"><input type="color" value={current.type.colour} onChange={e => change(typeset({ ...current.type!, colour: e.target.value }, width, height))} /></Field>
        </>}
        <Field label="Layer name"><input className="input" value={current.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} /></Field>
        <Range label="Opacity" min={0} max={100} value={Math.round(current.opacity * 100)} show={`${Math.round(current.opacity * 100)}%`} onChange={(n) => change({ opacity: n / 100 })} />
        <Range label="Scale" min={5} max={400} value={Math.round(current.scale * 100)} show={`${Math.round(current.scale * 100)}%`} onChange={(n) => change({ scale: n / 100 })} />
        <Button size="small" onClick={() => change({ x: width / 2, y: height / 2, scale: 1 })}>Centre at original size</Button>
        <span className="label">Background colour</span><div className="swatches">{colours.map((c) => <button key={c} type="button" aria-label={c === 'none' ? 'No colour' : c} aria-pressed={back === c} className={c === 'none' ? 'checker' : ''} style={c === 'none' ? undefined : { background: c }} onClick={() => update({ back: c })} />)}</div>
      </>}
      {selecting ? <Button onClick={() => pick(id)}>View stack and export</Button> : <>
        <Button onClick={() => download('png')}><Download size={15} />Visible layers as one PNG</Button>
        <Button onClick={() => download('zip')}>Separate PNGs (.zip)</Button>
        <Button onClick={() => download('ora')}>Layered file (.ora)</Button>
        <small className="dim">Separate PNGs and OpenRaster include hidden layers. Save an OpenRaster file to reopen your text and masks here. It includes original pixels behind masks.</small>
      </>}
      <Button tone="plain" onClick={reset}>Use another picture</Button>
    </fieldset>
  </div>;
}
export default function Layers({ query,path }: PageProps) {
  const [photo, setPhoto] = useState<Media>(); const [original, setOriginal] = useState<Layer>();
  const [project, setProject] = useState<{ name: string; scene: Scene; original: Layer }>();
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const open = async (file: File) => {
    setReading(true); setProblem('');
    try { setProject({ name: file.name, ...await readProject(file) }); }
    catch (error) { setProblem((error as Error).message); }
    finally { setReading(false); }
  };
  useEffect(() => { void fromCreation(query.get('use')).then((m) => m && setPhoto(m)); }, []);
  useEffect(() => {
    if (!photo) return; let active = true;
    void readImage(photo.blob).then((image) => { if (active) setOriginal(layer(image, 'Base', image.width / 2, image.height / 2)); })
      .catch((e) => { if (active) { toast(e.message, { bad: true }); setPhoto(undefined); } });
    return () => { active = false; };
  }, [photo]);
  if (project) return <Editor photo={project} original={project.original} restored={project.scene} reset={() => setProject(undefined)} />;
  if (original && photo) return <Editor quick={path?.[0]==='subject'} photo={photo} original={original} reset={() => { setPhoto(undefined); setOriginal(undefined); }} />;
  if(path?.[0]==='subject')return <SubjectLanding pick={setPhoto} opening={!!photo}/>;
  return <div className="page center"><Fan names={['Singer portrait', 'Car at noon', 'Glass bottle product', 'Paper temple', 'Red jacket character']} /><h1 className="display page-title">Take it <span className="title-lime">apart</span></h1><p>Draw a box or paint over one object at a time. Lift it into a layer or erase it.</p>
    <div className="layers-ask stack">{photo || reading ? 'Opening picture…' : <>
      <MediaSlot accept="image" label="Add a picture" hint="Drop it here" value={undefined} onChange={setPhoto} />
      <Button onClick={() => picker.current?.click()}>Reopen studio file (.ora)</Button>
      {problem && <p role="alert" className="small">{problem}</p>}
      <input ref={picker} hidden type="file" accept=".ora" aria-label="Studio layers" onChange={e => { const file = e.target.files?.[0]; if (file) void open(file); e.target.value = ''; }} />
    </>}</div>
  </div>;
}
