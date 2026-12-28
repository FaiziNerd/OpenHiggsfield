import type { Creation, MediaKind } from '@openhiggsfield/contracts';
import { addCreation, creations } from '@openhiggsfield/studio-core';
import { Button, Compare, Dialog, Empty, IconButton, Pick, SearchBox, Segments, toast } from '@openhiggsfield/ui';
import { Check, Clapperboard, Film, Heart, Images, MonitorUp, SplitSquareHorizontal, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { PageProps } from '../../features.ts';
import { useLive } from '../../kit/live.ts';
import { checkMedia } from '../../kit/media.ts';
import { opened } from '../../kit/mcp.ts';
import { CreationCard, Media, Viewer } from '../../kit/results.tsx';
import { to } from '../../kit/router.ts';
import { modelsOf, suggestedModel } from '../../kit/studio.ts';
import { SequenceDialog } from './sequence-dialog.tsx';
import './library.css';

type Filter = 'all' | MediaKind | 'favourites';
const filters = [['all', 'All'], ['image', 'Images'], ['video', 'Videos'], ['audio', 'Sounds'], ['favourites', 'Favourites']] as const;
function filename(c: Creation) { return c.prompt || c.modelName; }

function Selection({ items, clear }: { items: Creation[]; clear: () => void }) {
  const [action, setAction] = useState<'compare' | 'edit'>();
  const [a, b] = items;
  const pair = items.length === 2 && a?.kind === 'image' && b?.kind === 'image';
  const model = pair && suggestedModel(modelsOf('video').filter((m) => m.slots.start && m.slots.end && !m.slots.video?.required && !m.slots.audio?.required));
  const liked = items.every((c) => c.favourite);
  async function favourite() {
    try {
      await Promise.all(items.map((c) => creations.save({ ...c, favourite: !liked })));
      clear();
    } catch (error) { toast((error as Error).message, { bad: true }); }
  }
  return <div className="library-selection row wrap">
    <div className="row"><span className="small">{items.length} selected</span>
      <IconButton label="Clear selection" onClick={clear}><X size={16} /></IconButton>
      <IconButton label={liked ? 'Remove selected favourites' : 'Favourite selection'} onClick={() => void favourite()}><Heart size={16} fill={liked ? 'currentColor' : 'none'} /></IconButton>
    </div>
    {pair && <>
      <Button onClick={() => setAction('compare')}><SplitSquareHorizontal size={14} />Compare</Button>
      <a className="btn btn-soft" href={to('ai/video', { start: a.id, end: b.id, model: model ? `${model.provider}/${model.id}` : undefined })}>
        <Film size={14} />Start &amp; end frames
      </a>
    </>}
    <Button tone="lime" onClick={() => setAction('edit')}><Clapperboard size={15} />New edit</Button>
    {action === 'edit' && <SequenceDialog items={items} close={() => setAction(undefined)} />}
    {pair && action === 'compare' && <Dialog open title="Compare images" width={980} onClose={() => setAction(undefined)}>
      <Compare className="library-compare" before={<Media creation={a} />} after={<Media creation={b} />} />
      <div className="row between library-captions"><span className="cut">{filename(a)}</span><span className="cut">{filename(b)}</span></div>
    </Dialog>}
  </div>;
}

export default function Library({ query }: PageProps) {
  const all = useLive(creations.items);
  const view = useLive(opened);
  const [detail, inspect] = useState<string>();
  const [show, setShow] = useState<Filter>(filters.find(([k]) => k === query.get('show'))?.[0] ?? 'all');
  const [find, setFind] = useState('');
  const [sort, setSort] = useState('Newest');
  const [count, setCount] = useState(60);
  const [selected, select] = useState<string[]>([]);
  const [busy, wait] = useState(false);
  const [over, drag] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const list = all.filter((c) => (show === 'all' || (show === 'favourites' ? c.favourite : c.kind === show)) &&
    `${filename(c)} ${c.modelName} ${c.from}`.toLowerCase().includes(find.trim().toLowerCase()));
  if (sort === 'Oldest') list.reverse();
  if (sort === 'Name') list.sort((a, b) => filename(a).localeCompare(filename(b)));
  const items = selected.flatMap((id) => all.find((c) => c.id === id) ?? []);
  function toggle(id: string) { select((ids) => ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id]); }
  async function upload(files: File[]) {
    if (busy || !files.length) return;
    wait(true);
    let added = 0;
    for (const f of files) {
      try {
        const kind = checkMedia(f, f.name);
        await addCreation(f, { kind, prompt: f.name, from: 'upload', modelName: 'Your file' });
        added++;
      } catch (error) { toast((error as Error).message, { bad: true }); }
    }
    if (added) {
      setShow('all'); setFind(''); setSort('Newest');
      toast(`Added ${added} ${added === 1 ? 'file' : 'files'} to Library.`);
    }
    wait(false);
  }
  return <div className={`page library ${over ? 'library-drop' : ''}`}
    onDragOver={(e) => { e.preventDefault(); drag(true); }}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) drag(false); }}
    onDrop={(e) => { e.preventDefault(); drag(false); void upload([...e.dataTransfer.files]); }}>
    <div className="page-head">
      <div><h1 className="display page-title">Library</h1><p>Your files and generations stay in this browser. Download a copy to keep them.</p></div>
      <input ref={file} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime,audio/*" aria-label="Library files"
        onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <Button tone="lime" onClick={() => file.current?.click()} busy={busy}><Upload size={16} />Import files</Button>
    </div>
    {query.get('import') === 'colab' && <button type="button" className="note row wrap" onClick={() => file.current?.click()}>
      <Upload size={18} /><strong>Choose your Colab result</strong>
      <span className="small">Import a downloaded image or clip up to 100 MB.</span>
    </button>}
    <div className="row wrap library-tools">
      <Segments label="Show" value={show} options={filters} onChange={setShow} />
      <span className="grow" />
      <SearchBox value={find} onChange={setFind} label="Search your work" />
      <Pick label="Sort" value={sort} values={['Newest', 'Oldest', 'Name']} onChange={setSort} />
    </div>
    {!list.length && (!all.length ? <button type="button" className="library-empty" onClick={() => file.current?.click()} disabled={busy}>
      <span><MonitorUp size={32} /></span>
      <strong>Drop your files here</strong>
      <span>Photos, videos and audio · Up to 100 MB each</span>
      <span className="btn btn-soft">Choose files</span>
    </button> : <Empty icon={<Images />} title="No matches">Try a different filter or search term.</Empty>)}
    {list.length > 0 && <>
      <p className="small dim library-tip">Select files in order to start a new edit. Choose two images to compare them or set video frames.</p>
      <div className="made-grid library-grid">{list.slice(0, count).map((c) => {
        const index = items.findIndex((i) => i.id === c.id);
        return <div key={c.id} className="library-item" data-selected={index >= 0 || undefined}>
          <CreationCard c={c} onOpen={() => items.length ? toggle(c.id) : inspect(c.id)} />
          {c.status === 'done' && <button type="button" aria-pressed={index >= 0} aria-label={`Select ${filename(c)}`} className="library-toggle" onClick={() => toggle(c.id)}>
            {index >= 0 ? index + 1 : <Check size={14} />}</button>}
          <div className="library-meta row"><span className="grow cut">{filename(c)}</span><small>{c.kind}</small></div>
        </div>;
      })}</div>
      {list.length > count && <Button onClick={() => setCount(count + 60)}>Show more</Button>}
    </>}
    {!!items.length && <Selection items={items} clear={() => select([])} />}
    <Viewer id={view ?? detail} onClose={() => { inspect(undefined); opened.set(undefined); }} />
  </div>;
}
