import type { Character } from '@openhiggsfield/contracts';
import { expect, it } from 'vitest';
import { breakdown, sentences } from '../src/index.ts';

const cast = (...names: string[]): Character[] => names.map(name => ({ id: name, name, description: '', wardrobe: '' }));
const seen = (scene: string, ...names: string[]) => breakdown(scene, cast(...names)).map(shot => shot.characterIds);

it('keeps a title with the name after it', () => {
  expect(sentences('Dr. Reyes opens the door. Mr. and Mrs. Hale look up.')).toEqual(['Dr. Reyes opens the door.', 'Mr. and Mrs. Hale look up.']);
  expect(sentences('He turns onto Main St. The car stops.')).toHaveLength(2);
});

it.each([
  ['INT./EXT. CAR - DAY', 'car, day'], ['INT/EXT CAR - DAY', 'car, day'], ['EXT. / INT. PORCH - NIGHT', 'porch, night'],
  ['I/E. TRAIN - DUSK', 'train, dusk'], ['INT. KITCHEN - NIGHT', 'kitchen, night'],
])('reads %s as a place', (heading, place) => {
  expect(breakdown(heading + '\nMara waits.').map(shot => shot.action)).toEqual([`Mara waits. Place: ${place}.`]);
});

it('casts people with short names', () => {
  expect(seen('Bo opens the door. Al waits. All is quiet.', 'Bo', 'Al')).toEqual([['Bo'], ['Al'], []]);
  expect(seen('He sat with Jo Li. The jo is a stick.', 'Jo')).toEqual([['Jo'], []]);
});

it('casts people in scripts that do not put spaces around names', () => {
  expect(seen('美咲が走る。雨が降る。', '美咲')).toEqual([['美咲'], []]);
  expect(seen('민준이 문을 연다.', '민준')).toEqual([['민준']]);
  expect(seen('สมชายเดินเข้าไปในตลาด', 'สมชาย')).toEqual([['สมชาย']]);
});

it('does not find a name inside a longer word', () => {
  expect(seen('Marathon runners pass. राम घर जाता है। रामायण मेज़ पर है।', 'Mara', 'राम')).toEqual([[], ['राम'], []]);
});

it('does not turn a heading without a place into a shot', () => {
  expect(breakdown('INT. \nAda waits.').map((s) => s.action)).toEqual(['Ada waits.']);
});

it('reads a line with a huge gap or many titles without freezing the page', () => {
  const gap = '\t'.repeat(60_000);
  const started = performance.now();
  expect(breakdown(`INT. KITCHEN${gap}- NIGHT\nAda waits.`).map((s) => s.action)).toEqual(['Ada waits. Place: kitchen, night.']);
  breakdown(`INT. ${gap}\u2028`);
  expect(sentences('Dr. '.repeat(20_000) + 'Ada waits.')).toHaveLength(1);
  expect(performance.now() - started).toBeLessThan(2000);
});
