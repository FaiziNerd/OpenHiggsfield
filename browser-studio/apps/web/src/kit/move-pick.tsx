import { MOVES } from '@openhiggsfield/catalog';
import { Dialog, SearchBox } from '@openhiggsfield/ui';
import { useState } from 'react';
import { Drawn } from './scene.tsx';
export const MOVE_GROUPS: Record<string, string> = { all: 'All', basic: 'Basic', epic: 'Big', dynamic: 'Fast', cinema: 'Film', timelapse: 'Time' };
/** The searchable wall of camera moves. Each tile plays its move. */
export function MoveGrid({ value, onPick }: { value?: string; onPick: (id: string) => void }) {
  const [find, setFind] = useState(''); const [group, setGroup] = useState('all');
  return <div className="stack"><SearchBox value={find} onChange={setFind} label={`Search ${MOVES.length} moves`} /><div className="pills">{Object.entries(MOVE_GROUPS).map(([id, name]) => <button key={id} type="button" className="pill" aria-pressed={id === group} onClick={() => setGroup(id)}>{name}</button>)}</div><div className="move-grid">{MOVES.filter((m) => (group === 'all' || m.group === group) && m.name.toLowerCase().includes(find.trim().toLowerCase())).map((m) => <button key={m.id} type="button" aria-pressed={value === m.id} onClick={() => onPick(m.id)}><Drawn name={`${m.id} still`} move={m.id} /><span>{m.name}</span></button>)}</div></div>;
}
export function MoveDialog({ open, onClose, onPick, value }: { open: boolean; onClose: () => void; onPick: (id: string) => void; value?: string }) { return <Dialog open={open} onClose={onClose} title="Camera move" width={860}><MoveGrid {...(value ? { value } : {})} onPick={(id) => { onPick(id); onClose(); }} /></Dialog>; }
