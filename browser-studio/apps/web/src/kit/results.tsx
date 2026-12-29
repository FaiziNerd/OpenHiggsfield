import type { Creation } from '@openhiggsfield/contracts';
import { annotateFiles, asset, boards, creations, edits, isRunning, moveToTrash, removeCreation, stop } from '@openhiggsfield/studio-core';
import { Button, Dialog, Empty, IconButton, MenuItem, Pop, Spinner, toast } from '@openhiggsfield/ui';
import { AudioLines, Clapperboard, Copy, Download, Ellipsis, Film, Heart, Image as ImageIcon, LayoutGrid, Maximize, RefreshCw, Trash2, TriangleAlert, Wand } from 'lucide-react';
import { useState } from 'react';
import { useAsset, useLive } from './live.ts';
import { fileName, save } from './media.ts';
import { to } from './router.ts';
import { pickUp } from './studio.ts';

export async function download(c: Creation) { const blob = await asset(c.assetId); if (blob) save(blob, fileName(c.title || c.prompt || c.modelName, blob.type)); else toast('That file is gone from this browser.', { bad: true }); }
const report = (error: Error) => toast(error.message, { bad: true });
const like = (c: Creation) => void annotateFiles([c.id], { favourite: !c.favourite }).catch(report);
const discard = (id: string) => void moveToTrash([id]).then(() => toast('Moved to Trash in Library.'), report);

function metadata(c: Creation) {
  const { id, kind, createdAt, title, description, collection, favourite, sourceIds, from,
    prompt, provider, model, modelName, aspect, seed, resolution, duration, voice } = c;
  const record = { id, kind, createdAt, title, description, collection, favourite, sourceIds, from,
    prompt, provider, model, modelName, aspect, seed, resolution, duration, voice };
  save(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }), 'details-' + id + '.json');
}

function Details({ c, all, close }: { c: Creation; all: Creation[]; close: () => void }) {
  const timeline = useLive(edits.items).find(edit => edit.id === c.editId);
  const sources = all.filter(row => c.sourceIds?.includes(row.id));
  const derived = all.filter(row => row.status === 'done' && row.sourceIds?.includes(c.id));
  return <div className="stack viewer-details">
    {c.from === 'editor' && <small>{[c.aspect, c.duration && c.duration + ' s'].filter(Boolean).join(' · ')}</small>}
    {timeline && <a className="btn btn-soft btn-small" href={to('editor/' + timeline.id)} onClick={close}>Reopen edit</a>}
    {c.title && <strong>{c.title}</strong>}
    {c.collection && <span className="small dim">{c.collection}</span>}
    {c.description && <p className="viewer-prompt">{c.description}</p>}
    {([['Sources', sources], ['Made from this', derived]] as const).map(([label, list]) =>
      list.length > 0 && <div key={label}>
        <span className="label">{label}</span>
        {list.map(row => <a key={row.id} className="menu-item" onClick={close} href={to('assets', { open: row.id })}>
          <span className="cut">{row.title || row.prompt || row.modelName}</span>
        </a>)}
      </div>)}
    <Button size="small" tone="line" onClick={() => metadata(c)}>Save details as JSON</Button>
  </div>;
}
export function Media({ creation, controls, className }: { creation: Creation; controls?: boolean; className?: string }) {
  const url = useAsset(creation.assetId); if (!url) return <div className={`media-wait ${className ?? ''}`} />; if (creation.kind === 'image') return <img data-sprite={creation.provider === 'browser-image' || undefined} className={className} src={url} alt={creation.prompt.slice(0, 120) || creation.modelName} loading="lazy" />;
  if (creation.kind === 'audio') return <div className="media-sound"><AudioLines size={28} />{controls && <audio src={url} controls />}</div>;
  return controls ? <video className={className} src={url} controls autoPlay loop playsInline /> : <video className={className} src={url} muted loop playsInline preload="metadata" onPointerEnter={(e) => void e.currentTarget.play().catch(() => {})} onPointerLeave={(e) => e.currentTarget.pause()} />;
}
function NextSteps({ c }: { c: Creation }) { const id = c.id; return <>{c.kind === 'image' && <><MenuItem href={to('image', { ref: id })} icon={<ImageIcon size={15} />}>Use as reference</MenuItem><MenuItem href={to('image-editing', { use: id })} icon={<Wand size={15} />}>Edit a region</MenuItem><MenuItem href={to('video', { start: id })} icon={<Film size={15} />}>Turn into video</MenuItem><MenuItem href={to('video/lip-sync', { ref: id })} icon={<AudioLines size={15} />}>Lip sync</MenuItem><MenuItem href={to('motion', { use: id })} icon={<Clapperboard size={15} />}>Move a camera through it</MenuItem></>}{c.kind !== 'audio' && <MenuItem href={to('reframe', { use: id })} icon={<Film size={15} />}>Reframe</MenuItem>}{c.kind !== 'audio' && <MenuItem href={to('upscale', { use: id })} icon={<Maximize size={15} />}>Enlarge</MenuItem>}{c.kind === 'image' && <MenuItem href={to('layers', { use: id })} icon={<Wand size={15} />}>Cut out and erase</MenuItem>}{c.kind === 'video' && <MenuItem href={to('video/extend', { video: id })} icon={<Film size={15} />}>Extend this clip</MenuItem>}{c.kind === 'video' && <MenuItem href={to('video/edit', { video: id })} icon={<Film size={15} />}>Edit with a model</MenuItem>}<MenuItem href={to('editor', { add: id })} icon={<LayoutGrid size={15} />}>Put in the editing room</MenuItem></>; }
export function Viewer({ id, onClose }: { id: string | undefined; onClose: () => void }) {
  const all = useLive(creations.items); const shelf = useLive(boards.items); const c = all.find((x) => x.id === id); if (!c) return null;
  return <Dialog open onClose={onClose} title={c.modelName || 'Result'} width={1120}><div className="viewer"><div className="viewer-media"><Media creation={c} controls /></div><aside className="stack"><div className="row"><Button tone="lime" onClick={() => void download(c)}><Download size={15} />Download</Button><IconButton label={c.favourite ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={Boolean(c.favourite)} onClick={() => like(c)}><Heart size={17} fill={c.favourite ? 'currentColor' : 'none'} /></IconButton><IconButton label="Delete" onClick={() => { onClose(); discard(c.id); }}><Trash2 size={16} /></IconButton></div>{c.prompt && <div><div className="row between"><span className="label">{c.from === 'editor' ? 'Edit' : c.from === 'upload' ? 'File' : 'Prompt'}</span><IconButton label="Copy prompt" onClick={() => void navigator.clipboard.writeText(c.prompt).then(() => toast('Copied.'), () => toast('This browser did not allow copying.', { bad: true }))}><Copy size={14} /></IconButton></div><p className="viewer-prompt">{c.prompt}</p></div>}{(c.kind === 'image' || (c.kind === 'video' && ((c.provider === 'device' && c.model === 'wan-t2v') || (c.provider === 'comfyui' && c.model === 'wan-vace')))) && c.prompt && c.provider && c.model && <div className="stack">
      <small>{[c.aspect, c.resolution, c.duration && c.duration + ' s', c.seed === undefined ? '' : 'Seed ' + c.seed].filter(Boolean).join(' · ')}</small>
      <a className="btn btn-soft btn-small" href={to(c.kind === 'video' ? 'ai/video' : 'ai/image', { model: c.provider + '/' + c.model, prompt: c.prompt, aspect: c.aspect, resolution: c.resolution, duration: c.duration, seed: c.seed?.toString() })} onClick={onClose}>Reuse settings</a>
    </div>}<Details c={c} all={all} close={onClose} /><div><span className="label">Next</span><NextSteps c={c} />{c.kind === 'image' && shelf.length > 0 && <Pop label="Add to moodboard" className="menu-item" width={220} face={<><LayoutGrid size={15} />Add to moodboard</>}>{(close) => shelf.map((b) => <MenuItem key={b.id} onClick={() => { void boards.save({ ...b, imageIds: [...new Set([...b.imageIds, c.assetId!])] }); toast(`Added to ${b.name}.`); close(); }}>{b.name}</MenuItem>)}</Pop>}</div><p className="faint small">{new Date(c.createdAt).toLocaleString()} · {c.provider === 'on-device' ? 'Made on this computer' : c.modelName}</p></aside></div></Dialog>;
}
export function CreationCard({ c, onOpen }: { c: Creation; onOpen: () => void }) {
  if (c.status === 'done') return <article className="made"><button type="button" className="made-open" aria-label={`Open ${(c.title || c.prompt).slice(0, 60) || c.modelName}`} onClick={onOpen}><Media creation={c} /></button><div className="made-bar"><IconButton label="Favourite" aria-pressed={Boolean(c.favourite)} onClick={() => like(c)}><Heart size={15} fill={c.favourite ? 'currentColor' : 'none'} /></IconButton><IconButton label="Download" onClick={() => void download(c)}><Download size={15} /></IconButton><Pop label="More" className="icon-btn" width={230} face={<Ellipsis size={16} />}>{() => <><NextSteps c={c} /><MenuItem icon={<Trash2 size={15} />} onClick={() => discard(c.id)}>Delete</MenuItem></>}</Pop></div></article>;
  const active = c.status !== 'failed' && isRunning(c.id); return <article className={`made made-${c.status}`}><div className="made-state">{c.status === 'failed' ? <TriangleAlert size={20} /> : <Spinner size={20} />}<strong>{c.status === 'failed' ? 'Did not work' : c.note || 'Starting'}</strong><p>{c.status === 'failed' ? c.error : c.modelName}</p><div className="row">{c.status === 'failed' && c.note === 'resume' && <Button size="small" onClick={() => void pickUp(c)}><RefreshCw size={13} />Check again</Button>}{active ? <Button size="small" tone="line" onClick={() => stop(c.id)}>Stop waiting</Button> : <Button size="small" tone="line" onClick={() => void removeCreation(c.id)}>Remove</Button>}</div></div></article>;
}
/** The newest things made on a page, or in the whole app. */
export function Results({ list, empty, className = '' }: { list: Creation[]; empty?: React.ReactNode; className?: string }) { const [open, setOpen] = useState<string>(); if (!list.length) return empty ? <>{empty}</> : <Empty title="Nothing here yet">What you make shows up here and stays in this browser.</Empty>; return <><div className={`made-grid ${className}`}>{list.map((c) => <CreationCard key={c.id} c={c} onOpen={() => setOpen(c.id)} />)}</div><Viewer id={open} onClose={() => setOpen(undefined)} /></>; }
export const useMade = (match: (c: Creation) => boolean) => useLive(creations.items).filter(match);
