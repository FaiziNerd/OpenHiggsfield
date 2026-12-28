import type { ProviderContext } from '@openhiggsfield/contracts';
import { callJson, FinalError, poll } from '../http.ts';

const root = 'https://api.elevenlabs.io/v1/dubbing/project';
export async function dub(c: ProviderContext, media: Blob, target: string) {
  if (!c.key || !/^[a-z]{2,3}$/.test(target)) throw Error('Connect ElevenLabs and select a language.');
  const body = new FormData();
  body.append('file', media, 'clip.' + (media.type.includes('webm') ? 'webm' : 'mp4'));
  body.append('target_language', target);
  body.append('model_id', 'dubbing_v2.5');
  const headers = { 'xi-api-key': c.key };
  const project = await callJson('ElevenLabs', root, c, { body, headers, paid: true });
  const id = project.project_id;
  const language = project.language_ids?.[0];
  if (![id, language].every(v => typeof v === 'string' && /^[a-zA-Z0-9_-]+$/.test(v))) throw Error('No dubbing target returned. Check ElevenLabs before submitting again.');
  c.onStatus?.('Dubbing · ' + id);
  const result = await poll('ElevenLabs', c, 5, async () => {
    const job = await callJson('ElevenLabs', root + '/' + id + '/language/' + language, c, { headers });
    if (job.status === 'failed') throw new FinalError('Dubbing failed. Check project ' + id + ' at ElevenLabs.');
    return job.status === 'completed' ? job : undefined;
  }, 120);
  const address = new URL(result.outputs?.lossless_audio);
  if (address.protocol !== 'https:' || !/(^|\.)(storage\.googleapis\.com|elevenlabs\.io)$/.test(address.hostname)) throw Error('Unrecognized audio host. Collect your dub at ElevenLabs.');
  const response = await (c.fetch ?? fetch)(address, { signal: c.signal, redirect: 'error', credentials: 'omit' });
  if (!response.ok) throw Error('The audio link expired. Collect your dub at ElevenLabs.');
  return response.blob();
}
