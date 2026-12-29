import type { Flow, FlowNode } from '@openhiggsfield/contracts';
import { asset, assetLink, BOXES, boxOf, canConnect, connect, flows, keep, live, newId, runFlow, type BoxKind, type Value } from '@openhiggsfield/studio-core';
import { MOVES } from '@openhiggsfield/catalog';
import { Button, Dialog, Field, IconButton, MenuItem, Pop, Spinner, toast } from '@openhiggsfield/ui';
import { ArrowLeft, CircleCheck, ListTree, Maximize2, Minus, Play, Plus, Unplug, Trash2, TriangleAlert, Users } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { to } from '../../kit/router.ts';
import type { CanvasGraph } from './graph.ts';
import { settle } from '../../kit/draft.ts';
import { useAsset, useLive } from '../../kit/live.ts';
import { cameraClip } from '../../kit/local.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { chat, isOn, modelLists, modelsOf, run } from '../../kit/studio.ts';

type State = { state: 'running' | 'done' | 'failed' | 'skipped'; note?: string };
const KEY = (m: { provider: string; id: string }) => `${m.provider}/${m.id}`;
function Shown({ id, kind }: { id: string | undefined; kind: string }) { const url = useAsset(id); if (!url) return null; return kind === 'video' ? <video src={url} controls loop muted playsInline /> : <img src={url} alt="Result" />; }
/** Does the work of one box. */
async function work(node: FlowNode, inputs: Record<string, Value>, tell: (words: string) => void): Promise<Value | undefined> {
  const step = (part: number, words: string) => tell(part > 0 && part < 1 ? `${words} ${Math.round(part * 100)}%` : words);
  const text = inputs.text?.port === 'text' ? inputs.text.text : ''; const picture = inputs.image && inputs.image.port !== 'text' ? await asset(inputs.image.assetId) : undefined; const need = () => { if (!picture) throw new Error('This box needs a picture. Join one to it.'); return picture; }; const image = async (blob: Blob): Promise<Value> => ({ port: 'image', assetId: await keep(blob, node.type) });
  if (node.type === 'prompt') { if (!node.data.text?.trim()) throw new Error('Write something in this box.'); return { port: 'text', text: node.data.text }; } if (node.type === 'upload') { if (!node.data.assetId) throw new Error('Add a picture to this box.'); return { port: 'image', assetId: node.data.assetId }; } if (node.type === 'note') return undefined;
  if (node.type === 'write') { if (!text) throw new Error('This box needs text. Join a prompt to it.'); const a = await chat([{ role: 'system', content: `Rewrite the text as one vivid prompt for an image or video model, at most 80 words. ${node.data.text ?? ''} Answer with the prompt only.` }, { role: 'user', content: text }]); return { port: 'text', text: a.content.trim() }; }
  if (node.type === 'cutout') return image(await (await import('@openhiggsfield/on-device')).cutOut(need(), { fine: node.data.what !== 'person', onProgress: step })); if (node.type === 'enlarge') return image(await (await import('@openhiggsfield/on-device')).enlarge(need(), 2, step));
  if (node.type === 'camera') return { port: 'video', assetId: await keep(await cameraClip(need(), { move: node.data.move ?? 'dolly-in', seconds: 4 }, step), 'camera') };
  const kind = node.type as 'image' | 'video'; const all = modelsOf(kind).filter((m) => !m.slots.video?.required && !m.slots.audio?.required && (picture ? m.slots.references || m.slots.start : !m.slots.references?.required && !m.slots.start?.required)); const model = all.find((m) => KEY(m) === node.data.model) ?? all[0]; if (!model) throw new Error(`No ${kind} model fits. Connect a source.`);
  tell(model.name); const media = picture ? { blob: picture } : undefined; const job = run({ model, prompt: [text, node.data.text].filter(Boolean).join('\n'), ...(model.aspect ? { aspect: settle(node.data.aspect ?? '16:9', model.aspect) } : {}), ...(model.duration ? { duration: settle('5', model.duration) } : {}), ...(model.resolution ? { resolution: settle('', model.resolution) } : {}), ...(media ? (kind === 'video' ? { start: media } : { references: [media] }) : {}) }, 'canvas');
  if (!job) throw new Error('Not started. Check the message on screen.'); const made = await job; if (made.status !== 'done' || !made.assetId) throw new Error(made.error ?? 'The model did not finish.'); return { port: kind, assetId: made.assetId };
}
function Box({ node, kind, state, onChange, onRemove, onRun, onGrab, onStartLine, onEndLine }: { node: FlowNode; kind: BoxKind; state: State | undefined; onChange: (d: Record<string, string>) => void; onRemove: () => void; onRun: () => void; onGrab: (e: PointerEvent) => void; onStartLine: (e: PointerEvent) => void; onEndLine: (input: string) => void }) {
  useLive(modelLists); const set = (patch: Record<string, string>) => onChange({ ...node.data, ...patch }); const url = useAsset(node.type === 'upload' ? node.data.assetId : undefined); const models = node.type === 'image' || node.type === 'video' ? modelsOf(node.type).filter((m) => !m.slots.video?.required && !m.slots.audio?.required) : [];
  return <article className={`box box-${state?.state ?? 'idle'}`} style={{ left: node.x, top: node.y }} data-box={node.id}><header onPointerDown={onGrab}><strong>{kind.name}</strong>{state?.state === 'running' ? <Spinner size={14} /> : state?.state === 'done' ? <CircleCheck size={14} color="var(--good)" /> : state?.state === 'failed' ? <TriangleAlert size={14} color="var(--bad)" /> : null}<span className="grow" />{kind.output && node.type !== 'prompt' && node.type !== 'upload' && <IconButton label="Run up to here" onClick={onRun}><Play size={13} /></IconButton>}<IconButton label={`Delete ${kind.name}`} onClick={onRemove}><Trash2 size={13} /></IconButton></header>
    <div className="box-body">{(node.type === 'prompt' || node.type === 'note') && <textarea className="input" rows={node.type === 'note' ? 3 : 5} aria-label={kind.name} value={node.data.text ?? ''} placeholder={node.type === 'note' ? 'Remember to…' : 'Describe it'} onChange={(e) => set({ text: e.target.value })} />}{node.type === 'cutout' && <select className="input" aria-label="What is in the picture?" value={node.data.what ?? 'any'} onChange={(e) => set({ what: e.target.value })}><option value="any">Anything (100 MB, once)</option><option value="person">One person (7 MB, once)</option></select>}{node.type === 'upload' && <MediaSlot accept="image" label="Add a picture" value={url ? { url, name: 'Picture', kind: 'image', blob: new Blob() } : undefined} onChange={(m) => { if (!m) set({ assetId: '' }); else void (m.assetId ? Promise.resolve(m.assetId) : keep(m.blob, m.name)).then((assetId) => set({ assetId })); }} />}{models.length > 0 && <><select className="input" aria-label="Model" value={node.data.model ?? KEY(models[0]!)} onChange={(e) => set({ model: e.target.value })}>{models.map((m) => <option key={KEY(m)} value={KEY(m)}>{m.name}{isOn(m.provider) ? '' : ' (not connected)'}</option>)}</select><select className="input" aria-label="Shape" value={node.data.aspect ?? '16:9'} onChange={(e) => set({ aspect: e.target.value })}>{['16:9', '9:16', '1:1', '4:3', '3:4'].map((a) => <option key={a}>{a}</option>)}</select></>}{(node.type === 'image' || node.type === 'video' || node.type === 'write') && <input className="input" aria-label="Extra words" value={node.data.text ?? ''} placeholder={node.type === 'write' ? 'How? Shorter, darker…' : 'Extra words (optional)'} onChange={(e) => set({ text: e.target.value })} />}{node.type === 'camera' && <select className="input" aria-label="Camera move" value={node.data.move ?? 'dolly-in'} onChange={(e) => set({ move: e.target.value })}>{MOVES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}{node.data.result && kind.output && kind.output !== 'text' && node.type !== 'upload' && <Shown id={node.data.result} kind={kind.output} />}{node.type === 'write' && node.data.answer && <p className="small dim">{node.data.answer}</p>}{state?.note && state.state !== 'done' && <p className={`small ${state.state === 'failed' ? 'bad-text' : 'faint'}`}>{state.note}</p>}</div>
    {kind.inputs.map((i, n) => <button key={i.id} type="button" className={`port port-in port-${i.port}`} style={{ top: 58 + n * 30 }} data-port={i.id} title={i.name} aria-label={`${kind.name}, input ${i.name}`} onPointerUp={() => onEndLine(i.id)}><span>{i.name}</span></button>)}{kind.output && <button type="button" className={`port port-out port-${kind.output}`} style={{ top: 58 }} title="Drag to another box" aria-label={`${kind.name}, output`} onPointerDown={onStartLine} />}</article>;
}
function Connections({ flow, edit }: { flow: Flow; edit: (change: (f: Flow) => Flow) => void }) {
  const [open, toggle] = useState(false);
  const inputs = flow.nodes.flatMap((node, index) => boxOf(node.type)!.inputs.map(input => ({ node, index, input })));
  return <>
    <IconButton label="Edit connections" disabled={!inputs.length} onClick={() => toggle(true)}><Unplug size={16} /></IconButton>
    <Dialog title="Edit connections" open={open} onClose={() => toggle(false)}>
      <div className="stack">
        <p className="dim">Pick a source for each input. Only compatible boxes appear in the list.</p>
        {open && inputs.map(({ node, input, index }) => {
          const wire = flow.edges.find(e => e.to === node.id && e.input === input.id);
          const label = (index + 1) + '. ' + boxOf(node.type)!.name + ' · ' + input.name;
          return <Field label={label} key={node.id + input.id}>
            <select className="input" aria-label={label} value={wire?.from ?? ''} onChange={e => {
              const from = e.target.value;
              edit(f => from ? connect(f, { id: newId('line'), from, to: node.id, input: input.id }) :
                { ...f, edges: f.edges.filter(edge => edge.id !== wire?.id) });
            }}>
              <option value="">Disconnected</option>
              {flow.nodes.map((other, i) => !canConnect(flow, other.id, node.id, input.id) &&
                <option key={other.id} value={other.id}>{i + 1}. {boxOf(other.type)?.name}</option>)}
            </select>
          </Field>;
        })}
        <Button tone="white" onClick={() => toggle(false)}>Done</Button>
      </div>
    </Dialog>
  </>;
}
export type Point = { x: number; y: number };
export type Collaborator = { id: number; name: string; color: string; point?: Point };
type Sharing = { graph: CanvasGraph; peers: Collaborator[]; point: (p: Point | null) => void; leave: () => void };
export function Desk({ first, sharing }: { first: Flow; sharing?: Sharing }) {
  const [mine] = useState(() => live(first));
  const graph = sharing?.graph;
  const flow = useLive(graph?.current ?? mine);
  const [view, setView] = useState({ x: 60, y: 40, k: 1 }); const [states, setStates] = useState<Record<string, State>>({}); const [line, setLine] = useState<{ from: string; x: number; y: number }>(); const [busy, setBusy] = useState(false); const desk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (graph || flow === first) return;
    const timer = setTimeout(() => void flows.save(flow).catch(() => {}), 250);
    return () => clearTimeout(timer);
  }, [flow, graph]);
  useEffect(() => () => {
    if (!graph) void flows.save(mine.get()).catch(() => {});
  }, [graph, mine]);
  const edit = (f: (x: Flow) => Flow) => {
    if (graph) graph.change(f);
    else mine.set(x => ({ ...f(x), updatedAt: Date.now() }));
  };
  const spot = (x: number, y: number) => { const b = desk.current!.getBoundingClientRect(); return { x: (x - b.left - view.x) / view.k, y: (y - b.top - view.y) / view.k }; }; const follow = (e: PointerEvent, move: (dx: number, dy: number, ev: globalThis.PointerEvent) => void, end?: (ev: globalThis.PointerEvent) => void) => { const x = e.clientX; const y = e.clientY; const m = (v: globalThis.PointerEvent) => move(v.clientX - x, v.clientY - y, v); const u = (v: globalThis.PointerEvent) => { window.removeEventListener('pointermove', m); window.removeEventListener('pointerup', u); end?.(v); }; window.addEventListener('pointermove', m); window.addEventListener('pointerup', u); };
  const focusBox = (node: FlowNode) => {
    const b = desk.current!;
    const k = Math.min(1.1, (b.clientWidth - 48) / 260);
    setView({ x: b.clientWidth / 2 - (node.x + 130) * k, y: Math.max(20, b.clientHeight / 2 - 130) - node.y * k, k });
  };
  const zoom = (factor: number) => {
    const x = desk.current!.clientWidth / 2, y = desk.current!.clientHeight / 2;
    const k = Math.max(0.1, Math.min(2, view.k * factor));
    setView({ x: x - (x - view.x) * k / view.k, y: y - (y - view.y) * k / view.k, k });
  };
  const add = (type: string) => {
    const rect = desk.current!.getBoundingClientRect();
    const small = rect.width < 620;
    const at = spot(rect.left + rect.width / 2 - 130, rect.top + 120);
    const shift = (flow.nodes.length % 6) * 26;
    const x = small ? Math.max(-340, ...flow.nodes.map(n => n.x)) + 340 : Math.round(at.x + shift);
    const node = { id: newId('box'), type, x, y: small ? 80 : Math.round(at.y + shift), data: {} };
    edit(f => ({ ...f, nodes: [...f.nodes, node] }));
    if (small) focusBox(node);
  };
  const finish = (to: string, input: string) => { if (!line) return; const why = canConnect(flow, line.from, to, input); if (why) toast(why, { bad: true }); else edit((f) => connect(f, { id: newId('line'), from: line.from, to, input })); setLine(undefined); };
  const wheel = (e: WheelEvent) => { const b = desk.current!.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) { const k = Math.min(2, Math.max(0.25, view.k * Math.exp(-e.deltaY * 0.01))); const x = e.clientX - b.left; const y = e.clientY - b.top; setView({ k, x: x - ((x - view.x) * k) / view.k, y: y - ((y - view.y) * k) / view.k }); } else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY })); }; const fit = () => { if (!flow.nodes.length) return; const b = desk.current!; const x0 = Math.min(...flow.nodes.map((n) => n.x)); const y0 = Math.min(...flow.nodes.map((n) => n.y)); const w = Math.max(...flow.nodes.map((n) => n.x)) + 270 - x0; const h = Math.max(...flow.nodes.map((n) => n.y)) + 340 - y0; const k = Math.min(1.1, (b.clientWidth - 80) / w, (b.clientHeight - 100) / h); setView({ k, x: (b.clientWidth - w * k) / 2 - x0 * k, y: (b.clientHeight - h * k) / 2 - y0 * k }); }; useEffect(() => {
    if (desk.current!.clientWidth < 620 && flow.nodes[0]) focusBox(flow.nodes[0]);
    else fit();
  }, []); useEffect(() => { const el = desk.current; if (!el) return; const stop = (e: Event) => e.preventDefault(); el.addEventListener('wheel', stop, { passive: false }); return () => el.removeEventListener('wheel', stop); }, []);
  const start = async (only?: string) => { if (!flow.nodes.length || busy) return;
    if (sharing && !confirm('Run this shared graph on your device? Check the boxes and connections first. Model calls may send your files to a connected provider and incur charges.')) return;
    setBusy(true); setStates({}); try { await runFlow(flow, (node, inputs) => work(node, inputs, (note) => setStates((s) => ({ ...s, [node.id]: { state: 'running', note } }))), (id, state, detail) => { setStates((s) => ({ ...s, [id]: { state, ...(typeof detail === 'string' ? { note: detail } : {}) } })); if (state === 'done' && detail && typeof detail !== 'string') { const patch: Record<string, string> = detail.port === 'text' ? { answer: detail.text } : { result: detail.assetId }; if (detail.port !== 'text') void assetLink(detail.assetId); edit((f) => ({ ...f, nodes: f.nodes.map((n) => (n.id === id && n.type !== 'prompt' && n.type !== 'upload' ? { ...n, data: { ...n.data, ...patch } } : n)) })); } }, only); } catch (e) { toast((e as Error).message, { bad: true }); } finally { setBusy(false); } };
  const at = (id: string, input?: string) => { const n = flow.nodes.find((x) => x.id === id); if (!n) return undefined; const i = input ? (boxOf(n.type)?.inputs.findIndex((x) => x.id === input) ?? 0) : 0; return input ? { x: n.x, y: n.y + 66 + i * 30 } : { x: n.x + 260, y: n.y + 66 }; }; const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => { const d = Math.max(50, Math.abs(b.x - a.x) / 2); return `M${a.x} ${a.y} C${a.x + d} ${a.y} ${b.x - d} ${b.y} ${b.x} ${b.y}`; };
  return <div className="desk-page"><header className="desk-top">{sharing ? <IconButton label="Leave room" onClick={sharing.leave}><ArrowLeft size={17} /></IconButton> : <a className="icon-btn" href="#/canvas" aria-label="All canvases"><ArrowLeft size={17} /></a>}<input className="desk-name" aria-label="Name" value={flow.name} onChange={(e) => edit((f) => ({ ...f, name: e.target.value }))} /><span className="grow" />{!sharing && <a className="icon-btn" href={to('canvas/room', { source: flow.id })} aria-label="Work together" title="Work together"><Users size={17} /></a>}<Pop label="Add a box"  className="btn btn-soft" width={280} face={<><Plus size={15} />Add</>}>{(close) => BOXES.map((b) => <MenuItem key={b.type} end={b.about} onClick={() => { add(b.type); close(); }}>{b.name}</MenuItem>)}</Pop><Button tone="lime" busy={busy} disabled={!flow.nodes.length} onClick={() => void start()}><Play size={14} />Run all</Button></header>
    <div ref={desk} className="desk" onPointerMove={sharing && (e => sharing.point(spot(e.clientX, e.clientY)))} onPointerLeave={sharing && (() => sharing.point(null))} onWheel={wheel} onPointerDown={(e) => { if ((e.target as HTMLElement).closest('.box')) return; const from = view; follow(e, (dx, dy) => setView({ ...from, x: from.x + dx, y: from.y + dy })); }} style={{ backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}><div className="desk-in" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}><svg className="lines">{flow.edges.map((e) => { const a = at(e.from); const b = at(e.to, e.input); return a && b ? <g key={e.id} onPointerDown={(ev) => { ev.stopPropagation(); edit((f) => ({ ...f, edges: f.edges.filter((x) => x.id !== e.id) })); }}><title>Click to remove this line</title><path className="hit" d={curve(a, b)} /><path className={`wire wire-${boxOf(flow.nodes.find((n) => n.id === e.from)!.type)?.output}`} d={curve(a, b)} /></g> : null; })}{line && at(line.from) && <path className="wire wire-new" d={curve(at(line.from)!, line)} />}</svg>
      {flow.nodes.map((n) => { const kind = boxOf(n.type); return kind && <Box key={n.id} node={n} kind={kind} state={states[n.id]} onRun={() => void start(n.id)} onChange={(data) => edit((f) => ({ ...f, nodes: f.nodes.map((x) => (x.id === n.id ? { ...x, data } : x)) }))} onRemove={() => edit((f) => ({ ...f, nodes: f.nodes.filter((x) => x.id !== n.id), edges: f.edges.filter((x) => x.from !== n.id && x.to !== n.id) }))} onGrab={(e) => { if ((e.target as HTMLElement).closest('button')) return; e.stopPropagation(); follow(e, (dx, dy) => edit((f) => ({ ...f, nodes: f.nodes.map((x) => (x.id === n.id ? { ...x, x: Math.round(n.x + dx / view.k), y: Math.round(n.y + dy / view.k) } : x)) }))); }} onStartLine={(e) => { e.stopPropagation(); (e.target as HTMLElement).releasePointerCapture?.(e.pointerId); setLine({ from: n.id, ...spot(e.clientX, e.clientY) }); follow(e, (_dx, _dy, v) => setLine({ from: n.id, ...spot(v.clientX, v.clientY) }), () => setTimeout(() => setLine(undefined), 30)); }} onEndLine={(input) => finish(n.id, input)} />; })}
      {sharing?.peers.map(({ id, point, color, name }) => point && <div key={id} className="desk-peer" style={{ left: point.x, top: point.y, color }}><svg viewBox="0 0 20 22" width="18" height="20" aria-hidden><path d="M1 1 L2 19 L8 14 L18 14 Z" fill="currentColor" stroke="white" /></svg><span style={{ backgroundColor: color }}>{name}</span></div>)}
      </div>{!flow.nodes.length && <div className="desk-empty"><h2>Add your first box</h2><p className="dim">Start with a prompt or a picture. Drag from the dot on its right side to join it to the next box.</p></div>}<div className="desk-zoom" onPointerDown={e => e.stopPropagation()}><IconButton label="Smaller" onClick={() => zoom(1/1.2)}><Minus size={15} /></IconButton><span className="small">{Math.round(view.k * 100)}%</span><IconButton label="Bigger" onClick={() => zoom(1.2)}><Plus size={15} /></IconButton><IconButton label="Show everything" onClick={fit}><Maximize2 size={14} /></IconButton>
        <Pop label="Go to a box" className="icon-btn" width={240} disabled={!flow.nodes.length} face={<ListTree size={16} />}>
          {close => flow.nodes.map((node, i) => <MenuItem key={node.id} onClick={() => { focusBox(node); close(); }}>
            {i + 1}. {boxOf(node.type)?.name}
          </MenuItem>)}
        </Pop><Connections flow={flow} edit={edit} /></div></div></div>;
}
