// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { addClip, keep, newEdit, type Edit } from '@openhiggsfield/studio-core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { LoudnessTools } from './loudness.tsx';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

/** Stands in for the browser's mixer and returns one second of a 1 kHz tone. */
function mixer(level: number) {
  const samples = () => Float32Array.from({ length: 48000 }, (_, i) => level * Math.sin(2 * Math.PI * i / 48));
  vi.stubGlobal('OfflineAudioContext', class {
    decodeAudioData = async () => ({ duration: 4 });
    createBufferSource = () => ({ start() {}, connect: () => ({ connect() {} }) });
    createGain = () => ({ gain: { setValueAtTime() {} } });
    startRendering = async () => {
      const channels = [samples(), samples()];
      return { sampleRate: 48000, numberOfChannels: 2, getChannelData: (i: number) => channels[i] };
    };
  });
}
async function open(level: number) {
  mixer(level);
  const first = addClip(newEdit(), { name: 'Song', kind: 'audio', assetId: await keep(new Blob(['a'])), full: 4, length: 4 });
  let current = first;
  function Panel() {
    const [edit, set] = useState<Edit>(first);
    current = edit;
    return <LoudnessTools edit={edit} put={set} />;
  }
  render(<Panel />);
  return () => current;
}
const check = () => fireEvent.click(screen.getByRole('button', { name: 'Check loudness' }));
const choose = (value: string) => fireEvent.change(screen.getByLabelText('Export loudness'), { target: { value } });

test('warns about a mix that will distort, then shows what the export will be', async () => {
  const edit = await open(1.6);
  check();
  expect(await screen.findByText(/Peaks above 0 dB will distort/, {}, { timeout: 4000 })).toBeTruthy();
  expect(screen.getByText(/peak \+4\.1 dB/)).toBeTruthy();
  choose('peak');
  expect(edit().loudness).toBe('peak');
  expect(screen.queryByText(/peak \+4\.1 dB/)).toBeNull();
  check();
  expect(await screen.findByText(/^Export: .*peak −1\.0 dB$/, {}, { timeout: 4000 })).toBeTruthy();
  expect(screen.queryByText(/will distort/)).toBeNull();
  choose('');
  expect(edit().loudness).toBeUndefined();
});

test('shows the level reached for a target, and says so when there is nothing to hear', async () => {
  const edit = await open(.05);
  choose('-23');
  expect(edit().loudness).toBe(-23);
  check();
  expect(await screen.findByText(/^Export: −23\.0 LUFS/, {}, { timeout: 4000 })).toBeTruthy();
  expect(screen.queryByText(/to get closer/)).toBeNull();
  mixer(.004);
  choose('-16');
  check();
  expect(await screen.findByText(/as far as a very quiet mix is raised/, {}, { timeout: 4000 })).toBeTruthy();
  mixer(0);
  choose('-14');
  check();
  expect(await screen.findByText('There is no sound to measure.', {}, { timeout: 4000 })).toBeTruthy();
});
