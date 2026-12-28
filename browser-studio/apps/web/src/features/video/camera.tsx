import { MOVES } from '@openhiggsfield/catalog';
import { IconButton, Segments, toast } from '@openhiggsfield/ui';
import { ArrowLeftRight, Clapperboard, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { MoveDialog } from '../../kit/move-pick.tsx';

type Timing = 'together' | 'sequence';
export interface CameraPlan { moves: string[]; timing: Timing }
const move = (id: string) => MOVES.find((m) => m.id === id);
export function cameraFrom(query: URLSearchParams): CameraPlan {
  const moves = [...new Set(query.getAll('move'))].filter(move).slice(0, 2);
  return { moves, timing: query.get('timing') === 'sequence' || moves.includes('static') ? 'sequence' : 'together' };
}

export function cameraPrompt(text: string, plan: CameraPlan) {
  const directions = plan.moves.map((id) => move(id)?.prompt).filter(Boolean);
  if (!directions.length) return text;
  const instruction = directions.length === 1 ? directions[0] :
    plan.timing === 'sequence' ? `First half of the shot. ${directions[0]} Second half. ${directions[1]}` :
    `Combine both movements throughout the shot. ${directions.join(' ')}`;
  return [text, 'Camera: ' + instruction].filter(Boolean).join('\n\n');
}

export function CameraControls({ plan, change }: { plan: CameraPlan; change: (next: CameraPlan) => void }) {
  const [editing, edit] = useState<number>();
  function pick(id: string) {
    const moves = [...plan.moves];
    if (editing === undefined) return;
    if (moves.includes(id) && moves[editing] !== id) { toast('Choose a different second move.'); return; }
    moves[editing] = id;
    change({ moves, timing: moves.includes('static') ? 'sequence' : plan.timing });
  }
  return <>
    {plan.moves.map((id, i) => <span className="chip" key={id}>
      <button type="button" className="cut" onClick={() => edit(i)}>{move(id)?.name}</button>
      <button type="button" aria-label={`Remove ${move(id)?.name}`} onClick={() => change({ ...plan, moves: plan.moves.filter((m) => m !== id) })}><X size={13} /></button>
    </span>)}
    {plan.moves.length < 2 ? <button type="button" className="chip" onClick={() => edit(plan.moves.length)}>
      {plan.moves.length ? <><Plus size={14} />Second move</> : <><Clapperboard size={14} />Camera</>}
    </button> : <div className="row">
      {plan.moves.includes('static') ? <span className="small dim">In sequence</span> :
        <Segments label="Move timing" value={plan.timing} options={[['together', 'Together'], ['sequence', 'In sequence']]} onChange={(timing) => change({ ...plan, timing })} />}
      {plan.timing === 'sequence' && <IconButton label="Reverse camera order" onClick={() => change({ ...plan, moves: [...plan.moves].reverse() })}><ArrowLeftRight size={15} /></IconButton>}
    </div>}
    <MoveDialog open={editing !== undefined} value={editing === undefined ? undefined : plan.moves[editing]} onClose={() => edit(undefined)} onPick={pick} />
  </>;
}
