import { expect, it } from 'vitest';
import * as Y from 'yjs';
import { editText, roomProject } from './room.tsx';

it('merges simultaneous changes from two writers and saves a fresh storyboard', () => {
  const a = new Y.Doc(), b = new Y.Doc();
  a.getArray('shots').push(['shot']);
  editText(a.getText('shot'), 'Moon');
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  editText(a.getText('shot'), 'Full Moon');
  editText(b.getText('shot'), 'Moon rises');
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  expect(roomProject(a).shots[0]!.action).toBe('Full Moon rises');
  expect(roomProject(b).shots[0]!.action).toBe('Full Moon rises');
  expect(roomProject(a).id).not.toBe(roomProject(b).id);
});
