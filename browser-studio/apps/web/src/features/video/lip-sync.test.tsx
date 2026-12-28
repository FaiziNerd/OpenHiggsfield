// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PortraitStudio } from './lip-sync.tsx';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:' + Math.random());
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);
function setup() {
  const { container } = render(<PortraitStudio id={null}/>);
  const [portrait, recording] = container.querySelectorAll('.slot');
  const change = () => fireEvent.drop(recording!, { dataTransfer: { files: [new File([''], 'quiet.wav', { type: 'audio/wav' })] } });
  fireEvent.drop(portrait!, { dataTransfer: { files: [new File([''], 'blank.png', { type: 'image/png' })] } });
  change();
  const button = screen.getByRole('button', { name: 'Animate portrait locally' }) as HTMLButtonElement;
  return { button, change, portrait: portrait!, audio: container.querySelector('audio')! };
}
it('requires fresh permission after a recording change', () => {
  const { button, change } = setup();
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(button.disabled).toBe(false);
  change();
  expect(button.disabled).toBe(true);
});
it('rejects a short recording and accepts a matching clip length', () => {
  const { button, audio } = setup();
  fireEvent.click(screen.getByRole('checkbox'));
  Object.defineProperty(audio, 'duration', { value: 4 });
  fireEvent.loadedMetadata(audio);
  expect(button.disabled).toBe(true);
  expect(screen.getByRole('alert').textContent).toContain('too short');
  fireEvent.change(screen.getByLabelText('Lip sync duration'), { target: { value: '3' } });
  expect(button.disabled).toBe(false);
});

it('keeps the recording and clears permission when the portrait changes', () => {
  const { button, portrait, audio } = setup();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.drop(portrait, { dataTransfer: { files: [new File([''], 'another.png', { type: 'image/png' })] } });
  expect(audio.isConnected).toBe(true);
  expect(button.disabled).toBe(true);
});
