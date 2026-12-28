import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Flow, ModelSpec, Provider } from '@openhiggsfield/contracts';
import { PlainError } from '@openhiggsfield/contracts';
import * as s from '../src/index.ts';

describe('project', () => {
  it('survives a round trip and repairs odd data', () => { const p = s.sampleProject(); expect(s.normalizeProject(JSON.parse(JSON.stringify(p)))).toEqual(p); const odd = s.normalizeProject({ version: 1, shots: [{ move: 'push-in', durationSec: 999, framing: 'nope' }] }); expect(odd.shots[0]).toMatchObject({ move: 'dolly-in', durationSec: 60, framing: 'medium' }); expect(() => s.normalizeProject({})).toThrow(); });
  it('reads script headings as the place, not as a shot', () => { const shots = s.breakdown('INT. KITCHEN - NIGHT\nMara reads a letter. She looks up.\nEXT. HARBOUR - DAY\nA boat leaves.'); expect(shots.map((x) => x.action)).toEqual(['Mara reads a letter. Place: kitchen, night.', 'She looks up. Place: kitchen, night.', 'A boat leaves. Place: harbour, day.']); });
  it('turns a scene into shots', () => { const cast = [{ id: 'c', name: 'The engineer', description: '', wardrobe: '' }]; const shots = s.breakdown('The engineer walks along the beach. A dial lights up!\nShe looks up.', cast); expect(shots.map((x) => x.framing)).toEqual(['wide', 'insert', 'close-up']); expect(shots[0]).toMatchObject({ move: 'tracking', characterIds: ['c'] }); });
  it('finds clothes that do not match', () => { const p = s.sampleProject(); p.shots[0]!.action = 'She buttons her blue jacket.'; expect(s.checkContinuity(p).some((i) => i.message.includes('blue jacket'))).toBe(true); });
  it('keeps the old take when another is used', () => { let shot = s.saveTake(s.newShot({ action: 'one' })); shot = { ...shot, action: 'two' }; const back = s.useTake(shot, s.takesOf(shot)[0]!.id); expect(back.action).toBe('one'); expect(s.takesOf(back)).toHaveLength(2); });
  it('writes prompts and safe spreadsheets', () => { const p = s.sampleProject(); p.setup = { ...p.setup, lens: 'anamorphic' }; const text = s.buildPrompt(p, p.shots[1]!); expect(text).toContain('Orange field jacket'); expect(text).toMatch(/anamorphic/i); expect(text).toMatch(/Camera:/); expect(s.buildPrompt(p, p.shots[1]!, true)).not.toMatch(/Camera:/); p.shots[0]!.title = '=1+1'; expect(s.toCsv(p)).toContain(`"'=1+1"`); });
  it('adds coverage and knows the line', () => { const p = s.sampleProject(); expect(s.addCoverage(p, p.shots[0]!.id, s.ANGLES.slice(0, 2)).shots).toHaveLength(5); expect(s.crossing(0, 180)).toBe('crosses axis'); expect(s.crossing(0, 30)).toBe('same side'); });
  it('plays shots in order', () => { expect(s.positionAt([2, 3], 2.5)).toMatchObject({ index: 1, local: 0.5 }); expect(s.positionAt([2, 3], 5)).toBeNull(); });
});

describe('files', () => {
  it('exports and imports with new ids', async () => { const id = await s.keep(new Blob(['abc'], { type: 'image/png' })); const p = s.newProject({ shots: [s.newShot({ imageId: id })] }); const { file, missing } = await s.exportBundle(p); expect(missing).toBe(0); const back = await s.importBundle(await file.text()); expect(back.shots[0]!.imageId).not.toBe(id); expect(await (await s.asset(back.shots[0]!.imageId))!.text()).toBe('abc'); });
  it('refuses foreign files', async () => { await expect(s.importBundle('{}')).rejects.toThrow(/not an OpenHiggsfield/); await expect(s.importBundle(JSON.stringify({ format: 'openhiggsfield', project: { version: 1, shots: [{ imageId: 'asset_x' }] }, assets: { asset_x: { type: 'text/html', data: '' } } }))).rejects.toThrow(/not allowed/); });
});

describe('jobs', () => {
  const model = { id: 'm', provider: 'p', name: 'M', maker: '', output: 'image', about: '', promptRequired: false, extras: [], slots: {} } as ModelSpec; const png = new Blob(['x'], { type: 'image/png' });
  const provider = (generate: Provider['generate'], resume?: Provider['resume']): Provider => ({ id: 'p', name: 'P', about: '', needs: 'key', local: false, inBrowser: true, makes: ['image'], models: async () => [model], generate, ...(resume ? { resume } : {}) }); const context = { key: '', url: '' };
  beforeEach(() => s.creations.items.set([]));
  it('keeps every result', async () => { const made = await s.generate({ model, prompt: 'x' }, provider(async () => [{ kind: 'image', blob: png }, { kind: 'image', blob: png }]), context, 'image'); expect(made.status).toBe('done'); expect(s.creations.items.get()).toHaveLength(2); });
  it('writes down why it failed and can pick a job up again', async () => { const p = provider(async (_, c) => { c.onAccepted?.({ id: '1' }); throw new PlainError('The line dropped.'); }, async () => [{ kind: 'image', blob: png }]); const made = await s.generate({ model, prompt: 'x' }, p, context, 'image'); expect(made).toMatchObject({ status: 'failed', error: 'The line dropped.', handle: { id: '1' }, note: 'resume' }); expect((await s.resume(made, p, context)).status).toBe('done'); });
  it('does not resume what was never accepted', async () => { const resume = vi.fn(); const p = provider(async () => { throw new Error('no'); }, resume); const made = await s.generate({ model, prompt: 'x' }, p, context, 'image'); expect((await s.resume(made, p, context)).status).toBe('failed'); expect(resume).not.toHaveBeenCalled(); });
});

describe('canvas', () => {
  const flow: Flow = { id: 'f', name: '', updatedAt: 0, nodes: ['prompt', 'image', 'cutout', 'camera'].map((type, i) => ({ id: String(i), type, x: 0, y: 0, data: {} })), edges: [{ id: 'a', from: '0', to: '1', input: 'text' }, { id: 'b', from: '1', to: '2', input: 'image' }, { id: 'c', from: '1', to: '3', input: 'image' }] };
  it('orders boxes and refuses bad lines', () => { expect(s.order(flow).map((x) => x.map((n) => n.id))).toEqual([['0'], ['1'], ['2', '3']]); expect(s.canConnect(flow, '0', '2', 'image')).toMatch(/takes image/); expect(s.canConnect(flow, '2', '1', 'image')).toMatch(/loop/); expect(s.canConnect(flow, '0', '1', 'text')).toBe(''); });
  it('skips what depends on a broken box', async () => { const states: Record<string, string> = {}; await s.runFlow(flow, async (n) => { if (n.id === '1') throw new Error('no'); return { port: 'text', text: 'x' }; }, (id, state) => { states[id] = state; }); expect(states).toEqual({ 0: 'done', 1: 'failed', 2: 'skipped', 3: 'skipped' }); });
});

describe('timeline', () => {
  const clip = { assetId: 'a', kind: 'video' as const, name: 'x', length: 4, full: 4 };
  it('packs, splits and trims', () => { let e = s.addClip(s.addClip(s.newEdit(), clip), clip); expect(s.lengthOf(e)).toBe(8); e = s.splitAt(e, e.clips[0]!.id, 1.5); expect(e.clips.map((c) => [c.start, c.from, c.length])).toEqual([[0, 0, 1.5], [1.5, 1.5, 2.5], [4, 0, 4]]); e = s.changeClip(e, e.clips[1]!.id, { length: 99 }); expect(e.clips[1]!.length).toBe(2.5); e = s.moveClip(e, e.clips[2]!.id, -2); expect(e.clips[0]!.length).toBe(4); expect(s.clipAt(e, 4.2)!.id).toBe(e.clips[1]!.id); });
});
describe('small tools', () => { it('finds colours', () => { const p = new Uint8ClampedArray(400); for (let i = 0; i < 400; i += 4) p.set(i < 300 ? [255, 0, 0, 255] : [0, 0, 255, 255], i); expect(s.mainColours(p, 2)).toEqual(['#ff0000', '#0000ff']); }); it('moves ratings by the same amount', () => { const [a, b] = s.rate(1000, 1000); expect([a, b]).toEqual([1016, 984]); }); it('forgets a source', () => { s.saveSource('x', { key: 'k', url: '', on: true, remember: false }); expect(s.sources.get().x!.key).toBe('k'); s.saveSource('x', undefined); expect(s.sources.get().x).toBeUndefined(); }); });
