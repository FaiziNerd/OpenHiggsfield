import { dub } from '@openhiggsfield/providers';
import { addCreation } from '@openhiggsfield/studio-core';
import { Button, Field } from '@openhiggsfield/ui';
import { useState } from 'react';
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
  async function start() {
    if (!clip) return;
    if (!voice && !isOn('elevenlabs')) { askForSource('Connect ElevenLabs for video dubbing.'); return; }
    wait(true);
    tell('Uploading to ElevenLabs');
    try {
      const audio = voice ?? await dub({ ...contextOf('elevenlabs'), onStatus: tell }, clip.blob, target);
      cache(audio);
      const { convert } = await import('../../kit/convert.ts');
      const file = await convert(clip.blob, 'dub', new AbortController().signal, tell, audio);
      await addCreation(file, { kind: 'video', from: 'audio/translate', modelName: 'ElevenLabs Dubbing', prompt: clip.name + ' · ' + target });
      tell('Saved to your video library.');
    } catch (e) { tell((e as Error).message + ' Check ElevenLabs before repeating a paid submission.'); }
    finally { wait(false); }
  }
  return <div className="stack"><h2>Translate a video</h2>
    <p className="dim small">ElevenLabs translates the speech and matches the speakers where permitted. The browser replaces the audio and preserves the original picture.</p>
    <fieldset disabled={busy} className="stack">
      <MediaSlot accept="video" label="Original clip" value={clip} onChange={m => { pick(m); cache(undefined); consent(false); }} />
      <Field label="Dub into"><select className="input" value={target} onChange={e => { choose(e.target.value); cache(undefined); consent(false); }}>
        {Object.entries({ es: 'Spanish', en: 'English', fr: 'French', it: 'Italian', de: 'German', pt: 'Portuguese', hi: 'Hindi', ur: 'Urdu', ar: 'Arabic', ja: 'Japanese', zh: 'Chinese', ko: 'Korean' }).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select></Field>
      <label><input type="checkbox" checked={agreed} onChange={e => consent(e.target.checked)} /> I have permission from the speakers to dub this clip and authorize the ElevenLabs upload and charges.</label>
    </fieldset>
    <Button tone="lime" disabled={busy || !clip || !agreed} onClick={() => void start()}>{voice ? 'Rebuild video locally' : 'Start paid dub'}</Button>
    {voice && <Button onClick={() => save(voice, 'dub.flac')}>Download voice track</Button>}
    <small role="status">{status}</small>
  </div>;
}
