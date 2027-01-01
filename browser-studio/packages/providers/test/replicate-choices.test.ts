import { describe, expect, it, vi } from 'vitest';
import type { ModelSpec, ProviderContext } from '@openhiggsfield/contracts';
import { providerById } from '../src/index.ts';

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
const context = (fetch: typeof globalThis.fetch): ProviderContext => ({ key: 'test-key', url: '', pause: 0, fetch });

describe('Replicate settings', () => {
  it('reads choices that the schema keeps next to the input', async () => {
    const choice = (name: string, initial: unknown) => ({ allOf: [{ $ref: `#/components/schemas/${name}` }], default: initial });
    const schemas = {
      Input: { required: ['prompt'], properties: { prompt: { type: 'string' }, aspect_ratio: choice('aspect_ratio', '1:1'), duration: choice('duration', 5), output_format: choice('output_format', 'webp') } },
      aspect_ratio: { type: 'string', enum: ['1:1', '16:9'] }, duration: { type: 'integer', enum: [5, 10] }, output_format: { type: 'string', enum: ['webp', 'png'] },
    };
    const fetch = vi.fn(async () => json({ latest_version: { id: 'v1', openapi_schema: { components: { schemas } } } }));
    const model: ModelSpec = { id: 'a/b', provider: 'replicate', name: 'b', maker: 'a', output: 'video', about: '', promptRequired: false, extras: [], slots: {} };
    const spec = await providerById('replicate')!.describe!(model, context(fetch as any));
    expect(spec.aspect).toEqual({ key: 'aspect_ratio', values: ['1:1', '16:9'], initial: '1:1' });
    expect(spec.duration).toEqual({ key: 'duration', values: ['5', '10'], initial: '5', numeric: true });
    expect(spec.extras).toEqual([{ key: 'output_format', values: ['webp', 'png'], initial: 'webp', label: 'Output format' }]);
  });
});
