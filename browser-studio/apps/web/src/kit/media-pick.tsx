import { examplePicture } from './example-picture.ts';
import type { MediaKind } from '@openhiggsfield/contracts';
import { asset, creations, elements } from '@openhiggsfield/studio-core';
import { Dialog, Empty, Segments, toast } from '@openhiggsfield/ui';
import { AudioLines, FileVideo, ImagePlus, Upload, X } from 'lucide-react';
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { label } from './language.ts';
import { useAsset, useLive } from './live.ts';
import { toMedia, type Media } from './media.ts';

const ACCEPT: Record<MediaKind, string> = { image: 'image/png,image/jpeg,image/webp,image/avif,image/gif', video: 'video/mp4,video/webm,video/quicktime', audio: 'audio/*' };
const SAMPLES = [
  ['Silver bob', 'animate'], ['Blue flask', 'product-shot'], ['Hikers on a dune', 'amber-dunes'], ['Market in the rain', 'world-street'],
  ['Rally car', 'world-car'], ['Reading nook on a train', 'interior'], ['Gate in the snow', 'violet-gate'], ['Stag and chandelier', 'world-forest'],
] as const;
async function sample(name: string, file: string) {
  return toMedia(await examplePicture(`./reel/${file}.avif`), `${name}.jpg`);
}
function Tile({ assetId, kind, name, onPick }: { assetId: string; kind: MediaKind; name: string; onPick: (m: Media) => void }) { const url = useAsset(assetId); return <button type="button" className="pick-tile" aria-label={`${label('Use')} ${name}`} onClick={async () => { const blob = await asset(assetId); if (blob) onPick(toMedia(blob, name, assetId)); else toast('That file is gone from this browser.', { bad: true }); }}>{url && (kind === 'image' ? <img src={url} alt="" /> : kind === 'video' ? <video src={url} muted preload="metadata" /> : <AudioLines />)}</button>; }

export function MediaDialog({ open, onClose, accept, onPick, title, many }: { open: boolean; onClose: () => void; accept: MediaKind; onPick: (m: Media[]) => void; title?: string; many?: boolean }) {
  const [tab, setTab] = useState<'upload' | 'library' | 'elements' | 'examples'>('upload'); const [busy, setBusy] = useState(''); const file = useRef<HTMLInputElement>(null); const all = useLive(creations.items); const people = useLive(elements.items); const mine = all.filter((c) => c.kind === accept && c.assetId);
  const give = (m: Media[]) => { onPick(m); onClose(); }; const take = (files: Iterable<File>) => { const good: Media[] = []; for (const f of files) { try { const m = toMedia(f, f.name); if (m.kind !== accept) throw new Error(`${f.name} is not ${accept === 'image' ? 'a picture' : accept === 'video' ? 'a clip' : 'a sound file'}.`); good.push(m); } catch (e) { toast((e as Error).message, { bad: true }); } } if (good.length) give(many ? good : good.slice(0, 1)); };
  const word = accept === 'image' ? 'picture' : accept === 'video' ? 'clip' : 'recording'; const ask = `Drop a ${word} here, or click to choose`;
  return (
    <Dialog open={open} onClose={onClose} title={title ?? `Choose a ${word}`} width={680}>
      <div className="stack">
        <Segments label="Where from" value={tab} onChange={setTab} options={[['upload', 'Upload'], ['library', 'My library'], ...(accept === 'image' ? [['elements', 'Elements'], ['examples', 'Examples']] as const : [])]} />
        {tab === 'upload' && <button type="button" className="drop" onClick={() => file.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e: DragEvent) => { e.preventDefault(); take(e.dataTransfer.files); }}><Upload size={26} /><strong>{ask}</strong><span className="faint small">It stays in this browser until you generate with it. Up to 100 MB.</span></button>}
        <input ref={file} type="file" hidden accept={ACCEPT[accept]} multiple={many} onChange={(e) => { take(e.target.files ?? []); e.target.value = ''; }} />
        {tab === 'library' && (mine.length ? <div className="pick-grid">{mine.map((c) => <Tile key={c.id} assetId={c.assetId!} kind={c.kind} name={c.prompt.slice(0, 40) || c.modelName} onPick={(m) => give([m])} />)}</div> : <Empty title="Nothing here yet">What you make shows up here.</Empty>)}
        {tab === 'elements' && (people.some((e) => e.imageIds.length) ? <div className="pick-grid">{people.flatMap((e) => e.imageIds.map((id) => <Tile key={id} assetId={id} kind="image" name={e.name} onPick={(m) => give([m])} />))}</div> : <Empty title="No elements yet" action={<a className="btn btn-soft" href="#/character" onClick={onClose}>Create one</a>}>Save a person, place or thing once and use it everywhere.</Empty>)}
        {tab === 'examples' && <><p className="dim small">Pictures made with ImagineArt, for trying a tool without your own.</p><div className="pick-grid">{SAMPLES.map(([name, file]) => <button key={name} type="button" className="pick-tile" aria-label={name} disabled={Boolean(busy)} onClick={async () => { setBusy(name); try { give([await sample(name, file)]); } catch (e) { toast((e as Error).message, { bad: true }); } finally { setBusy(''); } }}><img src={`./reel/${file}.avif`} alt="" loading="lazy" /></button>)}</div></>}
      </div>
    </Dialog>
  );
}
/** A box that holds one file, or asks for one. */
export function MediaSlot({ accept, value, onChange, label, hint, className = '', title }: { accept: MediaKind; value: Media | undefined; onChange: (m: Media | undefined) => void; label: ReactNode; hint?: ReactNode; className?: string; title?: string }) {
  const [open, setOpen] = useState(false); const [over, setOver] = useState(false); const words = title ?? (typeof label === 'string' ? label : 'Add a file');
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (!f) return; try { const m = toMedia(f, f.name); if (m.kind !== accept) throw new Error('That kind of file does not fit here.'); onChange(m); } catch (error) { toast((error as Error).message, { bad: true }); } };
  return <div className={`slot ${value ? 'slot-full' : ''} ${over ? 'slot-over' : ''} ${className}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>{value ? <><button type="button" className="slot-media" aria-label={`Change ${words}`} onClick={() => setOpen(true)}>{value.kind === 'image' ? <img src={value.url} alt={value.name} /> : value.kind === 'video' ? <video src={value.url} muted loop autoPlay playsInline /> : <span className="row"><AudioLines size={18} /><span className="cut">{value.name}</span></span>}</button><button type="button" className="slot-x" aria-label={`Remove ${words}`} onClick={() => onChange(undefined)}><X size={13} /></button></> : <button type="button" className="slot-ask" onClick={() => setOpen(true)}>{accept === 'image' ? <ImagePlus size={18} /> : accept === 'video' ? <FileVideo size={18} /> : <AudioLines size={18} />}<span>{label}</span>{hint && <small>{hint}</small>}</button>}<MediaDialog open={open} onClose={() => setOpen(false)} accept={accept} title={words} onPick={([m]) => onChange(m)} /></div>;
}
/** A button that adds files. */
export function MediaButton({ accept, onPick, children, many, className = 'chip', label }: { accept: MediaKind; onPick: (m: Media[]) => void; children: ReactNode; many?: boolean; className?: string; label: string }) { const [open, setOpen] = useState(false); return <><button type="button" className={className} title={label} aria-label={label} onClick={() => setOpen(true)}>{children}</button><MediaDialog open={open} onClose={() => setOpen(false)} accept={accept} onPick={onPick} title={label} {...(many ? { many } : {})} /></>; }
