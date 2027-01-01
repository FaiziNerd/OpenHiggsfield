import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ModelSpec, ProviderContext } from '@openhiggsfield/contracts';
import { call } from '../src/http.ts';
import { delay } from '../src/line.ts';
import { providerById } from '../src/index.ts';

const busy = (headers: Record<string, string> = {}, body = '{"detail":"Request was throttled."}') => new Response(body, { status: 429, headers });
const ok = (value: unknown = {}) => new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });
let account = 0;
/** Each test uses its own key, so it gets its own line. */
const context = (fetch: unknown, more: Partial<ProviderContext> = {}): ProviderContext => ({ key: `key-${++account}`, url: '', fetch: fetch as typeof globalThis.fetch, ...more });
const send = (c: ProviderContext, name = 'a') => call('Service', 'https://service.test/' + name, c, { json: { name }, paid: true, patient: true });
/** Keeps a rejection from being reported before the test looks at it. */
const settle = <T>(work: Promise<T>) => work.then(value => ({ value, error: undefined }), (error: Error & { maybeCharged?: boolean }) => ({ value: undefined, error }));

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') }); });
afterEach(() => { vi.useRealTimers(); });

describe('how long to wait', () => {
  it.each([
    ['seconds', { 'retry-after': '12' }, '', 12_000],
    ['a date', { 'retry-after': 'Thu, 01 Jan 2026 00:00:20 GMT' }, '', 20_000],
    ['a reset time in milliseconds', { 'x-ratelimit-reset': String(Date.UTC(2026, 0, 1) + 9000) }, '', 9000],
    ['a reset time in seconds', { 'x-ratelimit-reset': String(Date.UTC(2026, 0, 1) / 1000 + 9) }, '', 9000],
    ['the message', {}, 'Your rate limit resets in ~30s.', 30_000],
    ['a message in minutes', {}, 'Try again in 2 minutes', 120_000],
    ['never less than a second', { 'retry-after': '0' }, '', 1000],
    ['nothing useful', {}, 'Slow down', 5000],
  ])('reads %s', async (_name, headers, body, ms) => expect(await delay(busy(headers as Record<string, string>, body), 0)).toBe(ms));
  it('waits longer after each refusal without a hint', async () => {
    expect(await Promise.all([0, 1, 2, 3, 9].map(tries => delay(busy(), tries)))).toEqual([5000, 10_000, 20_000, 30_000, 30_000]);
  });
});

describe('a refused job', () => {
  it('is sent again with the same content once the service allows it', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(busy({ 'retry-after': '30' })).mockResolvedValueOnce(ok());
    const notes: string[] = [];
    const work = send(context(fetch, { onStatus: note => notes.push(note) }));
    await vi.advanceTimersByTimeAsync(29_900);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(notes.at(-1)).toContain('Trying again in 30 seconds');
    await vi.advanceTimersByTimeAsync(200);
    expect((await work).ok).toBe(true);
    expect(fetch.mock.calls[1]).toEqual(fetch.mock.calls[0]);
    expect(notes.at(-1)).toBe('Sending');
  });

  it('waits in one line with the rest of its batch, and each is accepted once', async () => {
    let next = 0; const accepted: string[] = []; let calls = 0;
    // One request every ten seconds.
    const fetch = vi.fn(async (url: string) => {
      calls++;
      if (Date.now() < next) return busy({ 'retry-after': String((next - Date.now()) / 1000) });
      next = Date.now() + 10_000; accepted.push(url.slice(-1)); return ok();
    });
    const c = context(fetch);
    const work = Promise.all(['a', 'b', 'c', 'd'].map(name => send(c, name)));
    await vi.advanceTimersByTimeAsync(60_000);
    await work;
    expect(accepted).toEqual(['a', 'b', 'c', 'd']);
    // Four first tries, then only the head of the line asks.
    expect(calls).toBeLessThanOrEqual(9);
  });

  it('lets the next one try while an accepted request is still working', async () => {
    let refuse = true; const answers: (() => void)[] = [];
    const fetch = vi.fn(async () => refuse ? busy({ 'retry-after': '5' }) : new Promise<Response>(resolve => answers.push(() => resolve(ok()))));
    const c = context(fetch);
    const work = Promise.all([send(c, 'a'), send(c, 'b')]);
    await vi.advanceTimersByTimeAsync(4000); refuse = false;
    await vi.advanceTimersByTimeAsync(1500); expect(answers).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(2000); expect(answers).toHaveLength(2);
    answers.forEach(answer => answer()); await work;
  });

  it('does not hold up another account', async () => {
    const one = settle(send(context(vi.fn(async () => busy({ 'retry-after': '60' })))));
    await vi.advanceTimersByTimeAsync(0);
    expect((await send(context(vi.fn(async () => ok())))).ok).toBe(true);
    await vi.advanceTimersByTimeAsync(11 * 60_000); expect((await one).error).toBeDefined();
  });

  it('stops at once, says it was not sent again, and frees the line', async () => {
    const stop = new AbortController();
    const fetch = vi.fn().mockResolvedValueOnce(busy({ 'retry-after': '30' })).mockResolvedValueOnce(busy({ 'retry-after': '30' })).mockImplementation(async () => ok());
    const c = context(fetch);
    const first = settle(send({ ...c, signal: stop.signal }, 'a')); const second = send(c, 'b');
    await vi.advanceTimersByTimeAsync(1000); stop.abort();
    const { error } = await first;
    expect(error?.message).toContain('not sent again'); expect(error?.maybeCharged).toBeFalsy();
    await vi.advanceTimersByTimeAsync(30_000);
    expect((await second).ok).toBe(true); expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('is not sent after the source was disconnected', async () => {
    let connected = true;
    const fetch = vi.fn(async () => busy({ 'retry-after': '10' }));
    const work = settle(send(context(fetch, { connected: () => connected })));
    await vi.advanceTimersByTimeAsync(1000); connected = false;
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await work).error?.message).toContain('was not sent'); expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('gives up at once when the limit lasts for hours', async () => {
    const fetch = vi.fn(async () => busy({ 'retry-after': '7200' }));
    const { error } = await settle(send(context(fetch)));
    expect(error?.message).toContain('not charged'); expect(error?.maybeCharged).toBeFalsy(); expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('gives up after ten minutes without progress', async () => {
    const work = settle(send(context(vi.fn(async () => busy()))));
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect((await work).error?.message).toContain('Request was throttled');
  });
});

describe('any other trouble', () => {
  it.each([
    ['a lost connection', async () => { throw new TypeError('network'); }, true],
    ['a server error', async () => new Response('{}', { status: 503, headers: { 'retry-after': '1' } }), true],
    ['a refused key', async () => new Response('{}', { status: 401 }), false],
  ])('never sends again after %s', async (_name, answer, unclear) => {
    const fetch = vi.fn(answer);
    const work = settle(send(context(fetch)));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(Boolean((await work).error?.maybeCharged)).toBe(unclear); expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('never sends again when the connection drops on the second try', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(busy({ 'retry-after': '1' })).mockRejectedValue(new TypeError('network'));
    const work = settle(send(context(fetch)));
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await work).error?.maybeCharged).toBe(true); expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('leaves requests alone that did not ask to wait', async () => {
    const fetch = vi.fn(async () => busy());
    const { error } = await settle(call('Service', 'https://service.test', context(fetch)));
    expect(error?.message).toContain('throttled'); expect(fetch).toHaveBeenCalledTimes(1);
  });
});

it('makes every picture of a fal batch when only one is taken at a time', async () => {
  vi.useRealTimers();
  let refusals = 3; const jobs: string[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') { if (refusals-- > 0) return busy(); jobs.push('j'); const root = `https://queue.fal.run/m/requests/${jobs.length}`; return ok({ request_id: String(jobs.length), status_url: root + '/status', response_url: root }); }
    if (url.includes('/status')) return ok({ status: 'COMPLETED' });
    if (url.includes('/requests/')) return ok({ images: [{ url: 'https://v3.fal.media/a.png' }] });
    return new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } });
  });
  const model: ModelSpec = { id: 'm', provider: 'fal', name: 'M', maker: 'M', about: '', output: 'image', promptKey: 'prompt', promptRequired: true, extras: [], slots: {} };
  const c = context(fetch, { pause: 0 });
  const made = await Promise.all([1, 2, 3, 4].map(() => providerById('fal')!.generate({ model, prompt: 'x' }, c)));
  expect(made.every(files => files.length === 1)).toBe(true); expect(jobs).toHaveLength(4);
});
