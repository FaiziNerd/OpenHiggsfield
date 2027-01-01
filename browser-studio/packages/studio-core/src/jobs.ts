/** Runs generations and keeps their results. A job that was accepted is written down first, so closing the page does not lose it. */
import { PlainError, type Creation, type GenerateRequest, type MediaResult, type Provider, type ProviderContext } from '@openhiggsfield/contracts';
import { creations, savedCreation, saveResults, showSaved, sourceIds, trouble } from './library.ts';
import { live, newId } from './store.ts';

const running = new Map<string, AbortController>();
export const isRunning = (id: string) => running.has(id);
/** Jobs that another open tab is working on. */
export const elsewhere = live<ReadonlySet<string>>(new Set());
/** True while this tab or another one works on the job, so it must not be started again. */
export const isBusy = (id: string) => running.has(id) || elsewhere.get().has(id);
/** Stops waiting. Work that the service already accepted may still be charged there. */
export const stop = (id: string) => running.get(id)?.abort(new DOMException('Stopped', 'AbortError'));
const words = (error: unknown) => (error instanceof PlainError ? error.message : error instanceof Error && error.name === 'AbortError' ? 'Stopped. If the service had already started, it may still charge for it.' : error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.');

/** Finished files this browser could not save yet. Collecting them again needs no second request to the service. */
const unsaved = new Map<string, MediaResult[]>();
// Let go of the files when their job is removed from the library.
creations.items.subscribe(() => { for (const id of unsaved.keys()) if (!creations.find(id)) unsaved.delete(id); });

/** One tab at a time works on a job. The browser frees it when that tab finishes or closes. */
async function alone<T>(id: string, work: () => Promise<T>, taken?: () => void): Promise<T> {
  const locks = globalThis.navigator?.locks;
  const name = 'openhiggsfield.job.' + id;
  let started = false;
  const run = () => { started = true; return work(); };
  if (!locks) return run();
  try {
    let free = true;
    const result = await locks.request(name, { ifAvailable: true }, lock => lock ? run() : void (free = false));
    if (free) return result as T;
    taken?.();
    return await locks.request(name, run) as T;
  } catch (error) {
    // Some embedded pages refuse locks. The job still has to run there.
    if (started) throw error;
    return run();
  }
}

async function follow(creation: Creation, provider: Provider, context: ProviderContext, work: (c: ProviderContext) => ReturnType<Provider['generate']>): Promise<Creation> {
  const control = running.get(creation.id) ?? new AbortController();
  running.set(creation.id, control);
  let now = creation;
  let collecting = true;
  const update = (patch: Partial<Creation>) => {
    if (!collecting) return;
    now = { ...now, ...patch };
    // Status callbacks cannot pause the provider. Keep collecting the result
    // if this update fails, and warn that closing the tab could lose the job.
    void creations.save(now).catch(() => {
      trouble.set('Could not save job progress. Keep this tab open and check browser storage.');
    });
  };
  try {
    const signal = context.signal ? AbortSignal.any([context.signal, control.signal]) : control.signal;
    // Never launch a new request if its waiting record cannot be stored.
    await creations.save(creation);
    signal.throwIfAborted();
    const results = await work({ ...context, signal, onStatus: (note) => {
      context.onStatus?.(note);
      update({ status: 'running', note });
    }, onAccepted: (handle) => {
      update({ handle, status: 'running' });
      context.onAccepted?.(handle);
    } });
    collecting = false;
    if (!results.length) throw new PlainError(`${provider.name} finished without a result.`);
    if (provider.id === 'imagineart' && now.handle?.id) now = { ...now, generationId: now.handle.id };
    if (results.every(result => result.blob?.size)) unsaved.set(creation.id, results);
    const saved = await saveResults(now, results);
    unsaved.delete(creation.id);
    return saved;
  } catch (error) {
    collecting = false;
    const again = unsaved.has(creation.id) ||
      now.handle && provider.resume && !(error instanceof Error && error.name === 'FinalError');
    now = { ...now, status:'failed', error:words(error), note:again ? 'resume' : '' };
    await creations.save(now).catch(() => {
      trouble.set('Could not save the failed job. Check the source and browser storage before trying again.');
    });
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
  for (const slot of ['start', 'end', 'video', 'audio', 'mask'] as const) {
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
  running.set(id, new AbortController());
  return alone(id, () => follow(creation, provider, context, (c) => provider.generate(submission, c)));
}
/** Collects a job from an earlier visit. Waits first when another tab is still working on it. */
export async function resume(creation: Creation, provider: Provider, context: ProviderContext): Promise<Creation> {
  if (isBusy(creation.id) || creation.status === 'done') return creation;
  running.set(creation.id, new AbortController());
  const here = () => elsewhere.set(ids => new Set([...ids].filter(id => id !== creation.id)));
  let waited = false;
  try {
    return await alone(creation.id, async () => {
      // The other tab may have saved a job number since this one read the entry.
      const saved = await savedCreation(creation.id, creation);
      // Another tab finished it, or removed it or ended it with an error while this one waited.
      if (saved?.status === 'done' || waited && (!saved || saved.status === 'failed')) {
        await showSaved(creation.id);
        return saved ?? creation;
      }
      here();
      return collect(saved ?? creation, provider, context);
    }, () => {
      waited = true;
      running.delete(creation.id);
      elsewhere.set(ids => new Set(ids).add(creation.id));
    });
  } finally {
    running.delete(creation.id);
    here();
  }
}
async function collect(creation: Creation, provider: Provider, context: ProviderContext): Promise<Creation> {
  const { error: _error, ...clean } = creation;
  const waiting = unsaved.get(creation.id);
  if (waiting) return follow({ ...clean, status: 'running', note: 'Saving' }, provider, context, async () => waiting);
  if (!creation.handle || !provider.resume) {
    const failed: Creation = { ...creation, status:'failed', note:'',
      error: creation.note === 'resume' ? 'The page was closed before this result could be saved. Check the source before starting another job.'
        : 'This browser cannot collect the previous request. Check the source before starting another job.' };
    await creations.save(failed).catch(() => trouble.set('Could not update the job. Check browser storage.'));
    return failed;
  }
  return follow({ ...clean, status: 'running', note: 'Checking' }, provider, context, (c) => provider.resume!(creation.handle!, c));
}
