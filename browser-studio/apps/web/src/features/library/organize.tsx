import type { Creation } from '@openhiggsfield/contracts';
import { annotateFiles, deleteForever, restoreFiles, trash } from '@openhiggsfield/studio-core';
import { Button, Dialog, Field } from '@openhiggsfield/ui';
import { useState } from 'react';
import { useLive } from '../../kit/live.ts';
import { Media } from '../../kit/results.tsx';

export const filename = (c: Creation) => c.title || c.prompt || c.modelName;

export function DetailsDialog({ items, collections, close, onSaved }: {
  items: Creation[]; collections: string[]; close: () => void; onSaved: () => void;
}) {
  const single = items.length === 1;
  const first = items[0]!;
  const mixed = items.some(row => (row.collection ?? '') !== (first.collection ?? ''));
  const [title, setTitle] = useState(first.title ?? '');
  const [description, describe] = useState(first.description ?? '');
  const [collection, collect] = useState(mixed ? '' : first.collection ?? '');
  const [busy, wait] = useState(false);
  const [error, report] = useState('');
  async function save() {
    wait(true);
    try {
      await annotateFiles(items.map(row => row.id), { collection, ...(single && { title, description }) });
      onSaved();
    } catch (e) { report((e as Error).message); wait(false); }
  }
  return <Dialog open title={single ? 'Edit details' : 'Set collection'} onClose={close} width={440}>
    <div className="stack">
      {single ? <>
        <Field label="Title"><input className="input" value={title} data-focus placeholder={first.prompt.slice(0, 80)} maxLength={140} onChange={e => setTitle(e.target.value)} /></Field>
        <Field label="Notes"><textarea className="input" rows={4} value={description} maxLength={2000} onChange={e => describe(e.target.value)} /></Field>
        <p className="small dim">The original prompt stays with the file.</p>
      </> : <p className="small dim">This replaces the collection on all {items.length} selected files.</p>}
      <Field label="Collection"><input className="input" value={collection} data-focus list="collection-names" maxLength={80}
        placeholder="Choose an existing name or type a new one" onChange={e => collect(e.target.value)} /></Field>
      <datalist id="collection-names">{collections.map(name => <option key={name} value={name} />)}</datalist>
      {error && <p role="alert">{error}</p>}
      <div className="row wrap between">
        <Button onClick={close}>Cancel</Button>
        <Button tone="lime" busy={busy} onClick={() => void save()}>
          {!collection.trim() && (first.collection || mixed) ? 'Remove from collection' : 'Save details'}
        </Button>
      </div>
    </div>
  </Dialog>;
}

export function TrashDialog({ close, onRestore }: { close: () => void; onRestore: () => void }) {
  const list = useLive(trash.items);
  const [confirm, choose] = useState<string>();
  const [error, report] = useState('');
  const [busy, wait] = useState(false);
  async function change(ids: string[], permanent = false) {
    wait(true);
    report('');
    try {
      if (permanent) await deleteForever(ids[0]!);
      else { await restoreFiles(ids); onRestore(); }
      choose(undefined);
    } catch (e) { report((e as Error).message); }
    finally { wait(false); }
  }
  return <Dialog open title="Trash" onClose={close} width={690}>
    <div className="stack">
      <p className="small dim">Files in Trash still use browser storage. Deleting forever removes the Library copy. Files used in saved projects stay available there.</p>
      {error && <p role="alert">{error}</p>}
      {list.length > 1 && <Button disabled={busy} onClick={() => void change(list.map(row => row.id))}>Restore all</Button>}
      {!list.length && <p>Trash is empty.</p>}
      {list.map(item => <div className="row wrap library-trash" key={item.id}>
        <div className="sequence-thumb"><Media creation={item} /></div>
        <div className="library-deleted">
          <div className="cut">{filename(item)}</div>
          <span className="small dim">{item.kind} · {new Date(item.deletedAt).toLocaleDateString()}</span>
        </div>
        {confirm === item.id ? <div className="stack">
          <p>This cannot be undone.</p>
          <div className="row wrap">
            <Button size="small" disabled={busy} onClick={() => choose(undefined)}>Cancel</Button>
            <Button size="small" busy={busy} onClick={() => void change([item.id], true)}>Confirm permanent deletion</Button>
          </div>
        </div> : <div className="row">
          <Button size="small" disabled={busy} onClick={() => void change([item.id])}>Restore</Button>
          <Button size="small" tone="plain" disabled={busy} onClick={() => choose(item.id)}>Delete forever</Button>
        </div>}
      </div>)}
    </div>
  </Dialog>;
}
