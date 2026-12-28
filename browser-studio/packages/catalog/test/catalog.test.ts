import { describe, expect, it } from 'vitest';
import { APP_GROUPS, APPS, EFFECTS, fillPrompt, MOVES, moveId, pathOf, poseAt, REST, SETUP, STUDIOS, STYLES } from '../src/index.ts';

const unique = (ids: string[]) => new Set(ids).size === ids.length;
describe('catalog', () => {
  it('has no repeated ids', () => { for (const list of [MOVES, EFFECTS, STYLES, APPS, STUDIOS, ...Object.values(SETUP)]) expect(unique(list.map((x) => x.id))).toBe(true); });
  it('draws every camera move and keeps the numbers finite', () => { for (const m of MOVES) { expect(pathOf(m.id).keys.length).toBeGreaterThan(0); for (const t of [0, 0.33, 1]) expect(Object.values(poseAt(m.id, t, 1)).every(Number.isFinite)).toBe(true); } });
  it('leaves a static camera alone', () => expect(poseAt('static', 0.5, 1)).toEqual(REST));
  it('keeps old move names working', () => { expect(moveId('push-in')).toBe('dolly-in'); expect(moveId('dolly-in')).toBe('dolly-in'); });
  it('only asks for answers an app collects', () => { for (const a of APPS) { expect(APP_GROUPS).toContain(a.group); const ids = a.inputs.map((i) => i.id); for (const [, id] of a.prompt.matchAll(/\{(\w+)\}/g)) expect(ids).toContain(id); } });
  it('uses real moves and answers in every studio', () => { const moves = new Set(MOVES.map((m) => m.id)); for (const s of STUDIOS) for (const f of s.formats) for (const beat of f.beats) { expect(moves.has(beat.move)).toBe(true); for (const [, id] of beat.action.matchAll(/\{(\w+)\}/g)) expect(s.inputs.map((i) => i.id)).toContain(id); } });
  it('fills in answers', () => expect(fillPrompt('A {x} in {y}.', { x: 'cat', y: ' snow ' })).toBe('A cat in snow.'));
});
