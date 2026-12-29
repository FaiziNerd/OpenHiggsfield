import type { Flow, FlowEdge, FlowNode } from '@openhiggsfield/contracts';
import { boxOf, canConnect, live, newId } from '@openhiggsfield/studio-core';
import * as Y from 'yjs';
import { editText } from '../../kit/live-text.ts';

const settings = ['model', 'move', 'aspect', 'what', 'voice', 'speed', 'peak'];
const idOK = (s: unknown): s is string => typeof s === 'string' && /^(box|line)_[a-z0-9-]{1,64}$/i.test(s);
const coord = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.max(-100000, Math.min(v, 100000)) : 0;
const socket = (edge: FlowEdge) => edge.to + '/' + edge.input;
const byKey = ([a]: [string, unknown], [b]: [string, unknown]) => a < b ? -1 : a > b ? 1 : 0;

/** The shared document contains only graph instructions. Keep files and model replies on this device. */
export class CanvasGraph {
  readonly doc = new Y.Doc();
  private readonly title = this.doc.getText('name');
  private readonly boxes = this.doc.getMap<Y.Map<unknown>>('boxes');
  private readonly wires = this.doc.getMap<FlowEdge>('wires');
  private readonly local = new Map<string, Record<string, string>>();
  private readonly id = newId('flow');
  readonly current = live<Flow>({ id: this.id, name: '', nodes: [], edges: [], updatedAt: 0 });

  constructor(source?: Flow) {
    if (source) this.change(() => source);
    this.doc.on('afterTransaction', transaction => {
      if (!transaction.local) this.read();
    });
  }

  copy() {
    return structuredClone({ ...this.current.get(), id: newId('flow'), updatedAt: Date.now() });
  }

  change(edit: (flow: Flow) => Flow) {
    const prev = this.current.get();
    const next = edit(prev);
    this.doc.transact(() => {
      if (prev.name !== next.name) editText(this.title, next.name);
      for (const n of prev.nodes) {
        if (next.nodes.some(other => other.id === n.id)) continue;
        this.boxes.delete(n.id);
        this.local.delete(n.id);
        for (const [key, edge] of this.wires) if (edge?.from === n.id || edge?.to === n.id) this.wires.delete(key);
      }
      for (const [index, n] of next.nodes.entries()) {
        if (prev.nodes.includes(n)) continue;
        let box = this.boxes.get(n.id);
        if (!box) {
          box = new Y.Map();
          this.boxes.set(n.id, box);
          box.set('type', n.type);
          box.set('index', index);
          box.set('text', new Y.Text());
        }
        if (box.get('x') !== n.x) box.set('x', n.x);
        if (box.get('y') !== n.y) box.set('y', n.y);
        const text = box.get('text');
        if (text instanceof Y.Text && text.toString() !== (n.data.text ?? '')) editText(text, n.data.text ?? '');
        for (const key of settings) {
          if (n.data[key] !== box.get(key)) {
            if (n.data[key] === undefined) box.delete(key);
            else box.set(key, n.data[key]);
          }
        }
        this.local.set(n.id, Object.fromEntries(Object.entries(n.data).filter(([k]) => ['assetId', 'result', 'answer', 'runKey', 'runState', 'runNote'].includes(k))));
      }
      for (const edge of prev.edges) if (!next.edges.some(e => e.id === edge.id)) this.wires.delete(socket(edge));
      for (const edge of next.edges) if (!prev.edges.includes(edge)) {
        const { id, from, to, input } = edge;
        this.wires.set(socket(edge), { id, from, to, input });
      }
    });
    // A local media change may have produced no shared transaction.
    this.read();
  }

  private read() {
    const nodes: FlowNode[] = [];
    const entries = [...this.boxes].filter(([, b]) => b instanceof Y.Map);
    entries.sort((a, b) => coord(a[1].get('index')) - coord(b[1].get('index')) || byKey(a, b));
    for (const [id, box] of entries) {
      const type = box.get('type');
      if (!idOK(id) || typeof type !== 'string' || !boxOf(type)) continue;
      const data = { ...this.local.get(id) };
      const text = box.get('text');
      if (text instanceof Y.Text && text.length) data.text = text.toString();
      for (const key of settings) {
        const value = box.get(key);
        if (typeof value === 'string') data[key] = value;
      }
      nodes.push({ id, type, x: coord(box.get('x')), y: coord(box.get('y')), data });
    }
    for (const id of this.local.keys()) if (!this.boxes.has(id)) this.local.delete(id);
    const flow: Flow = { id: this.id, name: this.title.toString(), nodes, edges: [], updatedAt: Date.now() };
    // Concurrent rewiring can close a loop. Every participant evaluates the same port order.
    for (const [key, edge] of [...this.wires].sort(byKey)) {
      if (!edge || !idOK(edge.id) || !idOK(edge.from) || !idOK(edge.to) || typeof edge.input !== 'string') continue;
      const { id, from, to, input } = edge;
      if (key === socket(edge) && !flow.edges.some(e => e.id === id) && !canConnect(flow, from, to, input)) {
        flow.edges.push({ id, from, to, input });
      }
    }
    this.current.set(flow);
  }
}
