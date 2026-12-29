import type { Flow, FlowNode } from '@openhiggsfield/contracts';
import { boxOf, deleteCanvas, flows, newId } from '@openhiggsfield/studio-core';
import { Button, Empty, LinkButton, SearchBox, Segments, toast } from '@openhiggsfield/ui';
import { lazy, Suspense, useState } from 'react';
import { Copy, Plus, Trash2, Users } from 'lucide-react';
import type { PageProps } from '../../features.ts';
import { useKept, useLive } from '../../kit/live.ts';
import { go } from '../../kit/router.ts';
import { Desk } from './desk.tsx';
import './canvas.css';

const CanvasRoom = lazy(() => import('./room.tsx'));
const n = (type: string, x: number, y: number, data: Record<string, string> = {}): Omit<FlowNode, 'id'> & { id: string } => ({ id: newId('box'), type, x, y, data });
const link = (a: FlowNode, b: FlowNode, input: string) => ({ id: newId('line'), from: a.id, to: b.id, input });
const START: { name: string; about: string; build: () => Pick<Flow, 'nodes' | 'edges'> }[] = [
  { name: 'Local voiceover', about: 'Script → English speech → level and fades. Kokoro · up to 124 MB', build: () => {
    const script = n('prompt', 40, 70, { text: 'Every winter, our neighbors build a tiny library from reclaimed wood.' });
    const voice = n('speech', 380, 70, { voice: 'af_heart', speed: '1' });
    const mix = n('level', 720, 70, { peak: '-3' });
    return { nodes: [script, voice, mix], edges: [link(script, voice, 'text'), link(voice, mix, 'audio')] };
  } },
  { name: 'Words to clip', about: 'Prompt, picture, then video', build: () => { const p = n('prompt', 40, 120, { text: 'A paper boat on a dark canal, one lantern on board' }); const i = n('image', 380, 60); const v = n('video', 740, 100); return { nodes: [p, i, v], edges: [link(p, i, 'text'), link(i, v, 'image'), link(p, v, 'text')] }; } },
  { name: 'Clean product picture', about: 'Cut out and enlarge. Free, in this browser', build: () => { const u = n('upload', 40, 120); const c = n('cutout', 380, 80); const e = n('enlarge', 720, 120); return { nodes: [u, c, e], edges: [link(u, c, 'image'), link(c, e, 'image')] }; } },
  { name: 'Photo with a moving camera', about: 'Two moves from one photo. Free', build: () => { const u = n('upload', 40, 160); const a = n('camera', 400, 40, { move: 'dolly-in' }); const b = n('camera', 400, 380, { move: 'arc-left' }); return { nodes: [u, a, b], edges: [link(u, a, 'image'), link(u, b, 'image')] }; } },
  { name: 'Better words first', about: 'A text model rewrites, two pictures compare', build: () => { const p = n('prompt', 40, 160, { text: 'a market at night' }); const w = n('write', 370, 160); const a = n('image', 700, 20); const b = n('image', 700, 380); return { nodes: [p, w, a, b], edges: [link(p, w, 'text'), link(w, a, 'text'), link(w, b, 'text')] }; } },
];
const Sketch = ({ flow }: { flow: Pick<Flow, 'nodes' | 'edges'> }) => { const xs = flow.nodes.map((x) => x.x); const ys = flow.nodes.map((x) => x.y); const x0 = Math.min(0, ...xs) - 40; const y0 = Math.min(0, ...ys) - 40; const w = Math.max(600, ...xs) + 320 - x0; const h = Math.max(300, ...ys) + 260 - y0; return <svg className="sketch" viewBox={`${x0} ${y0} ${w} ${h}`} aria-hidden>{flow.edges.map((e) => { const a = flow.nodes.find((x) => x.id === e.from); const b = flow.nodes.find((x) => x.id === e.to); return a && b ? <path key={e.id} d={`M${a.x + 260} ${a.y + 90} C${a.x + 340} ${a.y + 90} ${b.x - 80} ${b.y + 90} ${b.x} ${b.y + 90}`} /> : null; })}{flow.nodes.map((x) => <g key={x.id}><rect x={x.x} y={x.y} width="260" height="180" rx="22" /><text x={x.x + 22} y={x.y + 46}>{boxOf(x.type)?.name}</text></g>)}</svg>; };
export default function Canvas({ path, query }: PageProps) {
  const [tab,change]=useKept('canvas.tab','templates');
  const [text,find]=useState('');
  const matches=(name:string)=>name.toLowerCase().includes(text.trim().toLowerCase());
  const list = useLive(flows.items); const ready = useLive(flows.ready); const flow = list.find((f) => f.id === path[0]); const create = async (name: string, make?: () => Pick<Flow, 'nodes' | 'edges'>) => { const f: Flow = { id: newId('flow'), name, updatedAt: Date.now(), ...(make?.() ?? { nodes: [], edges: [] }) }; try {await flows.save(f);}catch(e){toast((e as Error).message,{bad:true});return;} go(`canvas/${f.id}`); };
  if (path[0] === 'room') return <Suspense fallback={<p className="page">Loading room…</p>}><CanvasRoom key={query.toString()} query={query} /></Suspense>;
  if (path[0]) return flow ? <Desk key={flow.id} first={flow} /> : ready ? <Empty title="That canvas is not in this browser" action={<LinkButton href="#/canvas">All canvases</LinkButton>} /> : null;
  return <div className="canvas-home"><section className="canvas-hero"><div className="canvas-glow" aria-hidden /><Sketch flow={START[0]!.build()} /><div className="center"><h1 className="display page-title">Wire it <span style={{ color: '#7db4ff' }}>together</span></h1><p className="dim">Boxes for words, pictures and clips. Join them, press run, change one thing and run only that part again.</p><div className="canvas-actions"><Button tone="white" size="big" onClick={() => void create('Untitled canvas')}><Plus size={16} />New canvas</Button><LinkButton href="#/canvas/room" size="big"><Users size={16} />Work together</LinkButton></div></div></section>
    <div className="page">
      <div className="row between wrap" style={{marginBottom:20}}>
        <Segments label="Browse canvases" value={tab} options={[[ 'mine','My Canvases'],['templates','Templates']]} onChange={v=>{change(v);find('');}}/>
        <SearchBox label="Find a canvas" value={text} onChange={find}/>
      </div>
      {tab==='templates' ? <>
        <div className="grid grid-4">{START.filter(s=>matches(s.name+' '+s.about)).map(s=><button key={s.name} type="button" className="canvas-card" onClick={()=>void create(s.name,s.build)}><Sketch flow={s.build()}/><strong>{s.name}</strong><small>{s.about}</small></button>)}</div>
        {!START.some(s=>matches(s.name+' '+s.about)) && <Empty title="No templates match"/>}
      </> : <>
        <div className="grid grid-4">{list.filter(f=>matches(f.name)).map(f=><div key={f.id} className="canvas-card">
          <a href={`#/canvas/${f.id}`}><Sketch flow={f}/><strong>{f.name}</strong><small>{f.nodes.length} boxes</small></a>
          <button type="button" className="icon-btn" aria-label={'Duplicate '+f.name} title="Duplicate canvas" style={{right:44}} onClick={()=>void create('Copy of '+f.name,()=>structuredClone({nodes:f.nodes,edges:f.edges}))}><Copy size={14}/></button>
          <button type="button" className="icon-btn" aria-label={'Delete '+f.name} onClick={()=>{if(confirm('Delete “'+f.name+'” from this browser?'))deleteCanvas(f.id).catch(e=>toast((e as Error).message,{bad:true}));}}><Trash2 size={14}/></button>
        </div>)}</div>
        {ready&&!list.some(f=>matches(f.name)) && <Empty title={text?'No canvases match':'No saved canvases'} action={<Button onClick={()=>{find('');change('templates');}}>Browse templates</Button>}/>}
      </>}
    </div></div>;
}
