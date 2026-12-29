import { Button, Field } from '@openhiggsfield/ui';
import { useEffect, useRef, useState } from 'react';
import { addClip, addCreation, edits, keep, newEdit } from '@openhiggsfield/studio-core';
import { lengthOfMedia } from '../../kit/duration.ts';
import { go } from '../../kit/router.ts';
import type { Media } from '../../kit/media.ts';
import type { Mode } from '../../kit/convert.ts';

export function VideoTools({ clip }: { clip?: Media }) {
  const [mode, choose] = useState<Mode>('60');
  const [status, tell] = useState('');
  const [working, busy] = useState(false);
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);
  async function openTimeline() {
    if (!clip) { go('editing-room', { tool: 'moments' }); return; }
    const task = control.current = new AbortController();
    busy(true);
    tell('Preparing an editable copy…');
    try {
      const full = await lengthOfMedia(clip.blob, 'video');
      const assetId = clip.assetId ?? await keep(clip.blob, clip.name);
      task.signal.throwIfAborted();
      const edit = addClip(newEdit(clip.name), { assetId, name: clip.name, kind: 'video', full, length: full });
      await edits.save(edit);
      task.signal.throwIfAborted();
      go('editor/' + edit.id, { tool: 'moments' });
    } catch (e) { tell(task.signal.aborted ? 'Stopped.' : (e as Error).message); }
    finally { busy(false); }
  }
  async function start() {
    if (!clip) return;
    const task = new AbortController();
    control.current = task;
    busy(true);
    try {
      const { convert } = await import('../../kit/convert.ts');
      const blob = await convert(clip.blob, mode, task.signal, tell);
      await addCreation(blob, { kind: 'video', from: 'video', modelName: 'Browser export', prompt: mode === 'hdr' ? '10-bit PQ · ' + clip.name : mode + ' fps · ' + clip.name });
      tell('Saved to your video library.');
    } catch (e) { tell(task.signal.aborted ? 'Stopped.' : (e as Error).message); }
    finally { busy(false); }
  }
  return <div className="panel stack">
    <Button disabled={working} onClick={() => void openTimeline()}>{clip ? 'Edit this clip on a timeline' : 'Edit a long video'}</Button>
    <small className="dim">Edit selected sections of a video up to ten minutes long. Keep the original sound and save as you work.</small>
    <Field label="Local video export">
      <select className="input" value={mode} disabled={working} onChange={e => choose(e.target.value as Mode)}>
        {['30','48','60'].map(f => <option key={f} value={f}>Smoother video · {f} fps</option>)}
        <option value="hdr">SDR to HDR · 10-bit PQ</option>
      </select>
    </Field>
    <p className="small dim">{mode === 'hdr' ? 'Maps Rec. 709 to BT.2020 PQ with 203 nit white. Use a 10-bit VP9 player. Lost highlights stay clipped.' : 'Motion interpolation estimates the frames between existing frames.'} Runs in this browser. Short clips work best.</p>
    {working ? <Button onClick={() => control.current?.abort()}>Stop export</Button> : <Button disabled={!clip} onClick={() => void start()}>Convert locally</Button>}
    <small role="status">{status}</small>
  </div>;
}

export { LipSync } from './lip-sync.tsx';
