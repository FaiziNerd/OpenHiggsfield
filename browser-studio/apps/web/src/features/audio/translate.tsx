import type { MixSettings } from '@openhiggsfield/on-device';
import { dub } from '@openhiggsfield/providers';
import { addCreation, sourceIds } from '@openhiggsfield/studio-core';
import { Button, Field, Range, Segments } from '@openhiggsfield/ui';
import { useRef, useState } from 'react';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { type Media, save } from '../../kit/media.ts';
import { askForSource, contextOf, isOn } from '../../kit/studio.ts';

function MixControls({ value, change }: { value: MixSettings; change: (next: MixSettings) => void }) {
  const seconds = (key: 'start' | 'skip' | 'fade', label: string) =>
    <Field label={label}><input className="input" type="number" min="0" step=".01" inputMode="decimal"
      value={Number.isFinite(value[key]) ? value[key] : ''}
      onChange={e => change({ ...value, [key]: e.target.valueAsNumber })} /></Field>;
  const level = (key: 'original' | 'overlay' | 'depth', label: string) => {
    const percent = Math.round(value[key] * 100);
    return <Range label={label} min={0} max={key === 'depth' ? 100 : 150} value={percent} show={percent + '%'}
      onChange={n => change({ ...value, [key]: n / 100 })} />;
  };
  return <>
    <div className="mix-time">{seconds('start', 'Start at (s)')}{seconds('skip', 'Skip (s)')}{seconds('fade', 'Fade (s)')}</div>
    {level('original', 'Video volume')}{level('overlay', 'New audio volume')}
    <Field label="Automatically lower"><select className="input" value={value.lower}
      onChange={e => change({ ...value, lower: e.target.value as MixSettings['lower'] })}>
      <option value="overlay">New audio when the video plays sound</option>
      <option value="original">Video sound under new audio</option>
      <option value="none">Neither track</option>
    </select></Field>
    {value.lower !== 'none' && level('depth', 'Reduce by')}
  </>;
}

export function Translate({ effects = false }: { effects?: boolean }) {
  const [clip, pick] = useState<Media>();
  const [target, choose] = useState('es');
  const [agreed, consent] = useState(false);
  const [busy, wait] = useState(false);
  const [status, tell] = useState('');
  const [voice, cache] = useState<Blob>();
  const [recording, select] = useState<Media>();
  const [mode, change] = useState('local');
  const [settings, adjust] = useState<MixSettings>({
    start: 0, skip: 0, fade: .05, original: 1, overlay: .65, lower: 'overlay', depth: .7,
  });
  const local = mode === 'local';
  const control = useRef<AbortController | null>(null);
  async function start() {
    if (!clip) return;
    if (local ? !recording : !agreed) return;
    if (!local && !voice && !isOn('elevenlabs')) { askForSource('Connect ElevenLabs for video dubbing.'); return; }
    const task = new AbortController();
    control.current = task;
    wait(true);
    tell(local || voice ? 'Reading your clip' : 'Uploading to ElevenLabs');
    try {
      const audio = local ? recording!.blob : voice ?? await dub({ ...contextOf('elevenlabs'), onStatus: tell }, clip.blob, target);
      if (!local) cache(audio);
      const { convert } = await import('../../kit/convert.ts');
      const file = await convert(clip.blob, 'dub', task.signal, tell, audio, effects ? settings : undefined);
      task.signal.throwIfAborted();
      await addCreation(file, { kind: 'video', sourceIds: sourceIds(clip.assetId, local ? recording?.assetId : undefined), from: effects ? 'audio/sound' : 'audio/translate',
        modelName: effects ? 'Browser sound mix' : local ? 'Browser voiceover' : 'ElevenLabs Dubbing',
        prompt: clip.name + ' · ' + (local ? recording!.name : target) });
      tell('Saved to your video library.');
    } catch (e) { tell(task.signal.aborted ? 'Stopped.' : (e as Error).message + (local ? '' : ' Check ElevenLabs before repeating a paid submission.')); }
    finally { wait(false); }
  }
  return <div className="stack mix-form"><h2>{effects ? 'Mix a soundtrack' : 'Replace a soundtrack'}</h2>
    <fieldset disabled={busy} className="stack">
      {!effects && <Segments label="Recording source" options={[['local','My recording'], ['paid','Paid translation']]} value={mode}
        onChange={value => { change(value); consent(false); tell(''); }} />}
      <p className="dim small">{effects ? 'Layer a recording over the original sound. Set its start time in the video, skip the beginning of the recording or fade both edges.' : local ? 'Choose a clip and recording from this device or Library. The new audio starts at zero and ends with the clip. Both files stay here.' : 'ElevenLabs translates the speech and matches the speakers where permitted. The browser replaces the audio after translation.'}</p>
      <div className={local ? 'mix-files' : 'stack'}>
      <MediaSlot accept="video" label="Original clip" value={clip} onChange={m => { pick(m); cache(undefined); consent(false); }} />
      {local ? <MediaSlot accept="audio" label="New recording" value={recording} onChange={select} /> : <>
      <Field label="Dub into"><select className="input" value={target} onChange={e => { choose(e.target.value); cache(undefined); consent(false); }}>
        {Object.entries({ es: 'Spanish', en: 'English', fr: 'French', it: 'Italian', de: 'German', pt: 'Portuguese', hi: 'Hindi', ur: 'Urdu', ar: 'Arabic', ja: 'Japanese', zh: 'Chinese', ko: 'Korean' }).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select></Field>
      <label><input type="checkbox" checked={agreed} onChange={e => consent(e.target.checked)} /> I have permission from the speakers to dub this clip and authorize the ElevenLabs upload and charges.</label>
      </>}
      </div>
      {effects && <MixControls value={settings} change={value => { adjust(value); tell(''); }} />}
    </fieldset>
    {local && busy ? <Button onClick={() => control.current?.abort()}>Stop export</Button> :
      <Button tone="lime" disabled={busy || !clip || (local ? !recording : !agreed)} onClick={() => void start()}>{effects ? 'Mix audio locally' : local ? 'Replace audio locally' : voice ? 'Rebuild video locally' : 'Start paid dub'}</Button>}
    {!local && voice && <Button onClick={() => save(voice, 'dub.flac')}>Download voice track</Button>}
    <small role="status">{status}</small>
  </div>;
}
