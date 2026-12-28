import { asset, creations, elements, newId, sources, type ToolArgs } from '@openhiggsfield/studio-core';
import { missing, providerById } from '@openhiggsfield/providers';
import { confirmStep } from './approval.tsx';
import { settle } from './draft.ts';
import { describeElements, elementPictures, mentioned } from './mentions.ts';
import { describe, fit, isOn, modelLists, modelsOf, run, talkers } from './studio.ts';

export function connectedModels() {
  const media = Object.values(modelLists.get()).filter((l) => l.state === 'ready').flatMap((l) => l.models).filter((m) => isOn(m.provider));
  const text = talkers().flatMap((p) => {
    const list = modelLists.get()[p.id]; if (list?.state !== 'ready') return [];
    const selected = sources.get()[p.id]?.chat || p.chatModel;
    return (list.text ?? (selected ? [selected] : [])).map((id) => ({ id, name: p.name, provider: p.id, kind: 'text' }));
  });
  return [...media.map(({ id, name, provider, output }) => ({ id, name, provider, kind: output })), ...text];
}

/** Prepare exactly one generation, then ask about that model and prompt. */
export async function makeMedia(caller: 'MCP' | 'Agent', kind: 'image' | 'video', a: ToolArgs, signal: AbortSignal, expires = Infinity) {
  const from = a.from ? creations.find(a.from) : undefined;
  const blob = from?.kind === 'image' ? await asset(from.assetId) : undefined;
  if (a.from && !blob) throw new Error('That picture is missing.');
  const candidates = modelsOf(kind).filter((m) => isOn(m.provider) && modelLists.get()[m.provider]?.state === 'ready' && (!a.provider || a.provider === m.provider));
  const pick = candidates.find((m) => {
    if (a.model && a.model !== m.id && a.model.toLowerCase() !== m.name.toLowerCase()) return false;
    const s = m.slots; return m.partial || (!s.video?.required && !s.audio?.required && !s.end?.required && (blob ? s.references || s.start : !s.references?.required && !s.start?.required));
  });
  if (!pick) throw new Error('No connected model can do that. Check Sources.');
  const source = providerById(pick.provider);
  if (source?.needs === 'key' && !source.inBrowser) throw new Error('Choose a source that can use its key in the browser.');
  const account = sources.get()[pick.provider];
  const model = await describe(pick).catch(() => { throw new Error('Could not read the model settings. Check Sources.'); });
  const used = mentioned(a.prompt ?? '', elements.items.get()); const refs = [...(blob ? [{ blob }] : []), ...(await elementPictures(used, model.slots.references?.max ?? 0))];
  const request = fit({ model, prompt: describeElements(a.prompt ?? '', used),
    ...(model.aspect ? { aspect: settle(a.aspect ?? '16:9', model.aspect) } : {}),
    ...(model.duration ? { duration: settle(String(a.seconds ?? 5), model.duration) } : {}),
    ...(model.resolution ? { resolution: settle('', model.resolution) } : {}),
    ...(refs.length ? (kind === 'video' ? { start: refs[0]! } : { references: refs }) : {}) });
  const lack = missing(request); if (lack) throw new Error(lack);
  const words = [`Make one ${kind} with ${model.name} (${model.provider})?`, [request.aspect, request.duration && request.duration + ' s', refs.length ? 'Includes pictures' : ''].filter(Boolean).join(' · '), request.prompt].join('\n');
  if (!await confirmStep(caller, words, signal)) throw new Error('Declined. No generation started.');
  signal.throwIfAborted();
  if (Date.now() >= expires) throw new Error('The request expired.');
  if (account !== sources.get()[pick.provider]) throw new Error('The source changed. Check Sources.');
  const jobId = newId('made'); const done = run(request, caller.toLowerCase(), { id: jobId, signal });
  if (!done) throw new Error('Could not start. Check Sources.');
  return { jobId, done };
}
