// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { newShot } from '@openhiggsfield/studio-core';
import { BeatCuts } from './beat-cuts.tsx';
import type { DraftSound } from './sound.tsx';

const RATE = 22050;
/** Short drum hits at 120 BPM from a quarter of a second. */
function clicks(seconds: number) {
  const out = new Float32Array(seconds * RATE);
  let seed = 5;
  for (let t = .25; t < seconds; t += .5) {
    const from = Math.round(t * RATE);
    for (let i = 0; i < 2000 && from + i < out.length; i++) out[from + i] = Math.exp(-i / 300) * (((seed = (seed * 16807) % 2147483647) / 2147483647) - .5);
  }
  return out;
}
const decoded = clicks(20);
class Offline { decodeAudioData = vi.fn(async () => ({ numberOfChannels: 2, sampleRate: RATE, getChannelData: () => decoded })); }
const score = (delay = 0): DraftSound => ({ file: { blob: new Blob(['x'], { type: 'audio/wav' }), url: 'blob:score', name: 'loop.wav', kind: 'audio' }, full: 20, volume: 1, delay });
const shots = [3, 3, 4, 2].map((durationSec, i) => newShot({ title: 'Frame ' + (i + 1), durationSec, action: 'Shot ' + i }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('stays hidden until there is a soundtrack', () => {
  const { container } = render(<BeatCuts shots={shots} apply={() => {}} />);
  expect(container.textContent).toBe('');
});

it('finds the tempo, previews the new cuts and applies them in one change', async () => {
  vi.stubGlobal('OfflineAudioContext', Offline);
  const apply = vi.fn();
  render(<BeatCuts shots={shots} score={score()} apply={apply} />);
  fireEvent.click(screen.getByRole('button', { name: 'Find the beat' }));
  expect(await screen.findByText(/Steady beat at 120 BPM/)).toBeTruthy();
  expect((screen.getByLabelText('Tempo (BPM)') as HTMLInputElement).value).toBe('120');
  fireEvent.change(screen.getByLabelText('First beat (s)'), { target: { value: '0.25' } });
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Beat grid with 4 cuts over 12.25 seconds');
  expect(screen.getAllByText(/cut on beat/).map(e => e.textContent)).toEqual(['cut on beat 7', 'cut on beat 13', 'cut on beat 21', 'cut on beat 25']);
  fireEvent.click(screen.getByRole('button', { name: 'Move cuts onto the beat' }));
  expect(apply).toHaveBeenCalledWith([3.25, 3, 4, 2]);

  fireEvent.click(screen.getByRole('button', { name: 'Half tempo' }));
  expect((screen.getByLabelText('Tempo (BPM)') as HTMLInputElement).value).toBe('60');
  fireEvent.click(screen.getByRole('button', { name: 'Half tempo' }));
  fireEvent.click(screen.getByRole('tab', { name: '8 beats' }));
  expect(screen.getByRole('alert').textContent).toMatch(/Choose fewer beats/);
  expect((screen.getByRole('button', { name: 'Move cuts onto the beat' }) as HTMLButtonElement).disabled).toBe(true);
});

it('counts beats from the soundtrack delay and says when the film outlasts it', async () => {
  vi.stubGlobal('OfflineAudioContext', Offline);
  render(<BeatCuts shots={shots} score={{ ...score(2), full: 8 }} apply={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Find the beat' }));
  await screen.findByText(/Steady beat/);
  fireEvent.change(screen.getByLabelText('First beat (s)'), { target: { value: '0.25' } });
  fireEvent.click(screen.getByRole('tab', { name: '1 beat' }));
  expect(screen.getAllByText(/cut on beat|before the music/)[0]!.textContent).toBe('cut on beat 3');
  expect(screen.getByText(/past the end of the soundtrack/).textContent).toBe('The film runs 2.25 s past the end of the soundtrack.');
});

it('explains a soundtrack the browser cannot decode', async () => {
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => { throw Error('bad'); }; });
  render(<BeatCuts shots={shots} score={score()} apply={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Find the beat' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/could not decode/);
});
