import { expect, it, vi } from 'vitest';
import type { Flow, FlowNode } from '@openhiggsfield/contracts';
import { canConnect, runFlow, type StepState, type Value } from '../src/flow.ts';

function voice() {
  const nodes = ['prompt', 'speech', 'level', 'image'].map((type): FlowNode => ({
    id: type, type, x: 0, y: 0, data: type === 'prompt' ? { text: 'Fog on the river.' } : {}
  }));
  const flow: Flow = {
    id: 'test', name: 'Story', nodes, updatedAt: 0, edges: [
      { id: 'a', from: 'prompt', to: 'speech', input: 'text' },
      { id: 'b', from: 'speech', to: 'level', input: 'audio' },
      { id: 'c', from: 'prompt', to: 'image', input: 'text' }
    ]
  };
  const notify = (id: string, state: StepState, detail?: Value | string, key?: string) => {
    const data = nodes.find(n => n.id === id)!.data;
    data.runState = state;
    data.runKey = key ?? '';
    if (detail && typeof detail !== 'string' && detail.port !== 'text') data.result = detail.assetId;
  };
  return { flow, notify };
}
const work = async (node: FlowNode): Promise<Value> => node.type === 'prompt' ? { port: 'text', text: node.data.text! } :
  { port: node.type === 'image' ? 'image' : 'audio', assetId: 'made-' + node.id };

it('joins speech to audio only and never submits multiple steps concurrently', async () => {
  const { flow, notify } = voice();
  expect(canConnect(flow, 'speech', 'level', 'audio')).toBe('');
  expect(canConnect(flow, 'image', 'level', 'audio')).toContain('takes audio');
  let busy = false;
  await runFlow(flow, async node => {
    if (busy) throw Error('overlap');
    busy = true;
    const value = await work(node);
    busy = false;
    return value;
  }, notify);
  expect(flow.nodes.map(n => n.data.runState)).toEqual(['done', 'done', 'done', 'done']);
});

it('stops at the active model and does not submit a queued sibling or child', async () => {
  const { flow, notify } = voice();
  const control = new AbortController();
  const start = vi.fn(async (node: FlowNode) => {
    if (node.id === 'speech') control.abort();
    return work(node);
  });
  await runFlow(flow, start, notify, undefined, { signal: control.signal });
  expect(start.mock.calls.map(([n]) => n.id)).toEqual(['prompt', 'speech']);
  expect(flow.nodes.map(n => n.data.runState)).toEqual(['done', 'stopped', 'skipped', 'skipped']);
});

it('retries one failed step after reopening, reusing unchanged results without resubmitting the other branch', async () => {
  const { flow, notify } = voice();
  const fail = async (node: FlowNode) => {
    if (node.id === 'level') throw Error('bad settings');
    return work(node);
  };
  await runFlow(flow, fail, notify);
  expect(flow.nodes[2]?.data.runState).toBe('failed');
  const again = vi.fn(work);
  await runFlow(structuredClone(flow), again, notify, undefined, { retry: 'level', hasFile: async id => id === 'made-speech' });
  expect(again.mock.calls.map(([n]) => n.id)).toEqual(['level']);
  expect(flow.nodes[2]?.data.runState).toBe('done');
  again.mockClear();
  flow.nodes[0]!.data.text = 'A new line';
  await runFlow(flow, again, notify, undefined, { retry: 'level' });
  expect(again.mock.calls.map(([n]) => n.id)).toEqual(['prompt', 'speech', 'level']);
  again.mockClear();
  await runFlow(flow, again, notify, undefined, { retry: 'level', hasFile: async () => false });
  expect(again.mock.calls.map(([n]) => n.id)).toEqual(['speech', 'level']);
});

it('continues past the repaired step and leaves completed siblings untouched', async () => {
  const { flow, notify } = voice();
  await runFlow(flow, async node => {
    if (node.id === 'speech') throw Error('offline');
    return work(node);
  }, notify);
  expect(flow.nodes.map(n => n.data.runState)).toEqual(['done', 'failed', 'skipped', 'done']);
  const retry = vi.fn(work);
  await runFlow(flow, retry, notify, undefined, { retry: 'speech' });
  expect(retry.mock.calls.map(([n]) => n.id)).toEqual(['speech', 'level']);
  expect(flow.nodes.every(n => n.data.runState === 'done')).toBe(true);
});
