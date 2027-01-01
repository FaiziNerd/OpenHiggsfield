// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { elements } from '@openhiggsfield/studio-core';
import { PromptBox } from './composer.tsx';

beforeAll(async () => {
  for (const name of ['Mira', 'Milo']) await elements.save({ id: name, kind: 'character', name, note: '', images: [], createdAt: 1 } as never);
});
afterEach(cleanup);

function Box() {
  const [prompt, setPrompt] = useState('');
  return <PromptBox draft={{ prompt, setPrompt }} placeholder="Say" improve={false} />;
}
const type = async () => {
  render(<Box />);
  const box = screen.getByRole('textbox', { name: 'Prompt' }) as HTMLTextAreaElement;
  fireEvent.change(box, { target: { value: '@Mi', selectionStart: 3 } });
  const names = (await screen.findAllByRole('option')).map(o => o.textContent!.replace('character', ''));
  return { box, names };
};

it('chooses an element with the arrows and inserts it with Enter or Tab', async () => {
  for (const key of ['Enter', 'Tab']) {
    const { box, names } = await type();
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[1]!.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1]!.id);
    fireEvent.keyDown(box, { key });
    expect(box.value).toBe(`@${names[1]} `);
    cleanup();
  }
});
it('wraps from the first element to the last', async () => {
  const { box, names } = await type();
  fireEvent.keyDown(box, { key: 'ArrowUp' });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(box.value).toBe(`@${names.at(-1)} `);
});
it('leaves Enter to an input method that is still composing', async () => {
  const { box } = await type();
  fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
  expect(box.value).toBe('@Mi');
});
