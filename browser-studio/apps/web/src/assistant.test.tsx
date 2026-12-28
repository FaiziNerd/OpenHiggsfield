// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { creations, projects, sources, type AgentJob } from '@openhiggsfield/studio-core';
import { providerById } from '@openhiggsfield/providers';
import { Approval, AskFirst, confirmStep } from './kit/approval.tsx';
import { jobs, runAgent, startQueue } from './kit/agent.ts';
import { connectedModels, makeMedia } from './kit/assistant.ts';
import { connection, connectPage } from './kit/mcp.ts';
import { connect, modelLists } from './kit/studio.ts';
import Agent from './features/agent/index.tsx';
import Mcp from './features/mcp/index.tsx';

const page = { path: [], query: new URLSearchParams() };
const source = { key: '', url: '', on: true, remember: false };
const job: AgentJob = { id: 'one', createdAt: 1, startAt: 1, thread: 't', status: 'running', messages: [], items: [], text: 'Help me plan' };
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  sources.set({}); connection.set(undefined); jobs.set([]); creations.items.set([]);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('asks once per step, separates opt-outs and removes a cancelled question', async () => {
  render(<><Approval /><AskFirst caller="MCP" /></>);
  const control = new AbortController();
  let first!: Promise<boolean>; let second!: Promise<boolean>;
  act(() => {
    first = confirmStep('MCP', 'First', control.signal);
    second = confirmStep('MCP', 'Second', control.signal);
  });
  expect(document.activeElement?.textContent).toBe('Decline');
  fireEvent.click(screen.getByText('Allow once')); expect(await first).toBe(true);
  expect(screen.getByText('Second')).toBeTruthy();
  act(() => control.abort()); expect(await second).toBe(false); expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('switch'));
  const signal = new AbortController().signal;
  expect(await confirmStep('MCP', 'Skipped', signal)).toBe(true);
  let other!: Promise<boolean>; act(() => { other = confirmStep('Agent', 'Another', signal); });
  fireEvent.click(screen.getByText('Decline')); expect(await other).toBe(false);
  fireEvent.click(screen.getByRole('switch'));
});
it('answers without asking, but asks before a picture and stops when that is declined', async () => {
  sources.set({ openrouter: source, comfyui: source }); render(<Approval />);
  modelLists.set({ comfyui: { state: 'ready', models: [{ name: 'Local', provider: 'comfyui', id: 'local', maker: '', output: 'image', about: '', promptRequired: true, extras: [], slots: {} }] } });
  const use = (name: string, args: string) => ({ role: 'assistant' as const, content: '', tool_calls: [{ id: name, type: 'function' as const, function: { name, arguments: args } }] });
  const chat = vi.spyOn(providerById('openrouter')!, 'chat').mockResolvedValueOnce(use('find_ideas', '{"words":"moon"}')).mockResolvedValueOnce(use('make_image', '{"prompt":"Moon"}'));
  const generate = vi.spyOn(providerById('comfyui')!, 'generate');
  let result!: Promise<void>;
  act(() => { result = runAgent(job, [], async () => {}, new AbortController().signal); });
  fireEvent.click(await screen.findByText('Decline')); await expect(result).rejects.toThrow('Declined');
  expect(chat).toHaveBeenCalledTimes(2); expect(generate).not.toHaveBeenCalled();
});
it('starts one generation after approval and passes Stop to the running provider', async () => {
  sources.set({ comfyui: source });
  modelLists.set({ comfyui: { state: 'ready', models: [{ name: 'Local', provider: 'comfyui', id: 'local', maker: '', output: 'image', about: '', promptRequired: true, extras: [], slots: {} }] } });
  const generate = vi.spyOn(providerById('comfyui')!, 'generate').mockImplementation(async (_, ctx) =>
    new Promise((_, reject) => ctx.signal?.addEventListener('abort', () => reject(ctx.signal?.reason))));
  render(<Approval />);
  const control = new AbortController(); const start = () => makeMedia('MCP', 'image', { prompt: 'Sunrise' }, control.signal);
  const denied = start(); fireEvent.click(await screen.findByText('Decline')); await expect(denied).rejects.toThrow('Declined'); expect(generate).not.toHaveBeenCalled();
  const pending = start(); fireEvent.click(await screen.findByText('Allow once'));
  const { jobId, done } = await pending; await waitFor(() => expect(generate).toHaveBeenCalledOnce());
  expect(creations.find(jobId)?.prompt).toBe('Sunrise'); control.abort();
  expect((await done).status).toBe('failed');
});
it('keeps waiting work across navigation and supports keyboard submission and Stop', async () => {
  sources.set({ 'chat-server': source });
  const chat = vi.spyOn(providerById('chat-server')!, 'chat').mockResolvedValue({ role: 'assistant', content: 'Done' });
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: async (_: string, __: object, fn: (value: object) => Promise<void>) => fn({}) } });
  vi.stubGlobal('BroadcastChannel', undefined);
  const interval = vi.spyOn(window, 'setInterval'); await startQueue();
  const tab = render(<Agent {...page} />); const box = screen.getByRole('textbox', { name: 'Prompt' });
  fireEvent.change(screen.getByLabelText(/Start time/), { target: { value: '2099-08-10T15:30' } });
  fireEvent.change(box, { target: { value: 'Tomorrow' } }); fireEvent.keyDown(box, { key: 'Enter' });
  await screen.findByText('waiting'); expect(chat).not.toHaveBeenCalled();
  tab.unmount(); render(<Agent {...page} />); fireEvent.click(screen.getByText('Stop'));
  await screen.findByText('failed'); expect(chat).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Prompt' }), { target: { value: 'Now' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add to queue' })); cleanup();
  await waitFor(() => expect(jobs.get().some((j) => j.status === 'finished')).toBe(true));
  render(<Agent {...page} />); expect(screen.getByText('Done')).toBeTruthy(); expect(chat).toHaveBeenCalledOnce();
  window.clearInterval(interval.mock.results[0]?.value);
});
it('reads split SSE calls, saves the film and shows copyable local settings while connected', async () => {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const events = new ReadableStream<Uint8Array>({ start(c) { stream = c; } });
  const replies: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, request: RequestInit) => {
    if (url.endsWith('/setup')) return Response.json({ token: 'session', ticket: 'bridge', command: 'node', script: '/stdio.ts' });
    if (url.endsWith('/events')) return new Response(events, { headers: { 'content-type': 'text/event-stream' } });
    replies.push(String(request.body)); return Response.json({});
  }));
  render(<Mcp {...page} />); const running = connectPage();
  await screen.findByText('Connected to the local helper.');
  expect(screen.getByText(/STUDIO_HELPER_TOKEN/)).toBeTruthy();
  for (const name of ['ChatGPT Desktop', 'Cursor', 'Codex']) {
    fireEvent.click(screen.getByRole('button', { name })); expect(screen.getByRole('button', { name: 'Copy ' + name + ' settings' })).toBeTruthy();
  }
  const encoder = new TextEncoder();
  stream.enqueue(encoder.encode('data: {"id":"expired","expires":1,"name":"create_project","args":{"title":"Too late","scene":"Do not run."}}\n\n'));
  stream.enqueue(encoder.encode('data: {"id":"abc","name":"create_pro'));
  stream.enqueue(encoder.encode('ject","args":{"title":"Night","scene":"A star rises."}}\n\n'));
  await waitFor(() => expect(replies).toHaveLength(1));
  expect(replies[0]).not.toContain('session'); expect(JSON.parse(replies[0]!).id).toBe('abc');
  expect(projects.items.get()[0]?.title).toBe('Night'); expect(projects.items.get().some((p) => p.title === 'Too late')).toBe(false);
  await act(async () => { stream.close(); await running; });
  expect(connection.get()).toBeUndefined();
});

it('lists text models returned by the local server without exporting its settings', async () => {
  const request = vi.fn(async () => Response.json({ data: [{ id: 'local-one' }, { id: 'local-two' }, {}] }));
  vi.stubGlobal('fetch', request);
  await connect('chat-server', { key: '', remember: false, url: 'http://127.0.0.1:11434/v1' });
  expect(connectedModels()).toEqual(['local-one', 'local-two'].map((id) => ({ id, name: 'Local chat model', provider: 'chat-server', kind: 'text' })));
  expect(request).toHaveBeenCalledOnce();
});
