import type { Board } from '@openhiggsfield/contracts';
import { asset, boards, keep, mainColours, newId } from '@openhiggsfield/studio-core';
import { Button, Empty, IconButton, LinkButton, toast } from '@openhiggsfield/ui';
import { ArrowLeft, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { PageProps } from '../../features.ts';
import { Fan } from '../../kit/fan.tsx';
import { useAsset, useLive } from '../../kit/live.ts';
import { MediaButton } from '../../kit/media-pick.tsx';
import { picture } from '../../kit/media.ts';
import { go, to } from '../../kit/router.ts';
import './moodboard.css';

const Pic = ({ id }: { id: string }) => { const url = useAsset(id); return url ? <img src={url} alt="" loading="lazy" /> : null; };
async function palette(ids: string[]) { const c = document.createElement('canvas'); c.width = 64 * Math.max(1, ids.length); c.height = 64; const g = c.getContext('2d')!; let n = 0; for (const id of ids) { const blob = await asset(id); if (!blob) continue; const b = await picture(blob).catch(() => undefined); if (b) { g.drawImage(b, n++ * 64, 0, 64, 64); b.close(); } } return n ? mainColours(g.getImageData(0, 0, n * 64, 64).data, 6) : []; }
function One({ board: b }: { board: Board }) {
  const ids = b.imageIds.join(); useEffect(() => { void palette(b.imageIds).then((p) => { const now = boards.find(b.id); if (now && now.palette.join() !== p.join()) void boards.save({ ...now, palette: p }); }); }, [ids]); const add = (list: string[]) => { const now = boards.find(b.id) ?? b; void boards.save({ ...now, imageIds: [...new Set([...now.imageIds, ...list])] }); }; const prompt = [b.note.trim(), b.palette.length ? `Colours: ${b.palette.join(', ')}` : ''].filter(Boolean).join('. ');
  return <div className="page"><div className="page-head"><div className="row grow"><a className="icon-btn" href="#/moodboard" aria-label="All moodboards"><ArrowLeft size={17} /></a><input className="board-name display" aria-label="Name" value={b.name} onChange={(e) => void boards.save({ ...b, name: e.target.value })} /></div><div className="row"><LinkButton href={to('image', { prompt })}>Use this look</LinkButton><MediaButton accept="image" many label="Add pictures" className="btn btn-lime" onPick={(m) => void Promise.all(m.map((x) => (x.assetId ? Promise.resolve(x.assetId) : keep(x.blob, x.name)))).then(add)}><ImagePlus size={15} />Add pictures</MediaButton><IconButton label="Delete moodboard" onClick={() => { void boards.remove(b.id); go('moodboard'); }}><Trash2 size={16} /></IconButton></div></div>
    <div className="mood-info"><textarea className="input" aria-label="Notes" placeholder="What ties these pictures together?" value={b.note} onChange={(e) => void boards.save({ ...b, note: e.target.value })} /><div className="mood-palette">{b.palette.map((c) => <button key={c} type="button" style={{ background: c }} title={`Copy ${c}`} onClick={() => void navigator.clipboard.writeText(c).then(() => toast(`${c} copied.`), () => {})}><span>{c}</span></button>)}{!b.palette.length && <p className="faint small">The main colours of your pictures show up here.</p>}</div></div>
    {b.imageIds.length ? <div className="mood-wall">{b.imageIds.map((id) => <figure key={id}><Pic id={id} /><button type="button" aria-label="Remove picture" onClick={() => void boards.save({ ...b, imageIds: b.imageIds.filter((x) => x !== id) })}><X size={14} /></button></figure>)}</div> : <Empty icon={<ImagePlus size={30} />} title="Empty wall">Add pictures from your computer or your library.</Empty>}</div>;
}
export default function Moodboard({ path }: PageProps) {
  const list = useLive(boards.items); const ready = useLive(boards.ready); const board = list.find((b) => b.id === path[0]); const create = async () => { const b: Board = { id: newId('board'), name: 'New moodboard', note: '', imageIds: [], palette: [], createdAt: Date.now() }; await boards.save(b); go(`moodboard/${b.id}`); };
  if (path[0]) return board ? <One key={board.id} board={board} /> : ready ? <Empty title="That moodboard is not in this browser" action={<LinkButton href="#/moodboard">All moodboards</LinkButton>} /> : null;
  return <div className="page"><div className="center"><Fan names={['Paper temple', 'Silk red', 'Forest fog leaf', 'Sea at dawn']} /><h1 className="display page-title">Find the <span className="title-lime">look</span> first</h1><p>Collect pictures, see their shared colours, and carry the look into your prompts.</p><Button tone="lime" size="big" style={{ marginTop: 20 }} onClick={() => void create()}><Plus size={16} />New moodboard</Button></div>{list.length > 0 && <section className="section grid grid-4">{list.map((b) => <a key={b.id} className="mood-card" href={`#/moodboard/${b.id}`}><span>{b.imageIds.slice(0, 4).map((id) => <Pic key={id} id={id} />)}</span><i>{b.palette.map((c) => <em key={c} style={{ background: c }} />)}</i><strong>{b.name}</strong><small>{b.imageIds.length} pictures</small></a>)}</section>}</div>;
}
