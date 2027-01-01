import type { SourceFile, SourceNote } from '@openhiggsfield/studio-core';
import { Button, Dialog } from '@openhiggsfield/ui';
import { File, Image, Music, Video } from 'lucide-react';
import { useState } from 'react';
import './included-files.css';

export interface FileReview {
  files: SourceFile[];
  /** The archive leaves missing files out. Other project files cannot be saved without them. */
  skipsMissing?: boolean;
  save(): Promise<void>;
}
const icons = { image: Image, video: Video, audio: Music };
const kinds = { image: 'Picture', video: 'Video', audio: 'Sound' };
const words: Record<SourceNote, string> = {
  trimmed: 'Full original, including parts you trimmed',
  muted: 'Muted in this edit',
  hidden: 'On a hidden track',
  unused: 'Not used on the timeline',
  earlier: 'Not in a current shot',
};
export const sizeOf = (bytes: number) => bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1024 / 1024).toFixed(1) + ' MB';

/** Lists every original in an editable project file and saves it only after the person agrees. */
export function IncludedFiles({ review, onClose }: { review: FileReview; onClose: () => void }) {
  const { files, skipsMissing } = review;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const missing = files.filter(file => file.size === undefined).length;
  const sent = files.length - missing;
  const total = files.reduce((sum, file) => sum + (file.size ?? 0), 0);
  async function save() {
    setBusy(true);
    setError('');
    try { await review.save(); onClose(); }
    catch (e) { setError((e as Error)?.message || 'Could not save this project. Try again.'); setBusy(false); }
  }
  return <Dialog open title="Check included files" onClose={() => { if (!busy) onClose(); }}><div className="stack">
    {files.length ? <>
      <p>{sent} {sent === 1 ? 'original' : 'originals'} · {sizeOf(total)}. Anyone who gets this project can open these files in full.</p>
      <ul className="included-files" aria-label="Included files" tabIndex={0}>{files.map(file => {
        const Icon = file.kind ? icons[file.kind] : File;
        return <li key={file.id}><Icon size={16} aria-hidden />
          <div className="grow"><strong>{file.name || 'Untitled file'}</strong>
            <small>{[file.kind ? kinds[file.kind] : 'File', ...file.notes.map(note => words[note])].join(' · ')}</small></div>
          <span className="size small">{file.size === undefined ? 'Missing' : sizeOf(file.size)}</span></li>;
      })}</ul>
    </> : <p>This project has no pictures, clips or sounds. The file holds only its text and settings.</p>}
    {missing > 0 && <p role="alert">{skipsMissing ? 'Missing files will be left out of the archive.' : 'A source file is missing. Restore or replace it before sharing.'}</p>}
    {error && <p role="alert">{error}</p>}
    <div className="row wrap">
      <Button disabled={busy} onClick={onClose}>Cancel</Button>
      <Button data-focus tone="lime" busy={busy} disabled={missing > 0 && !skipsMissing} onClick={() => void save()}>Save project file</Button>
    </div>
  </div></Dialog>;
}
