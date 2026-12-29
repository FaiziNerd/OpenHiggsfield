/** Runs generations and keeps their results. A job that was accepted is written down first, so closing the page does not lose it. */
import { PlainError, type Creation, type GenerateRequest, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { addCreation, creations, keep, sourceIds } from './library.ts';
import { newId } from './store.ts';

const running = new Map<string, AbortController>();
export const isRunning = (id: string) => running.has(id);
/** Stops waiting. Work that the service already accepted may still be charged there. */
export const stop = (id: string) => running.get(id)?.abort(new DOMException('Stopped', 'AbortError'));
const words = (error: unknown) => (error instanceof PlainError ? error.message : error instanceof Error && error.name === 'AbortError' ? 'Stopped. If the service had already started, it may still charge for it.' : error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.');

async function follow(creation: Creation, provider: Provider, context: ProviderContext, work: (c: ProviderContext) => ReturnType<Provider['generate']>): Promise<Creation> {
  const control = new AbortController(); running.set(creation.id, control); let now = creation;
  const update = (patch: Partial<Creation>) => { now = { ...now, ...patch }; return creations.save(now).catch(() => {}); };
  try {
    const signal = context.signal ? AbortSignal.any([context.signal, control.signal]) : control.signal;
    signal.throwIfAborted();
    const results = await work({ ...context, signal, onStatus: (note) => {
      context.onStatus?.(note);
      void update({ status: 'running', note });
    }, onAccepted: (handle) => void update({ handle, status: 'running' }) });
    if (!results.length) throw new PlainError(`${provider.name} finished without a result.`);
    const [first, ...others] = results; const { handle: _done, note: _note, ...rest } = now; now = provider.id === 'imagineart' && _done?.id ? {...rest, generationId:_done.id} : rest;
    await update({ status: 'done', kind: first!.kind, assetId: await keep(first!.blob) });
    for (const other of others) await addCreation(other.blob, { ...rest, id: newId('made'), kind: other.kind, status: 'done', createdAt: Date.now() });
  } catch (error) {
    const again = Boolean(now.handle && ((error instanceof PlainError && error.name !== 'FinalError') ||
      (provider.id === 'imagineart' && (error instanceof Error && (error.name === 'AbortError' || error.message.includes('Too many ImagineArt requests')))))); await update({ status: 'failed', error: words(error), note: again ? 'resume' : '' });
  } finally { running.delete(creation.id); }
  return now;
}
/** Starts one generation. The returned promise ends when it is finished or failed; it never throws. */
export async function generate(request: GenerateRequest, provider: Provider, context: ProviderContext, from: string, id = newId('made')): Promise<Creation> {
  // Keep lineage in this browser. Strip the local IDs from every media slot.
  const assets: string[] = [];
  const clean = ({ assetId, ...media }: NonNullable<GenerateRequest['start']>) => {
    if (assetId) assets.push(assetId);
    return media;
  };
  const submission = { ...request };
  for (const slot of ['start', 'end', 'video', 'audio'] as const) {
    if (request[slot]) submission[slot] = clean(request[slot]);
  }
  if (request.references) submission.references = request.references.map(clean);
  const parents = sourceIds(...assets);
  const creation: Creation = {
    ...(parents.length ? { sourceIds: parents } : {}),
    id, kind: request.model.output, status: 'waiting', prompt: request.prompt, provider: provider.id,
    model: request.model.id, modelName: request.model.name, from, createdAt: Date.now(),
    ...(request.aspect ? { aspect: request.aspect } : {}),
    ...(request.seed !== undefined ? { seed: request.seed } : {}),
    ...(request.resolution ? { resolution: request.resolution } : {}),
    ...(request.duration ? { duration: request.duration } : {}),
    ...(request.voice ? { voice: request.voice } : {}),
  };
  await creations.save(creation).catch(() => {}); return follow(creation, provider, context, (c) => provider.generate(submission, c));
}
/** Collects a job from an earlier visit. */
export async function resume(creation: Creation, provider: Provider, context: ProviderContext): Promise<Creation> {
  if (running.has(creation.id)) return creation; if (!creation.handle || !provider.resume) { const failed: Creation = { ...creation, status: 'failed', error: 'The page was closed before the service accepted this job.' }; await creations.save(failed).catch(() => {}); return failed; }
  const { error: _error, ...clean } = creation; return follow({ ...clean, status: 'running', note: 'Checking' }, provider, context, (c) => provider.resume!(creation.handle!, c));
}
