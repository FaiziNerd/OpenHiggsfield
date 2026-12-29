import type { Creation } from '@openhiggsfield/contracts';
import { edits } from '@openhiggsfield/studio-core';
import { Button, Dialog, Field, IconButton, Pick, Range, Segments, toast } from '@openhiggsfield/ui';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Media } from '../../kit/results.tsx';
import { go } from '../../kit/router.ts';
import { assemble, type Sequence } from './sequence.ts';

export function SequenceDialog({ items, close }: { items: Creation[]; close: () => void }) {
  const [order, reorder] = useState(items);
  const [name, rename] = useState('Library edit');
  const [seconds, duration] = useState(3);
  const [aspect, shape] = useState('16:9');
  const [transition, join] = useState<Sequence['transition']>('cut');
  const [busy, wait] = useState(false);
  function move(index: number, by: number) {
    const next = order.slice();
    next.splice(index + by, 0, next.splice(index, 1)[0]!);
    reorder(next);
  }
  async function submit() {
    wait(true);
    try {
      const edit = await assemble(order, { name, aspect, seconds, transition });
      await edits.save(edit);
      go(`editor/${edit.id}`);
    } catch (error) {
      toast((error as Error).message, { bad: true });
      wait(false);
    }
  }
  return <Dialog open title="Create a new edit" onClose={() => { if (!busy) close(); }}>
    <div className="stack">
      <div className="row">
        <input className="input grow" aria-label="Edit name" value={name} onChange={(e) => rename(e.target.value)} />
        <Pick label="Shape" value={aspect} values={['16:9', '9:16', '1:1', '4:5', '21:9']} onChange={shape} />
      </div>
      <ol className="sequence-items">{order.map((c, i) => <li className="row" key={c.id}>
        <span className="small dim">{i + 1}</span>
        <div className="sequence-thumb"><Media creation={c} /></div>
        <span className="grow cut">{c.title || c.prompt || c.modelName}<small>{c.kind}</small></span>
        <IconButton label={`Move item ${i + 1} earlier`} disabled={!i || busy} onClick={() => move(i, -1)}><ArrowUp size={16} /></IconButton>
        <IconButton label={`Move item ${i + 1} later`} disabled={i === order.length - 1 || busy} onClick={() => move(i, 1)}><ArrowDown size={16} /></IconButton>
      </li>)}</ol>
      {order.some((c) => c.kind === 'audio') && <p className="dim small">Sound files play in order on a separate track, starting at zero.</p>}
      {order.some((c) => c.kind === 'image') && <Range label="Seconds per still" min={.5} max={20} step={.5} value={seconds} onChange={duration} />}
      {order.filter((c) => c.kind !== 'audio').length > 1 && <Field label="Transitions">
        <Segments label="Transitions" value={transition} onChange={join} options={[['cut', 'Cut'], ['fade', 'Fade'], ['black', 'Black'], ['push', 'Push']]} />
      </Field>}
      <Button tone="lime" onClick={() => void submit()} busy={busy}>Open in Editing Room</Button>
    </div>
  </Dialog>;
}
