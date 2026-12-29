import { Button, Field, Range } from '@openhiggsfield/ui';
import { useState } from 'react';
import { curves, makeLayer, type Curve, type Layer } from './paint.ts';

export function Timing({ curve = curves.Quick!, change }: { curve?: Curve; change: (next: Curve) => void }) {
  const [x1,y1,x2,y2] = curve;
  return <div className="stack">
    <div className="row wrap">{Object.entries(curves).map(([key, value]) => <Button key={key} size="small"
      aria-pressed={value.every((v,i) => v === curve[i])} onClick={() => change(value)}>{key}</Button>)}</div>
    <svg className="md-curve" viewBox="-6 -6 112 112" role="img" aria-label="Entrance curve">
      <path d="M0 100L100 0" stroke="#666" strokeDasharray="2,2" />
      <path d={`M0 100 L${100*x1} ${100-100*y1} M100 0 L${100*x2} ${100-100*y2}`} stroke="#bbb" />
      <path d={`M0 100 C${100*x1} ${100-100*y1} ${100*x2} ${100-100*y2} 100 0`} strokeWidth="2" stroke="var(--lime)" fill="none" />
      <circle cx={100*x1} cy={100-100*y1} r="3" fill="white" /><circle cx={100*x2} cy={100-100*y2} r="3" fill="white" />
    </svg>
    <p className="small dim">Time runs from left to right. The curve controls the entrance of each layer in this scene.</p>
    {['Start X','Start Y','End X','End Y'].map((name,i) =>
      <Range key={name} label={name} value={curve[i]!} min={0} max={1} step={.01} onChange={n => {
        const next: Curve = [...curve]; next[i] = n; change(next);
      }} />)}
  </div>;
}
export function Layers({ layers, chart, change }: { layers: Layer[]; chart: boolean; change: (next: Layer[]) => void }) {
  const [selection, pick] = useState<string>();
  const visible = layers.filter(l => chart || l.kind !== 'graphic');
  const here = visible.find(l => l.id === selection) ?? visible.find(l => l.kind === 'title')!;
  const i = visible.indexOf(here);
  const edit = (patch: Partial<Layer>) => change(layers.map(l => l === here ? { ...l, ...patch } : l));
  const reorder = (by: number) => {
    const other = visible[i + by];
    change(layers.map(l => l === here ? other! : l === other ? here : l));
  };
  return <div className="stack">
    <div className="md-layers">{visible.toReversed().map(l =>
      <button type="button" key={l.id} aria-pressed={here === l} onClick={() => pick(l.id)}>
        {l.name}{l.hidden && ' · hidden'}</button>)}</div>
    <div className="row wrap">
      <Button size="small" disabled={i >= visible.length-1} onClick={() => reorder(1)}>Raise</Button>
      <Button size="small" disabled={!i} onClick={() => reorder(-1)}>Lower</Button>
      <Button size="small" onClick={() => edit({ hidden: !here.hidden })}>{here.hidden ? 'Show' : 'Hide'}</Button>
      <Button size="small" onClick={() => {
        const layer = { ...makeLayer('text', 'Text ' + (1+layers.filter(l=>l.kind === 'text').length)), text: 'New text', y: 28 };
        change([...layers,layer]); pick(layer.id);
      }}>Add text layer</Button>
    </div>
    {here.kind === 'text' && <><Field label="Layer text"><input className="input" value={here.text} maxLength={120} onChange={e => edit({ text: e.target.value })} /></Field>
      <Button size="small" onClick={() => change(layers.filter(l => l !== here))}>Remove text layer</Button></>}
    <Range label="Position X" value={here.x} min={-75} max={75} onChange={x => edit({ x })} />
    <Range label="Position Y" value={here.y} min={-75} max={75} onChange={y => edit({ y })} />
    <Range label="Size" value={here.size} min={10} max={200} show={here.size + '%'} onChange={size => edit({ size })} />
    <Range label="Opacity" value={here.opacity} min={0} max={100} show={here.opacity + '%'} onChange={opacity => edit({ opacity })} />
    <Range label="Layer start" value={here.start} min={0} max={here.end-1} show={here.start + '%'} onChange={start => edit({ start })} />
    <Range label="Layer end" value={here.end} min={here.start+1} max={100} show={here.end + '%'} onChange={end => edit({ end })} />
  </div>;
}
