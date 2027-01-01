/** ElevenLabs: speech, voice change, sound effects and music. Field names from elevenlabs.io/docs/api-reference. */
import { PlainError, type ModelSpec, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { call, callJson } from '../http.ts';

const API = 'https://api.elevenlabs.io/v1'; const NAME = 'ElevenLabs';
const auth = (c: ProviderContext): Record<string, string> => (c.key ? { 'xi-api-key': c.key } : {});
const base = (id: string, name: string, about: string): ModelSpec => ({ id, provider: 'elevenlabs', name, maker: NAME, output: 'audio', about, promptRequired: true, extras: [], slots: {} });

export const elevenlabs: Provider = {
  id: 'elevenlabs', name: NAME, about: 'Natural voices, voice change, sound effects and music.', needs: 'key', local: false, inBrowser: true, keyPage: 'https://elevenlabs.io/app/settings/api-keys', makes: ['audio'],
  async models(c) {
    if (!c.key) throw new PlainError(`Add your ${NAME} key to see its voices.`);
    const [models, { voices }] = await Promise.all([callJson(NAME, `${API}/models`, c, { headers: auth(c) }), callJson(NAME, `${API}/voices`, c, { headers: auth(c) })]);
    const voice = voices.length ? { voice: { key: 'voice', values: voices.map((v: any) => v.voice_id), labels: Object.fromEntries(voices.map((v: any) => [v.voice_id, v.name])) } } : {};
    return [
      ...models.filter((m: any) => m.can_do_text_to_speech).map((m: any) => ({ ...base(`tts/${m.model_id}`, m.name, m.description ?? 'Text to speech'), promptKey: 'text', ...voice })),
      ...models.filter((m: any) => m.can_do_voice_conversion).map((m: any) => ({ ...base(`sts/${m.model_id}`, `${m.name} voice change`, 'Says the same words in another voice.'), promptRequired: false, ...voice, slots: { audio: { key: 'audio', accept: 'audio', max: 1, required: true, list: false } } })),
      { ...base('sound', 'Sound effects', 'Any sound you can describe.'), promptKey: 'text', duration: { key: 'duration_seconds', values: ['1', '2', '3', '5', '8', '10', '15', '22'], numeric: true } },
      { ...base('music', 'Music', 'A piece of music from a description.'), promptKey: 'prompt', duration: { key: 'music_length_ms', values: ['15', '30', '60', '120'], initial: '30', numeric: true } },
    ];
  },
  async generate({ model, prompt, voice, duration, audio }, c) {
    c.onStatus?.('Generating'); const [job, id] = model.id.split('/'); const speaker = encodeURIComponent(voice ?? model.voice?.values[0] ?? ''); const send = { headers: { ...auth(c), accept: 'audio/mpeg' }, paid: true, patient: true };
    let response: Response;
    if (job === 'tts') response = await call(NAME, `${API}/text-to-speech/${speaker}`, c, { ...send, json: { text: prompt.trim(), model_id: id } });
    else if (job === 'sts') { if (!audio) throw new PlainError('Add a recording first.'); const form = new FormData(); form.append('audio', audio.blob, audio.name ?? 'voice.mp3'); form.append('model_id', id!); response = await call(NAME, `${API}/speech-to-speech/${speaker}`, c, { ...send, body: form }); }
    else if (job === 'sound') response = await call(NAME, `${API}/sound-generation`, c, { ...send, json: { text: prompt.trim(), ...(duration ? { duration_seconds: Number(duration) } : {}) } });
    else response = await call(NAME, `${API}/music`, c, { ...send, json: { prompt: prompt.trim(), music_length_ms: Number(duration ?? 30) * 1000 } });
    return [{ kind: 'audio', blob: new Blob([await response.arrayBuffer()], { type: 'audio/mpeg' }) }];
  },
};
