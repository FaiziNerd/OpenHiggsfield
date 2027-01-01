// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { providerById, type Device } from '@openhiggsfield/providers';
import { sources } from '@openhiggsfield/studio-core';
import { SourceCard } from './source-dialog.tsx';
import { disconnect, modelLists } from './studio.ts';

const name = 'v1-5-pruned-emaonly.safetensors';
const choice = { id: 'sd15', name, url: 'https://huggingface.co/example', license: 'Open RAIL-M', gb: 4.3, installed: false };
const initial: Device = {
  gpu: 'Test GPU', memoryGB: 16, vramGB: 4, diskGB: 30, reason: 'Try 512px.',
  recommendation: choice, models: [], progress: 0, comfy: true, installing: false
};
const ready = { ...initial, models: ['other.safetensors', name], recommendation: { ...choice, installed: true } };
const get = (text: string) => screen.getByRole('button', { name: text });
const check = () => act(async () => { fireEvent.click(get('Check computer')); });
const install = 'Accept license and download';
const token = 'temporary-pairing-token';
const enterToken = () => fireEvent.change(screen.getByLabelText('Pairing token'), { target: { value: ' ' + token + ' ' } });
const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const reply = (body: object, status = 200) => request.mockResolvedValueOnce(Response.json(body, { status }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', request);
  render(<SourceCard provider={providerById('device')!} />);
  enterToken();
});
afterEach(() => {
  cleanup();
  disconnect('device');
  request.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('checks hardware, asks once, polls to verification and waits for the checkpoint to appear', async () => {
  reply(initial);
  await check();
  expect(screen.queryByLabelText('Pairing token')).toBeNull();
  expect(get('Disconnect')).toBeTruthy();
  expect(sources.get().device?.on).toBeFalsy();
  expect(screen.getByText(/Test GPU/).textContent).toContain('30 GB free disk');
  expect(screen.getByText(choice.license).closest('a')?.href).toBe(choice.url);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('http://127.0.0.1:8789/status', expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer ' + token }
  }));

  reply({ installing: true }, 202);
  reply({ ...initial, installing: true, progress: 65 });
  await act(async () => { fireEvent.click(get(install)); });
  expect(request).toHaveBeenNthCalledWith(2, 'http://127.0.0.1:8789/install', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ id: choice.id, acceptLicense: true })
  }));
  expect(screen.getByText(/65%/)).toBeTruthy();
  expect(get('Check computer').hasAttribute('disabled')).toBe(true);
  reply({ ...initial, progress: 100 });
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(screen.getByText(/Refresh ComfyUI/)).toBeTruthy();
  expect(screen.queryByText(install)).toBeNull();
  expect(screen.queryByText('Open Image')).toBeNull();

  reply(ready);
  await check();
  expect(request).toHaveBeenCalledTimes(5);
  expect(sources.get().device?.on).toBe(true);
  expect(modelLists.get().device?.models[0]?.id).toBe(name);
  expect(screen.getByText('Open Image').getAttribute('href')).toBe('#/ai/image?model=' + encodeURIComponent('device/' + name));
  for (const storage of [localStorage, sessionStorage]) expect(JSON.stringify(storage)).not.toContain(token);
  fireEvent.click(get('Disconnect'));
  expect(sources.get().device).toBeUndefined();
  expect(modelLists.get().device?.models).toEqual([]);
  expect((screen.getByLabelText('Pairing token') as HTMLInputElement).value).toBe('');
});

it('clears a stale model when the runner rejects a previously valid token', async () => {
  reply(ready);
  await check();
  reply({ error: 'Pair again' }, 401);
  await check();
  expect(screen.getByRole('alert').textContent).toContain('Pair again');
  expect(screen.queryByText('Open Image')).toBeNull();
  expect(sources.get().device).toBeUndefined();
  enterToken();
  reply({ ...initial, comfy: false, diskGB: null });
  await check();
  expect(screen.getByText(/Start ComfyUI on port/)).toBeTruthy();
  expect(screen.queryByText(install)).toBeNull();
});

it('stops polling on failed verification and allows an explicit retry', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  reply({ ...initial, installing: true, progress: 99 });
  await check();
  reply({
    ...initial,
    error: 'Download failed verification.',
    failure: {
      step: 'verify',
      model: 'sd15',
      variant: 'manual',
      file: name,
      reason: 'Download failed verification.',
    },
  });
  await act(async () => { await vi.advanceTimersByTimeAsync(4500); });
  expect(screen.getByRole('alert').textContent).toContain('failed verification');
  expect(get(install).hasAttribute('disabled')).toBe(false);
  expect(request).toHaveBeenCalledTimes(2);

  await act(async () => { fireEvent.click(get('Copy setup details')); });
  expect(writeText).toHaveBeenCalledTimes(1);
  const copied = writeText.mock.calls[0]?.[0] as string;
  expect(copied).toContain('GPU: Test GPU (4 GB VRAM)');
  expect(copied).toContain('Memory: 16 GB RAM');
  expect(copied).toContain('Failed step: verify (Verifying model checksum)');
  expect(copied).toContain(`File: ${name}`);
  expect(copied).not.toContain(token);
});
