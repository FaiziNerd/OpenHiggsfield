import { describe, expect, it, vi } from 'vitest';
import type { ProviderContext } from '@openhiggsfield/contracts';
import { providerById } from '../src/index.ts';

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const context = (fetch: typeof globalThis.fetch): ProviderContext => ({ key: 'test-key', url: '', pause: 0, fetch });

describe('fal', () => {
  const listing = (second: () => Response) => vi.fn(async (input: any) => {
    const query = new URL(String(input)).searchParams;
    if (query.get('category') !== 'text-to-image') return json({ models: [], has_more: false, next_cursor: null });
    if (query.get('cursor') === 'page+2') return second();
    return json({ models: [{ endpoint_id: 'fal-ai/first', metadata: { category: 'text-to-image' } }], has_more: true, next_cursor: 'page+2' });
  });
  const last = () => json({ models: [{ endpoint_id: 'fal-ai/last', metadata: { category: 'text-to-image' } }], has_more: false, next_cursor: null });
  const ids = async (fetch: unknown) => (await providerById('fal')!.models(context(fetch as any))).map((m) => m.id);
  it('lists the models of every page', async () => expect(await ids(listing(last))).toEqual(['fal-ai/first', 'fal-ai/last']));
  it('asks again when the list is read too fast', async () => {
    const refused = new Set<string>(); const answer = listing(last);
    const fetch = async (input: any) => refused.has(String(input)) ? answer(input) : (refused.add(String(input)), json({ message: 'Rate limit exceeded' }, 429));
    expect(await ids(fetch)).toEqual(['fal-ai/first', 'fal-ai/last']);
  });
  it('keeps the first page when a later one never arrives', async () => expect(await ids(listing(() => json({}, 500)))).toEqual(['fal-ai/first']));
});
