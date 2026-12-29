// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { providerById } from '@openhiggsfield/providers';
import { sources } from '@openhiggsfield/studio-core';
import { previewImageEdit } from '../../kit/studio.ts';
import { adjust, fitSelection, initial, validateArea } from './region.ts';
afterEach(() => { sources.set({}); vi.restoreAllMocks(); });
it('centers wide and tall masks in the same 512 square without a center crop', () => {
  expect(fitSelection(1120,630)).toEqual({x:0,y:112,w:512,h:288});
  expect(fitSelection(120,720)).toEqual({x:213,y:0,w:85,h:512});
  expect(fitSelection(600,600)).toEqual({x:0,y:0,w:512,h:512});
});
it('adjusts colour and exposure without changing opacity', () => {
  const pixel = new Uint8ClampedArray([255, 0, 0, 77]);
  adjust(pixel, { ...initial, saturation: 0 });
  expect([...pixel]).toEqual([54, 54, 54, 77]);
  adjust(pixel, { ...initial, brightness: 200 });
  expect([...pixel]).toEqual([108, 108, 108, 77]);
});
it('clamps dark and bright values without wrapping', () => {
  const pixel = new Uint8ClampedArray([0, 128, 255, 255]);
  adjust(pixel, { ...initial, contrast: 200 });
  expect([...pixel]).toEqual([0, 128, 255, 255]);
});
it('detects cleared selections and rejects full-frame removal', () => {
  expect(() => validateArea(new Uint8ClampedArray([255, 255, 255, 0]), false)).toThrow(/Select an area/);
  const full = new Uint8ClampedArray([0, 0, 0, 255]);
  expect(() => validateArea(full, true)).toThrow(/texture/);
  expect(() => validateArea(full, false)).not.toThrow();
});
it('keeps image proposals local until ComfyUI is connected', async () => {
  const spy = vi.spyOn(providerById('comfyui')!, 'generate');
  await expect(previewImageEdit(new Blob(), new Blob(), 'light', new AbortController().signal, vi.fn())).rejects.toThrow(/Connect/);
  expect(spy).not.toHaveBeenCalled();
});
it('sends the image and guide in order to the local two-image edit graph', async () => {
  const original = new Blob(['original']), guide = new Blob(['mask']), result = new Blob(['revision']);
  sources.set({ comfyui: { on: true, key: '', url: 'http://localhost:8188', remember: false } });
  const spy = vi.spyOn(providerById('comfyui')!, 'generate').mockResolvedValue([{ kind: 'image', blob: result }]);
  expect(await previewImageEdit(original, guide, 'wet stone', new AbortController().signal, vi.fn())).toBe(result);
  expect(spy.mock.calls[0]![0].model.id).toBe('edit');
  expect(spy.mock.calls[0]![0].references?.map(m => m.blob)).toEqual([original, guide]);
  expect(spy.mock.calls[0]![0].prompt).toContain('wet stone');
});
