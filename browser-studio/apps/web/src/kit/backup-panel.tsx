/** Save everything in this browser to one file, bring it back, and ask the browser to keep it. */
import { createBackup, protectStorage, readBackup, storageHealth, type BackupSummary, type Restored, type RestoreMode, type StorageHealth } from '@openhiggsfield/studio-core';
import { Button } from '@openhiggsfield/ui';
import { DatabaseBackup, ShieldCheck, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { save } from './media.ts';

const LAST = 'openhiggsfield.backup.last';
const size = (bytes: number) => bytes < 1e6 ? Math.max(1, Math.round(bytes / 1e3)) + ' KB' : bytes < 1e9 ? (bytes / 1e6).toFixed(1) + ' MB' : (bytes / 1e9).toFixed(2) + ' GB';
const when = (time: number) => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const contents = (s: BackupSummary) => ([
  [s.files, 'Library file', 'Library files'], [s.projects, 'film project', 'film projects'], [s.edits, 'edit', 'edits'],
  [s.multitrack, 'multitrack project', 'multitrack projects'], [s.canvases, 'canvas', 'canvases'], [s.drafts, 'saved draft', 'saved drafts'],
] as const).filter(([count]) => count).map(([count, one, many]) => `${count} ${count === 1 ? one : many}`).join(', ') || 'settings only';
function lastBackup() {
  try { return Number(localStorage.getItem(LAST)) || 0; } catch { return 0; }
}
type Found = Awaited<ReturnType<typeof readBackup>>;

export function BackupPanel() {
  const [health, setHealth] = useState<StorageHealth>({});
  const [last, setLast] = useState(lastBackup);
  const [busy, setBusy] = useState('');
  const [problem, fail] = useState('');
  const [notice, tell] = useState('');
  const [found, setFound] = useState<Found>();
  const [replace, setReplace] = useState(false);
  const [restored, setRestored] = useState<Restored>();
  const input = useRef<HTMLInputElement>(null);
  const refresh = () => { void storageHealth().then(setHealth); };
  useEffect(refresh, []);

  async function run(doing: string, work: (progress: (done: number, total: number) => void) => Promise<void>) {
    if (busy) return;
    setBusy(doing); fail(''); tell('');
    try {
      await work((done, total) => setBusy(`${doing} ${total ? Math.floor(done * 100 / total) : 100}%`));
    } catch (error) { fail((error as Error).message || 'Something went wrong. Try again.'); }
    finally { setBusy(''); }
  }
  const backUp = () => run('Collecting your work…', async progress => {
    const { file, summary } = await createBackup(progress);
    save(file, `openhiggsfield-${new Date(summary.createdAt).toISOString().slice(0, 10)}.ohfbackup`);
    try { localStorage.setItem(LAST, String(summary.createdAt)); } catch { /* Not remembered, the download still works. */ }
    setLast(summary.createdAt);
    const left = summary.skipped.length ? ` Not included: ${summary.skipped.join('; ')}.` : '';
    tell(`Download started: ${contents(summary)} (${size(summary.bytes)}). Check that the file arrived before clearing anything.${left}`);
  });
  const open = (file: File) => run('Checking the backup…', async progress => {
    setFound(undefined); setRestored(undefined); setReplace(false);
    setFound(await readBackup(file, progress));
  });
  const restore = () => run('Restoring. Keep this tab open…', async () => {
    const mode: RestoreMode = replace ? 'replace' : 'add';
    setRestored(await found!.restore(mode));
    setFound(undefined);
    refresh();
  });
  const protect = () => run('Asking the browser…', async () => {
    const kept = await protectStorage();
    refresh();
    if (!kept) tell('The browser did not agree yet. It may after you bookmark or install the studio. Keep a backup either way.');
  });

  return <section className="panel stack" aria-labelledby="backup-title">
    <h2 id="backup-title"><DatabaseBackup aria-hidden/> Back up this studio</h2>
    <p className="dim">One file holds your Library, projects, edits, canvases, drafts and multitrack projects, so you can move to another browser or recover after site data is cleared. Save open work and close the Editing Room first.</p>
    <p className="small dim">The file is not encrypted and contains your original media and recordings. Provider keys are never included.</p>
    {health.persisted !== undefined && (health.persisted
      ? <p className="small row"><ShieldCheck aria-hidden size={16}/>The browser will not clear this data on its own.</p>
      : <div className="row wrap"><span className="small">The browser may clear this data when the device runs low on space.</span>
          <Button size="small" disabled={!!busy} onClick={() => void protect()}>Ask to keep it</Button></div>)}
    {health.usage !== undefined && <p className="small dim">{size(health.usage)} in use{health.quota ? ` of about ${size(health.quota)}` : ''}.</p>}
    <div className="row wrap">
      <Button tone="lime" disabled={!!busy} onClick={() => void backUp()}><DatabaseBackup size={15}/>Download backup</Button>
      <Button disabled={!!busy} onClick={() => input.current?.click()}><Upload size={15}/>Restore from a backup</Button>
      <input ref={input} hidden type="file" accept=".ohfbackup" aria-label="Studio backup file"
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void open(file); }}/>
      <span className="small dim">{last ? `Last downloaded here ${when(last)}.` : 'No backup downloaded from this browser yet.'}</span>
    </div>
    {found && <div className="stack">
      <p><strong>Backup from {when(found.summary.createdAt)}</strong> · {contents(found.summary)} · {size(found.summary.bytes)}</p>
      <label className="row small"><input type="checkbox" checked={replace} onChange={event => setReplace(event.target.checked)}/>
        Where both have the same item, use the backup’s version</label>
      <p className="small dim">{replace ? 'Newer changes here to those items will be overwritten. Nothing else is removed.' : 'Only missing items are added. Nothing here is changed or removed.'}</p>
      <div className="row wrap">
        <Button tone="lime" disabled={!!busy} onClick={() => void restore()}>Restore</Button>
        <Button disabled={!!busy} onClick={() => setFound(undefined)}>Cancel</Button>
      </div>
    </div>}
    {restored && <div className="stack" role="status">
      <p>Restored: {restored.added} added, {restored.replaced} replaced, {restored.kept} already here and left as they were. Reload to see everything.</p>
      <div className="row"><Button tone="lime" onClick={() => location.reload()}>Reload the studio</Button></div>
    </div>}
    {busy && <p role="status">{busy}</p>}
    {notice && <p role="status">{notice}</p>}
    {problem && <p role="alert">{problem}</p>}
  </section>;
}
