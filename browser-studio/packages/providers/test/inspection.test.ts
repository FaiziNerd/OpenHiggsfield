import { describe, expect, it } from 'vitest';
import type { ProviderContext } from '@openhiggsfield/contracts';
import { inspectComputer, inspectWorkflow, LOCAL_MODELS } from '../src/index.ts';

const source = (fetch: typeof globalThis.fetch): ProviderContext => ({ key: '', url: 'http://localhost:8188/', fetch });
const model = LOCAL_MODELS.find(m => m.id === 'z-image')!;
describe('read-only ComfyUI checks', () => {
  it('lists the default graph for every workflow offline without claiming installation', async () => {
    for (const item of LOCAL_MODELS) {
      const report = await inspectWorkflow(item);
      expect(report.nodes).toBeGreaterThan(0);
      expect(report.files.length, item.id).toBeGreaterThan(0);
      expect(report.files.every(file => file.status === 'unknown')).toBe(true);
    }
  });
  it('resolves files, installation directories and licence pages from the bundled manifest', async () => {
    const { files } = await inspectWorkflow(model);
    expect(files.find(f => f.name === 'ae.safetensors')?.source).toMatchObject({ folder: 'vae', license: 'Apache-2.0', page: expect.stringMatching(/^https:/) });
  });
  it('checks only node metadata, supports nested files in both formats, and reports absent files', async () => {
    const calls: [string, string][] = [];
    const report = await inspectWorkflow(model, source(async (input, init) => {
      const path = new URL(String(input)).pathname;
      calls.push([path, init!.method!]);
      const name = path.split('/').pop()!;
      return Response.json({ [name]: { input: { required: {
        vae_name: [['example/ae.safetensors']], unet_name: ['COMBO', { options: ['old.safetensors'] }],
        clip_name: ['COMBO', { options: ['nested\\qwen_3_4b_fp8_mixed.safetensors'] }]
      } } } });
    }));
    expect(calls.length).toBe(report.nodes);
    expect(calls.every(([path, method]) => method === 'GET' && path.startsWith('/object_info/'))).toBe(true);
    expect(report.unknown).toEqual([]);
    expect(report.files.filter(file => file.status === 'installed')).toHaveLength(2);
    expect(report.files.filter(file => file.status === 'missing').map(f => f.name)).toEqual(['z_image_turbo_int8_convrot.safetensors']);
  });
  it('distinguishes an unavailable loader from a confirmed missing file', async () => {
    const report = await inspectWorkflow(model, source(async () => Response.json({}, { status: 404 })));
    expect(report.unknown).toContain('VAELoader');
    expect(report.files.every(f => f.status === 'unknown')).toBe(true);
  });
  it('only reads device names and valid memory values from system stats', async () => {
    const result = await inspectComputer(source(async (url, init) => {
      expect(String(url)).toBe('http://localhost:8188/system_stats');
      expect(init?.method).toBe('GET');
      return Response.json({ devices: [{ name: 'GPU', vram_total: 500, vram_free: 20, private: true }, { vram_free: -1 }] });
    }));
    expect(result).toEqual([{ name: 'GPU', total: 500, free: 20 }, { name: 'Computer', total: undefined, free: undefined }]);
  });
  it('does not infer hardware when the endpoint returns an unrelated object', async () => {
    await expect(inspectComputer(source(async () => Response.json({})))).rejects.toThrow('device information');
  });
});
