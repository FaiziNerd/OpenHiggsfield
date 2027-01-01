// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDraft } from './draft.ts';

afterEach(() => { cleanup(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear(); });
const form = (keep: string, prompt = '') => renderHook(() => useDraft({ kind: 'audio', from: 'audio/speech', keep, prompt })).result;
const type = (keep: string, text: string, linked = '') => { const draft = form(keep, linked); act(() => draft.current.setPrompt(text)); cleanup(); };

it('keeps typed text for each tab until it is cleared', () => {
  type('audio/speech', 'The last ferry home');
  type('audio/music', 'Slow piano');
  expect(form('audio/speech').current.prompt).toBe('The last ferry home');
  expect(form('audio/music').current.prompt).toBe('Slow piano');
  cleanup();
  type('audio/speech', '');
  expect(form('audio/speech').current.prompt).toBe('');
});

it('shows the text of a link without replacing what was typed', () => {
  type('image', 'My own words');
  expect(form('image', 'From a link').current.prompt).toBe('From a link');
  cleanup();
  expect(form('image').current.prompt).toBe('My own words');
  cleanup();
  type('image', 'From a link, at night', 'From a link');
  expect(form('image').current.prompt).toBe('From a link, at night');
});

it('still works where the browser blocks storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Denied', 'SecurityError'); });
  const draft = form('image');
  act(() => draft.current.setPrompt('A red kite'));
  expect(draft.current.prompt).toBe('A red kite');
});
