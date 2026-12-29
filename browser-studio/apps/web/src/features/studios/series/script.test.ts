import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { begin, move, parseScript, replaceScene, seriesDraft, selected, signature, status } from './script.ts';

it('imports plain paragraphs or Fountain episodes and shares cast references across voice tags', () => {
  const before = begin(false);
  const first = before.cast[0]!;
  first.name = 'Miranda';
  first.reference = {id:'portrait',blob:new Blob(['portrait']),name:'face.png'};
  const result = parseScript('# A\n\nEXT. STREET - DAWN\n\nMIRA (V.O.)\nHello.\n\n# B\n\nINT. TRAIN - DAY\n\nMIRA\nRight here.',before.cast);
  expect(result.episodes.map(ep=>ep.scenes[0]!.lines[0]!.role)).toEqual([first.id,first.id]);
  expect(result.cast[0]!.reference?.blob).toBe(first.reference.blob);
  expect(parseScript('A light glows.\n\nThe door opens.').episodes[0]!.scenes.map(s=>s.action)).toEqual(['A light glows.','The door opens.']);
  expect(()=>parseScript('  ')).toThrow(/Enter a script/);
  expect(()=>parseScript('Title: Alone')).toThrow(/scene/);
});

it('keeps complete takes through retry, edits and episode reorders, and invalidates only changed inputs', async () => {
  const show = begin(false);
  const ep = show.episodes[0]!;
  const [first,second] = ep.scenes;
  first!.takes.push({ id:'take1',file:new Blob(['one']),key:signature(show,first!) });
  second!.takes.push({ id:'take2',file:new Blob(['two']),key:signature(show,second!) });
  const next = replaceScene(show,ep,second!,{error:'test error'});
  expect(status(next,next.episodes[0]!.scenes[1]!)).toBe('Failed');
  expect(status(next,next.episodes[0]!.scenes[0]!)).toBe('Ready');
  show.cast[0]!.name = 'MINA';
  expect(status(show,first!)).toBe('Changed');
  expect(status(show,second!)).toBe('Ready');
  await seriesDraft('demo').save({...show,episodes:move(show.episodes,0,1)});
  const restored = (await seriesDraft('demo').load())!;
  const scene = restored.episodes[1]!.scenes[1]!;
  expect(await selected(restored,scene)!.file.text()).toBe('two');
});
