import type { FlowNode } from '@openhiggsfield/contracts';
import { addCreation, asset, keep, type Value } from '@openhiggsfield/studio-core';
import { browserSpeech, providerById } from '@openhiggsfield/providers';
import { settle } from '../../kit/draft.ts';
import { cameraClip } from '../../kit/local.ts';
import { chat, isOn, modelsOf, run } from '../../kit/studio.ts';

export const modelKey = (m: { provider: string; id: string }) => m.provider + '/' + m.id;

/** One step may read only its incoming values and the settings on its own box. */
export async function work(node: FlowNode, inputs: Record<string, Value>, tell: (words: string) => void, signal: AbortSignal): Promise<Value | undefined> {
  const progress = (part: number, words: string) => {
    if (!signal.aborted) tell(part > 0 && part < 1 ? words + ' ' + Math.round(part * 100) + '%' : words);
  };
  const text = inputs.text?.port === 'text' ? inputs.text.text : '';
  const picture = inputs.image?.port === 'image' ? await asset(inputs.image.assetId) : undefined;
  const need = () => {
    if (!picture) throw Error('Connect a picture to this step.');
    return picture;
  };
  const image = async (blob: Blob): Promise<Value> => {
    signal.throwIfAborted();
    return { port: 'image', assetId: await keep(blob, node.type) };
  };
  signal.throwIfAborted();
  if (node.type === 'prompt') {
    if (!node.data.text?.trim()) throw Error('Enter the words you want to use.');
    return { port: 'text', text: node.data.text };
  }
  if (node.type === 'upload') {
    if (!node.data.assetId || !await asset(node.data.assetId)) throw Error('Add a picture to this step.');
    return { port: 'image', assetId: node.data.assetId };
  }
  if (node.type === 'note') return;
  if (node.type === 'write') {
    if (!text) throw Error('Connect a prompt to this step.');
    const reply = await chat([
      { role: 'system', content: 'Rewrite the text as one vivid prompt for an image or video model, at most 80 words. ' + (node.data.text ?? '') + ' Answer with the prompt only.' },
      { role: 'user', content: text }
    ], [], signal);
    return { port: 'text', text: reply.content.trim() };
  }
  if (node.type === 'cutout') return image(await (await import('@openhiggsfield/on-device')).cutOut(need(), { fine: node.data.what !== 'person', quick:node.data.what==='quick', onProgress: progress, signal }));
  if (node.type === 'enlarge') return image(await (await import('@openhiggsfield/on-device')).enlarge(need(), 2, progress));
  if (node.type === 'camera') {
    const blob = await cameraClip(need(), { move: node.data.move ?? 'dolly-in', seconds: 4 }, progress, signal);
    return { port: 'video', assetId: await keep(blob, 'camera') };
  }
  if (node.type === 'speech') {
    if (!text) throw Error('Connect a script to Make speech.');
    const made = await run({
      model: browserSpeech, prompt: text, voice: node.data.voice ?? 'af_heart',
      extras: { speed: node.data.speed ?? '1' }
    }, 'canvas', { signal, onStatus: tell });
    if (!made?.assetId || made.status !== 'done') throw Error(made?.error ?? 'Check the script and voice, then retry.');
    return { port: 'audio', assetId: made.assetId };
  }
  if (node.type === 'level') {
    const speech = inputs.audio?.port === 'audio' && await asset(inputs.audio.assetId);
    if (!speech) throw Error('Connect the output of Make speech.');
    tell('Adjusting level and fades');
    const { levelSpeech } = await import('@openhiggsfield/on-device');
    const db = Number(node.data.peak ?? '-3');
    const adjusted = await levelSpeech(speech, db);
    signal.throwIfAborted();
    const made = await addCreation(adjusted, { kind: 'audio', from: 'canvas', modelName: 'Voice level', prompt: 'Voiceover at ' + db + ' dB' });
    return { port: 'audio', assetId: made.assetId! };
  }
  if (node.type !== 'image' && node.type !== 'video') throw Error('Choose a supported step.');
  const kind = node.type;
  const compatible = modelsOf(kind).filter(m => !m.slots.video?.required && !m.slots.audio?.required &&
    (picture ? m.slots.references || m.slots.start : !m.slots.references?.required && !m.slots.start?.required));
  // A saved graph must never silently swap providers, especially when it would upload a file.
  const model = node.data.model ? compatible.find(m => modelKey(m) === node.data.model) :
    compatible.find(m => isOn(m.provider) && providerById(m.provider)?.local);
  if (!model) throw Error('Select a connected model that supports these inputs.');
  tell(model.name);
  const media = picture ? { blob: picture } : undefined;
  const made = await run({
    model, prompt: [text, node.data.text].filter(Boolean).join('\n'),
    ...(model.aspect ? { aspect: settle(node.data.aspect ?? '16:9', model.aspect) } : {}),
    ...(model.duration ? { duration: settle('5', model.duration) } : {}),
    ...(model.resolution ? { resolution: settle('', model.resolution) } : {}),
    ...(media ? (kind === 'video' ? { start: media } : { references: [media] }) : {})
  }, 'canvas', { signal, onStatus: tell });
  if (!made?.assetId || made.status !== 'done') throw Error(made?.error ?? 'Check the selected model and its inputs.');
  return { port: kind, assetId: made.assetId };
}
