import { dub } from '@openhiggsfield/providers';
import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Field, Segments } from '@openhiggsfield/ui';
import { useRef, useState } from 'react';
import { MediaSlot } from '../../kit/media-pick.tsx';
import { type Media, save } from '../../kit/media.ts';
import { askForSource, contextOf, isOn } from '../../kit/studio.ts';

export function Translate() {
  const [clip, pick] = useState<Media>();
  const [target, choose] = useState('es');
  const [agreed, consent] = useState(false);
  const [busy, wait] = useState(false);
  const [status, tell] = useState('');
  const [voice, cache] = useState<Blob>();
  const [recording, select] = useState<Media>();
  const [mode, change] = useState('local');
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
      const file = await convert(clip.blob, 'dub', task.signal, tell, audio);
      task.signal.throwIfAborted();
      await addCreation(file, { kind: 'video', from: 'audio/translate', modelName: local ? 'Browser voiceover' : 'ElevenLabs Dubbing',
        prompt: clip.name + ' · ' + (local ? recording!.name : target) });
      tell('Saved to your video library.');
    } catch (e) { tell(task.signal.aborted ? 'Stopped.' : (e as Error).message + (local ? '' : ' Check ElevenLabs before repeating a paid submission.')); }
    finally { wait(false); }
  }
  return <div className="stack"><h2>Replace a soundtrack</h2>
    <fieldset disabled={busy} className="stack">
      <Segments label="Recording source" options={[['local','My recording'], ['paid','Paid translation']]} value={mode}
        onChange={value => { change(value); consent(false); tell(''); }} />
      <p className="dim small">{local ? 'Choose a clip and recording from this device or Library. The new audio starts at zero and ends with the clip. Both files stay here.' : 'ElevenLabs translates the speech and matches the speakers where permitted. The browser replaces the audio after translation.'}</p>
      <MediaSlot accept="video" label="Original clip" value={clip} onChange={m => { pick(m); cache(undefined); consent(false); }} />
      {local ? <MediaSlot accept="audio" label="New recording" value={recording} onChange={select} /> : <>
      <Field label="Dub into"><select className="input" value={target} onChange={e => { choose(e.target.value); cache(undefined); consent(false); }}>
        {Object.entries({ es: 'Spanish', en: 'English', fr: 'French', it: 'Italian', de: 'German', pt: 'Portuguese', hi: 'Hindi', ur: 'Urdu', ar: 'Arabic', ja: 'Japanese', zh: 'Chinese', ko: 'Korean' }).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select></Field>
      <label><input type="checkbox" checked={agreed} onChange={e => consent(e.target.checked)} /> I have permission from the speakers to dub this clip and authorize the ElevenLabs upload and charges.</label>
      </>}
    </fieldset>
    {local && busy ? <Button onClick={() => control.current?.abort()}>Stop export</Button> :
      <Button tone="lime" disabled={busy || !clip || (local ? !recording : !agreed)} onClick={() => void start()}>{local ? 'Replace audio locally' : voice ? 'Rebuild video locally' : 'Start paid dub'}</Button>}
    {!local && voice && <Button onClick={() => save(voice, 'dub.flac')}>Download voice track</Button>}
    <small role="status">{status}</small>
  </div>;
}
