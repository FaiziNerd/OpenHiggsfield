import { describe, expect, it, vi } from 'vitest';
import type { ModelSpec, ProviderContext } from '@openhiggsfield/contracts';
import { providerById } from '../src/index.ts';

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const context = (fetch: typeof globalThis.fetch): ProviderContext => ({ key: 'test-key', url: '', pause: 0, fetch });

describe('Replicate jobs', () => {
  const model: ModelSpec = { id: 'a/b', provider: 'replicate', name: 'b', maker: 'a', output: 'image', about: '', promptKey: 'prompt', promptRequired: true, extras: [], slots: {} };
  const api = 'http://127.0.0.1:4747/api/replicate';
  const service = (first: () => Response) => {
    const posts: [string, unknown][] = [];
    const fetch = vi.fn(async (input: any, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'POST') { posts.push([url, JSON.parse(String(init.body))]); return url.endsWith('/models/a/b/predictions') ? first() : json({ id: 'p1' }, 201); }
      if (url === `${api}/models/a/b`) return json({ latest_version: { id: 'v1' } });
      if (url === `${api}/predictions/p1`) return json({ status: 'succeeded', output: ['https://replicate.delivery/a.png'] });
      return new Response(new Blob(['x'], { type: 'image/png' }));
    });
    return { posts, run: () => providerById('replicate')!.generate({ model, prompt: 'a boat' }, context(fetch as any)) };
  };
  const input = { prompt: 'a boat' };
  it('runs an official model by name', async () => {
    const { posts, run } = service(() => json({ id: 'p1' }, 201));
    expect(await run()).toHaveLength(1);
    expect(posts).toEqual([[`${api}/models/a/b/predictions`, { input }]]);
  });
  it('runs a community model by its latest version', async () => {
    const { posts, run } = service(() => json({ detail: 'The requested resource could not be found.' }, 404));
    expect(await run()).toHaveLength(1);
    expect(posts).toEqual([[`${api}/models/a/b/predictions`, { input }], [`${api}/predictions`, { version: 'v1', input }]]);
  });
  it('never sends a second job when the first may have started', async () => {
    const { posts, run } = service(() => json({}, 502));
    await expect(run()).rejects.toMatchObject({ maybeCharged: true });
    expect(posts).toHaveLength(1);
  });
});
