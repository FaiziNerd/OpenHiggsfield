import type { Flow, FlowEdge, FlowNode, Port } from '@openhiggsfield/contracts';
/** What each kind of box on the canvas takes in and gives out. */
export interface BoxKind { type: string; name: string; about: string; inputs: { id: string; name: string; port: Port }[]; output?: Port }
export const BOXES: BoxKind[] = [
  { type: 'prompt', name: 'Prompt', about: 'Text you write', inputs: [], output: 'text' }, { type: 'upload', name: 'Picture', about: 'One of your files', inputs: [], output: 'image' },
  { type: 'write', name: 'Rewrite', about: 'A text model improves the prompt', inputs: [{ id: 'text', name: 'Text', port: 'text' }], output: 'text' },
  { type: 'image', name: 'Make image', about: 'An image model', inputs: [{ id: 'text', name: 'Prompt', port: 'text' }, { id: 'image', name: 'Reference', port: 'image' }], output: 'image' },
  { type: 'video', name: 'Make video', about: 'A video model', inputs: [{ id: 'text', name: 'Prompt', port: 'text' }, { id: 'image', name: 'Start frame', port: 'image' }], output: 'video' },
  { type: 'cutout', name: 'Remove background', about: 'Runs in this browser', inputs: [{ id: 'image', name: 'Picture', port: 'image' }], output: 'image' }, { type: 'enlarge', name: 'Enlarge', about: 'Runs in this browser', inputs: [{ id: 'image', name: 'Picture', port: 'image' }], output: 'image' },
  { type: 'speech', name: 'Make speech', about: 'Kokoro · English · 124 MB', inputs: [{ id: 'text', name: 'Script', port: 'text' }], output: 'audio' },
  { type: 'level', name: 'Voice level', about: 'Adjust the peak and fade the edges', inputs: [{ id: 'audio', name: 'Speech', port: 'audio' }], output: 'audio' },
  { type: 'camera', name: 'Camera move', about: 'Moves through a photo, in this browser', inputs: [{ id: 'image', name: 'Picture', port: 'image' }], output: 'video' }, { type: 'note', name: 'Note', about: 'A reminder for yourself', inputs: [] },
];
export const boxOf = (type: string) => BOXES.find((b) => b.type === type);
/** Empty when the line is allowed, otherwise the reason. */
export function canConnect(flow: Flow, from: string, to: string, input: string): string {
  const a = flow.nodes.find((n) => n.id === from); const b = flow.nodes.find((n) => n.id === to); const gives = a && boxOf(a.type)?.output; const takes = b && boxOf(b.type)?.inputs.find((i) => i.id === input)?.port;
  if (!gives || !takes) return 'These boxes cannot be joined.'; if (from === to) return 'A box cannot feed itself.'; if (gives !== takes) return `This input takes ${takes}, not ${gives}.`; if (before(flow, from).has(to)) return 'That would make a loop.'; return '';
}
function before(flow: Flow, id: string, seen = new Set<string>()): Set<string> { for (const e of flow.edges) if (e.to === id && !seen.has(e.from)) { seen.add(e.from); before(flow, e.from, seen); } return seen; }
export const connect = (flow: Flow, edge: FlowEdge): Flow => ({ ...flow, edges: [...flow.edges.filter((e) => !(e.to === edge.to && e.input === edge.input)), edge], updatedAt: Date.now() });
/** The boxes in groups that can run at the same time, each group after the ones it needs. */
export function order(flow: Flow, only?: string): FlowNode[][] {
  const wanted = only ? new Set([only, ...before(flow, only)]) : new Set(flow.nodes.map((n) => n.id)); const left = new Map(flow.nodes.filter((n) => wanted.has(n.id)).map((n) => [n.id, n])); const steps: FlowNode[][] = [];
  while (left.size) { const next = [...left.values()].filter((n) => !flow.edges.some((e) => e.to === n.id && left.has(e.from))); if (!next.length) throw new Error('This canvas has a loop.'); steps.push(next); for (const n of next) left.delete(n.id); } return steps;
}
export type Value = { port: 'text'; text: string } | { port: 'image' | 'video' | 'audio'; assetId: string };

export type StepState = 'running' | 'done' | 'failed' | 'skipped' | 'stopped';
interface FlowOptions {
  signal?: AbortSignal;
  retry?: string;
  hasFile?: (id: string) => Promise<boolean>;
}

/** Keep result keys private to this device, just like the assets and answers they identify. */
function inputKey(node: FlowNode, inputs: Record<string, Value>) {
  const settings = Object.entries(node.data)
    .filter(([key]) => !['result', 'answer', 'runKey', 'runState', 'runNote'].includes(key)).sort();
  return JSON.stringify([node.type, settings, Object.entries(inputs).sort()]);
}

function restore(node: FlowNode, key: string): Value | undefined {
  if (node.data.runKey !== key || node.data.runState !== 'done') return;
  const port = boxOf(node.type)?.output;
  if (port === 'text') {
    const text = node.type === 'prompt' ? node.data.text : node.data.answer;
    if (text) return { port, text };
  } else if (port) {
    const assetId = node.type === 'upload' ? node.data.assetId : node.data.result;
    if (assetId) return { port, assetId };
  }
}

/** Retry the selected branch and its prerequisites without starting unrelated work. */
function branch(flow: Flow, root: string) {
  const wanted = new Set([root]);
  for (const id of wanted) for (const wire of flow.edges) if (wire.from === id) wanted.add(wire.to);
  const branch = new Set(wanted);
  for (const id of wanted) for (const parent of before(flow, id)) branch.add(parent);
  return branch;
}

/** Run one model at a time. Failure skips downstream steps, while Stop prevents any further submissions. */
export async function runFlow(
  flow: Flow,
  work: (node: FlowNode, inputs: Record<string, Value>) => Promise<Value | undefined>,
  onState: (id: string, state: StepState, detail?: Value | string, key?: string) => void,
  only?: string,
  { signal, retry, hasFile }: FlowOptions = {}
): Promise<void> {
  const values = new Map<string, Value>();
  const broken = new Set<string>();
  const wanted = retry ? branch(flow, retry) : undefined;
  for (const node of order(flow, only).flat()) {
    const { id } = node;
    if (wanted && !wanted.has(id)) continue;
    if (signal?.aborted) { onState(id, 'skipped', 'Workflow stopped.'); continue; }
    const into = flow.edges.filter(e => e.to === id);
    if (into.some(e => broken.has(e.from))) {
      broken.add(id);
      onState(id, 'skipped', 'Fix the earlier step and retry it.');
      continue;
    }
    const inputs = Object.fromEntries(into.flatMap(e => {
      const value = values.get(e.from);
      return value ? [[e.input, value]] : [];
    }));
    const key = inputKey(node, inputs);
    try {
      const previous = retry && retry !== id ? restore(node, key) : undefined;
      if (previous && (previous.port === 'text' || !hasFile || await hasFile(previous.assetId))) {
        values.set(id, previous);
        onState(id, 'done', previous, key);
        continue;
      }
      signal?.throwIfAborted();
      onState(id, 'running');
      const value = await work(node, inputs);
      signal?.throwIfAborted();
      if (value) values.set(id, value);
      onState(id, 'done', value, key);
    } catch (error) {
      broken.add(id);
      if (signal?.aborted) onState(id, 'stopped', node.type === 'speech' ? 'Retry when ready.' : 'Check any external job before retrying.');
      else onState(id, 'failed', error instanceof Error ? error.message : 'This step failed.');
    }
  }
}
