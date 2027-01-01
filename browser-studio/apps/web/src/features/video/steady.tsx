import type { Strength } from '@openhiggsfield/on-device';
import { addCreation, sourceIds } from '@openhiggsfield/studio-core';
import { Button, LinkButton, Segments, toast } from '@openhiggsfield/ui';
import { Download } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CompareClips } from '../../kit/compare-clips.tsx';
import { lengthOfMedia } from '../../kit/duration.ts';
import { fileName, fromCreation, save, type Media } from '../../kit/media.ts';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { to } from '../../kit/router.ts';
import './steady.css';

const ABOUT: Record<Strength, string> = {
  light: 'Calms small tremors and crops up to 9% of the width.',
  standard: 'Smooths a handheld shot and crops up to 17% of the width.',
  strong: 'Smooths walking and bumps and crops up to 26% of the width.',
};
interface Result { url: string; blob: Blob; seconds: number; id?: string; calmer: number; crop: number }

/** What the reader needs to judge the trade: less shake, and how much edge it cost. */
export const summary = ({ before, after, zoom }: { before: number; after: number; zoom: number }) =>
  ({ calmer: Math.min(99, Math.max(0, Math.floor(100 * (1 - after / before)))), crop: Math.round(100 * (1 - 1 / zoom)) });

export function Steady({ query }: { query: URLSearchParams }) {
  const [clip, setClip] = useState<Media>();
  const [strength, choose] = useState<Strength>('standard');
  const [result, show] = useState<Result>();
  const [busy, report] = useState<{ words: string; at: number }>();
  const [error, fail] = useState('');
  const task = useRef<AbortController | null>(null);
  const linked = query.get('use') ?? query.get('video');
  useEffect(() => () => task.current?.abort(), []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => {
    if (!linked) return;
    let active = true;
    fail('');
    void fromCreation(linked).then(found => {
      if (active && found?.kind === 'video') return setClip(found);
      if (found) URL.revokeObjectURL(found.url);
      if (active) fail('That clip is not in this browser’s Library. Choose another.');
    }).catch(() => {
      if (active) fail('Could not read this clip from Library. Check browser storage or choose a local file.');
    });
    return () => { active = false; };
  }, [linked]);

  const pick = (next?: Media) => { setClip(next); show(undefined); fail(''); };
  async function start() {
    if (!clip || task.current) return;
    const job = task.current = new AbortController();
    report({ words: 'Opening your clip…', at: 0 }); fail('');
    try {
      const { steadyClip } = await import('@openhiggsfield/on-device');
      const made = await steadyClip(clip.blob, strength, job.signal, (at, words) => { if (!job.signal.aborted) report({ words, at }); });
      const seconds = await lengthOfMedia(made.blob, 'video');
      job.signal.throwIfAborted();
      let id: string | undefined;
      try {
        id = (await addCreation(made.blob, { kind: 'video', from: 'video', modelName: 'Steady', sourceIds: sourceIds(clip.assetId), prompt: 'Steady · ' + clip.name })).id;
      } catch { toast('Library storage is full or unavailable. Download your result now.', { bad: true }); }
      if (job.signal.aborted) return;
      show({ url: URL.createObjectURL(made.blob), blob: made.blob, seconds, id, ...summary(made) });
    } catch (e) {
      if (job.signal.aborted) toast('Stopped. Your clip is unchanged.');
      else fail((e as Error).message || 'Could not steady this clip. Try a shorter MP4.');
    } finally { task.current = null; report(undefined); }
  }

  return <div className="page page-narrow steady">
    <div className="page-head"><div>
      <h1 className="display page-title">Steady a shaky clip</h1>
      <p>Smooth out handheld movement in this browser. Your clip is not uploaded.</p>
    </div></div>
    <div className="steady-view" inert={!!busy}>
      {clip && result ? <CompareClips key={result.url} before={clip.url} after={result.url} duration={result.seconds} result="Steadied clip"/> :
        <MediaSlot accept="video" label="Add a shaky clip" hint="MP4, up to 60 seconds" value={clip} onChange={pick}/>}
    </div>
    {result && <p role="status"><strong>{result.calmer}% less shake</strong> · {result.crop ? result.crop + '% of the width cropped' : 'almost nothing cropped'}
      {result.id && ' · Saved to Library'}</p>}
    <fieldset className="steady-bar" disabled={!!busy}>
      <div className="stack">
        <Segments<Strength> label="Strength" value={strength} options={[['light', 'Light'], ['standard', 'Standard'], ['strong', 'Strong']]}
          onChange={next => { if (next !== strength) { choose(next); show(undefined); fail(''); } }}/>
        <small className="dim">{ABOUT[strength]}</small>
      </div>
      <span className="grow"/>
      {result ? <>
        <Button onClick={() => pick(undefined)}>Choose another clip</Button>
        {result.id && <LinkButton href={to('editor', { add: result.id })}>Open in Editing Room</LinkButton>}
        <Button tone="lime" onClick={() => save(result.blob, fileName('steady ' + clip!.name.replace(/\.\w+$/, ''), result.blob.type))}><Download size={15}/>Download</Button>
      </> : <Button tone="lime" disabled={!clip || !!busy} onClick={() => void start()}>Steady clip</Button>}
    </fieldset>
    {busy && <div className="steady-busy" role="status">
      <span>{busy.words}</span><progress aria-label="Progress" value={busy.at} max={1}/>
      <Button onClick={() => task.current?.abort()}>Stop</Button>
    </div>}
    {error && <p role="alert">{error}</p>}
    <p className="small dim">Pans and the original sound stay. Blur from a fast shake, and wobble within a single frame, cannot be undone. Short clips finish sooner.</p>
  </div>;
}
