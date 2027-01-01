// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Character from './index.tsx';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('asks before closing an element with unsaved changes', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<Character path={[]} query={new URLSearchParams()} />);
  const create = () => fireEvent.click(screen.getByRole('button', { name: 'Create an element' }));
  const dialog = () => document.querySelector('dialog');
  create();
  fireEvent(dialog()!, new Event('cancel', { cancelable: true }));
  expect(confirm).not.toHaveBeenCalled();
  expect(dialog()).toBeNull();

  create();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mara' } });
  fireEvent(dialog()!, new Event('cancel', { cancelable: true }));
  fireEvent.mouseDown(dialog()!);
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Mara');

  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(dialog()).toBeNull();
});
