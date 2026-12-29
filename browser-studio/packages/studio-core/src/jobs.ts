/** Runs generations and keeps their results. A job that was accepted is written down first, so closing the page does not lose it. */
import { PlainError, type Creation, type GenerateRequest, type MediaResult, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { creations, forget, keep, sourceIds } from './library.ts';
import { newId } from './store.ts';

const running = new Map<string, AbortController>();
export const isRunning = (id: string) => running.has(id);
/** Stops waiting. Work that the service already accepted may still be charged there. */
export const stop = (id: string) => running.get(id)?.abort(new DOMException('Stopped', 'AbortError'));
const words = (error: unknown) => (error instanceof PlainError ? error.message : error instanceof Error && error.name === 'AbortError' ? 'Stopped. If the service had already started, it may still charge for it.' : error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.');

/** Finished files this browser could not save yet. Collecting them again needs no second request to the service. */
const unsaved = new Map<string, MediaResult[]>();

/** Saves every file of a job, or none of them, so collecting the job again never leaves a second copy. */
async function saveResults(creation: Creation, results: MediaResult[]): Promise<Creation> {
  const saved: Creation[] = [];
  try {
    for (const { kind, blob } of results) {
      const own = saved.length ? { id: newId('made'), createdAt: Date.now() } : {};
      const item: Creation = { ...creation, ...own, status: 'done', kind, assetId: await keep(blob) };
      saved.push(item);
      if (item.id !== creation.id) await creations.save(item);
    }
  } catch (error) {
    for (const item of saved) {
      if (item.id !== creation.id) await creations.remove(item.id).catch(() => {});
      await forget(item.assetId);
    }
    throw error;
  }
  return saved[0]!;
}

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
    unsaved.set(creation.id, results);
    // The handle is the only way back to a paid job, so it stays until the files are really here.
    const { handle: _done, note: _note, ...rest } = now;
    now = await saveResults(rest, results);
    unsaved.delete(creation.id);
    await update({});
  } catch (error) {
    const over = error instanceof Error && (error.name === 'FinalError' || error.name === 'AbortError');
    const again = unsaved.has(creation.id) || Boolean(now.handle && !over);
    await update({ status: 'failed', error: words(error), note: again ? 'resume' : '' });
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
  if (running.has(creation.id)) return creation;
  const { error: _error, ...clean } = creation;
  const waiting = unsaved.get(creation.id);
  if (waiting) return follow({ ...clean, status: 'running', note: 'Saving' }, provider, context, async () => waiting);
  if (!creation.handle || !provider.resume) {
    const error = creation.note === 'resume' ? 'The page was closed before this result could be saved.' : 'The page was closed before the service accepted this job.';
    const failed: Creation = { ...creation, status: 'failed', error, note: '' };
    await creations.save(failed).catch(() => {});
    return failed;
  }
  return follow({ ...clean, status: 'running', note: 'Checking' }, provider, context, (c) => provider.resume!(creation.handle!, c));
}
