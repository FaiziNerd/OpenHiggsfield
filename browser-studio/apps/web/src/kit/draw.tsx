import { asset, GUIDE, hasExtent, previewSize, revise, type Drawing, type DrawingHistory, type Mark, type Point, type Tool } from '@openhiggsfield/studio-core';
import { Button, Dialog, Field, IconButton, Range, Switch } from '@openhiggsfield/ui';
import { ArrowUpRight, Brush, Circle, CornerRightUp, Eraser, Pencil, Redo2, Square, Trash2, Type, Undo2 } from 'lucide-react';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { picture, type Media } from './media.ts';
import { flatten, paint } from './paint.ts';
import { Surface, surfaceHelp } from './surface.tsx';
import './draw.css';
import { letter } from './shortcut.ts';

const tools = [
  ['brush', 'Brush', 'B', Brush], ['arrow', 'Arrow', 'A', ArrowUpRight], ['curve', 'Motion arrow', 'M', CornerRightUp],
  ['box', 'Box', 'R', Square], ['ellipse', 'Ellipse', 'O', Circle], ['text', 'Text note', 'T', Type], ['eraser', 'Eraser', 'E', Eraser],
] as const;
const colours = ['#ff435f', '#ffb340', '#d1fe17', '#39caff', '#b88cff', '#ffffff', '#111111'];
interface Props {
  source: Blob | string; drawing?: Drawing; close: () => void;
  apply: (drawing: Drawing, flat?: Blob) => void;
}
export function DrawDialog({ source, drawing, close, apply }: Props) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string; ratio: number }>();
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<DrawingHistory>({ past: [], marks: drawing?.marks ?? [], future: [] });
  const { marks, past, future } = history;
  const [tool, setTool] = useState<Tool>('brush'); const [colour, setColour] = useState(colours[0]!);
  const [size, setSize] = useState(10); const [bend, setBend] = useState(-50); const [text, setText] = useState('');
  const [note, setNote] = useState(drawing?.note ?? GUIDE); const [send, setSend] = useState(drawing?.send ?? true);
  const [index, setIndex] = useState(-1); const selected = marks[index];
  useEffect(() => {
    let here = true; let url = '';
    void (async () => {
      const blob = typeof source === 'string' ? await asset(source) : source;
      if (!blob) throw new Error('This picture is missing.');
      const image = await picture(blob); const ratio = image.width / image.height; image.close();
      if (here) { url = URL.createObjectURL(blob); setPhoto({ blob, url, ratio }); }
    })().catch((e) => setError(e.message));
    return () => { here = false; if (url) URL.revokeObjectURL(url); };
  }, [source]);
  const edit = (change: Mark[] | 'undo' | 'redo') => { setHistory((h) => revise(h, change)); setIndex(-1); };
  const choose = (i: number) => {
    setIndex(i); const m = marks[i]; if (!m) return;
    setTool(m.tool); setColour(m.colour); setSize(m.size); setText(m.text ?? ''); setBend((m.bend ?? -0.5) * 100);
  };
  const mark = (points: Point[]): Mark => ({ tool, points, size, colour, ...(tool === 'text' ? { text: text.trim() } : {}), ...(tool === 'curve' ? { bend: bend / 100 } : {}) });
  const replace = (next: Mark) => selected ? marks.map((m, i) => i === index ? next : m) : [...marks, next];
  const preview = selected ? replace(mark(selected.points)) : marks;
  const emptyText = tool === 'text' && !text.trim();
  const commit = (points: Point[]) => {
    if (emptyText) { setError('Write a note first.'); return; }
    if (!hasExtent(tool, points)) { setError('Drag across the picture.'); return; }
    setError(''); edit(replace(mark(points)));
  };
  const key = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || busy) return;
    const k = letter(e).toUpperCase();
    if (e.ctrlKey || e.metaKey) {
      if (k !== 'Z' && k !== 'Y') return;
      edit(k === 'Y' || e.shiftKey ? 'redo' : 'undo');
    } else {
      const match = tools.find((t) => t[2] === k); if (!match || e.altKey) return;
      setIndex(-1); setTool(match[0]); setError('');
      const panel = e.currentTarget;
      requestAnimationFrame(() => panel.querySelector<HTMLElement>(match[0] === 'text' ? 'input[aria-label="Text note"]' : 'canvas')?.focus());
    }
    e.preventDefault();
  };
  const save = async () => {
    if (!photo) return; setBusy(true);
    try {
      const flat = preview.length && typeof source !== 'string' ? await flatten(photo.blob, preview) : undefined;
      apply({ marks: preview, note, send }, flat); close();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  const ratio = photo?.ratio ?? 1;
  return <Dialog open title="Draw on a picture" width={920} onClose={() => { if (!busy) close(); }}>
    <div className="stack drawing" onKeyDown={key}>
      <div className="row wrap">{tools.map(([id, name, shortcut, Icon]) => <button className="chip" type="button" key={id} title={`${name} (${shortcut})`} aria-keyshortcuts={shortcut} aria-pressed={id === tool} onClick={() => { setIndex(-1); setTool(id); setError(''); }}><Icon size={15} />{name}</button>)}</div>
      <div className="row wrap draw-options">
        <div className="row wrap">{colours.map((c) => <button type="button" key={c} aria-label={`Use ${c}`} className="draw-colour" style={{ background: c }} aria-pressed={colour === c} onClick={() => setColour(c)} />)}<input type="color" value={colour} aria-label="Custom colour" onChange={(e) => setColour(e.target.value)} /></div>
        <Range label="Size" min={2} max={100} value={size} onChange={setSize} />
        {tool === 'curve' && <Range label="Bend" min={-120} max={120} value={bend} onChange={setBend} />}
        {tool === 'text' && <input className="input" aria-label="Text note" placeholder="Write a note" maxLength={120} value={text} onChange={(e) => { setText(e.target.value); setError(''); }} />}
      </div>
      {photo ? <div className="draw-stage"><div className="paint-frame" style={{ width: `min(100%, ${ratio * 39}dvh)`, aspectRatio: ratio }}>
        <img src={photo.url} alt="Original" /><Surface key={tool + index} {...previewSize(ratio)} label={tool} trail={tool === 'brush' || tool === 'eraser'} disabled={busy} render={(g, path) => paint(g, path.length ? replace(mark(path)) : preview)} commit={commit} />
      </div></div> : !error && <p>Opening picture…</p>}
      {error && <p className="bad-text" role="alert">{error}</p>}
      <div className="row wrap">
        <IconButton label="Undo" disabled={!past.length} onClick={() => edit('undo')}><Undo2 size={16} /></IconButton>
        <IconButton label="Redo" disabled={!future.length} onClick={() => edit('redo')}><Redo2 size={16} /></IconButton>
        <Button size="small" disabled={!marks.length} onClick={() => edit([])}>Clear</Button>
        {marks.length > 0 && <select className="input" aria-label="Edit a mark" value={index} onChange={(e) => choose(Number(e.target.value))}><option value={-1}>Edit a mark</option>{marks.map((m, i) => <option key={i} value={i}>{i + 1} · {tools.find(([t]) => t === m.tool)?.[1]}</option>)}</select>}
        {selected && <><Button size="small" disabled={emptyText} onClick={() => edit(preview)}>Update mark</Button><IconButton label="Delete mark" onClick={() => edit(marks.filter((_, i) => index !== i))}><Trash2 size={15} /></IconButton></>}
      </div>
      <p className="small dim">{selected ? 'Change the settings or draw again to replace this mark. ' : ''}{surfaceHelp} Ctrl or ⌘ Z undoes. Add Shift to redo.</p>
      <Field label="Add to prompt with marks"><textarea rows={2} className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="row between wrap"><div className="row"><Switch label="Send marks" on={send} onChange={setSend} />{send ? 'Send marks' : 'Send clean picture'}</div><Button tone="lime" onClick={() => void save()} busy={busy} disabled={!photo || Boolean(selected && emptyText)}>Apply</Button></div>
    </div>
  </Dialog>;
}

export function DrawButton({ source, drawing, apply }: Omit<Props, 'close'>) {
  const [show, setShow] = useState(false);
  return <><button type="button" className="chip" title={drawing?.send ? drawing.note : 'Draw on a picture'} onClick={() => setShow(true)}><Pencil size={14} />{drawing ? drawing.send ? 'Edit marks' : 'Draw · clean' : 'Draw'}</button>
    {show && <DrawDialog source={source} drawing={drawing} apply={apply} close={() => setShow(false)} />}</>;
}
export function usePreview(media?: Media) {
  const flat = media?.drawing?.send ? media.flat : undefined;
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!flat) { setUrl(''); return; }
    const next = URL.createObjectURL(flat); setUrl(next); return () => URL.revokeObjectURL(next);
  }, [flat]);
  return media && flat && url ? { ...media, url } : media;
}
export function DrawMedia({ media, change }: { media: Media; change: (m: Media) => void }) {
  return <DrawButton source={media.blob} drawing={media.drawing} apply={(drawing, flat) => change({ ...media, drawing: flat ? drawing : undefined, flat })} />;
}
