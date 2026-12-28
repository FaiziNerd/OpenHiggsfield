import type { Flow, FlowEdge, FlowNode, Port } from '@openhiggsfield/contracts';
/** What each kind of box on the canvas takes in and gives out. */
export interface BoxKind { type: string; name: string; about: string; inputs: { id: string; name: string; port: Port }[]; output?: Port }
export const BOXES: BoxKind[] = [
  { type: 'prompt', name: 'Prompt', about: 'Text you write', inputs: [], output: 'text' }, { type: 'upload', name: 'Picture', about: 'One of your files', inputs: [], output: 'image' },
  { type: 'write', name: 'Rewrite', about: 'A text model improves the prompt', inputs: [{ id: 'text', name: 'Text', port: 'text' }], output: 'text' },
  { type: 'image', name: 'Make image', about: 'An image model', inputs: [{ id: 'text', name: 'Prompt', port: 'text' }, { id: 'image', name: 'Reference', port: 'image' }], output: 'image' },
  { type: 'video', name: 'Make video', about: 'A video model', inputs: [{ id: 'text', name: 'Prompt', port: 'text' }, { id: 'image', name: 'Start frame', port: 'image' }], output: 'video' },
  { type: 'cutout', name: 'Remove background', about: 'Runs in this browser', inputs: [{ id: 'image', name: 'Picture', port: 'image' }], output: 'image' }, { type: 'enlarge', name: 'Enlarge', about: 'Runs in this browser', inputs: [{ id: 'image', name: 'Picture', port: 'image' }], output: 'image' },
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
/** Runs a canvas. `work` does one box. When a box fails, the boxes that need it are skipped and the others go on. */
export async function runFlow(flow: Flow, work: (node: FlowNode, inputs: Record<string, Value>) => Promise<Value | undefined>, onState: (id: string, state: 'running' | 'done' | 'failed' | 'skipped', detail?: Value | string) => void, only?: string): Promise<void> {
  const values = new Map<string, Value>(); const broken = new Set<string>();
  for (const step of order(flow, only)) await Promise.all(step.map(async (node) => {
    const into = flow.edges.filter((e) => e.to === node.id); if (into.some((e) => broken.has(e.from))) { broken.add(node.id); onState(node.id, 'skipped', 'A box before this one failed.'); return; }
    onState(node.id, 'running');
    try { const value = await work(node, Object.fromEntries(into.flatMap((e) => { const v = values.get(e.from); return v ? [[e.input, v]] : []; }))); if (value) values.set(node.id, value); onState(node.id, 'done', value); } catch (error) { broken.add(node.id); onState(node.id, 'failed', error instanceof Error ? error.message : 'This box failed.'); }
  }));
}
