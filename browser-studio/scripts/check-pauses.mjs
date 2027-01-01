// Cut the pauses out of a real movie, export it and measure where every sound and picture ended up.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, downloadButton, frame } from './editor-output.mjs';

const rate = 48000;
function wav(seconds, sample) {
  const n = seconds * rate; const file = Buffer.alloc(44 + n * 2);
  file.write('RIFF'); file.writeUInt32LE(file.length - 8, 4); file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24); file.writeUInt32LE(rate * 2, 28); file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) file.writeInt16LE(Math.round(32767 * sample(i / rate)), 44 + i * 2);
  return file;
}
const tone = (hz, t) => Math.sin(2 * Math.PI * hz * t);
// Three "words" with a pause of 1.6 s and one of 1 s between them. Pictures change at 2 and 4 seconds.
const words = [[.2, 1.6, 440], [3.2, 4.4, 880], [5.4, 6, 1320]];
const voice = wav(6, t => words.reduce((v, [from, to, hz]) => v + (t >= from && t < to ? .4 * tone(hz, t) : 0), 0));
const music = wav(6, t => .08 * tone(3000, t));
const stills = ['amber-dunes.avif', 'after-hours.avif', 'night-crossing.avif'].map(n => join(root, 'apps/web/public/reel', n));

/** When each pitch is heard, from its strength in 10 ms steps. */
async function pitches(bytes, list) {
  const file = Uint8Array.from(atob(bytes), c => c.charCodeAt(0));
  const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(file.buffer);
  const pcm = sound.getChannelData(0);
  return list.map(hz => {
    const heard = [];
    for (let at = 0; at + 480 <= pcm.length; at += 480) {
      let re = 0, im = 0;
      for (let i = 0; i < 480; i++) { const p = 2 * Math.PI * hz * i / 48000; re += pcm[at + i] * Math.cos(p); im += pcm[at + i] * Math.sin(p); }
      heard.push(Math.hypot(re, im) / 240);
    }
    const loud = Math.max(...heard) / 2; const on = heard.map(v => v > loud);
    const from = on.indexOf(true), to = on.lastIndexOf(true) + 1;
    return { hz, from: from / 100, to: to / 100, gaps: on.slice(from, to).filter(v => !v).length };
  });
}

await checkBrowser(async ({ page, width, goto, button, capture, write }) => {
  const slider = name => page.getByRole('slider', { name });
  const look = (bytes, times) => page.evaluate(async ({ data, times, source }) => {
    const read = (0, eval)('(' + source + ')');
    const video = document.createElement('video'); video.muted = true;
    video.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'video/mp4' }));
    const frames = []; for (const t of times) frames.push(await read(video, t));
    return { frames, duration: video.duration };
  }, { data: bytes.toString('base64'), times, source: frame.toString() });

  // Make a talking clip with the studio itself, so its picture and sound share one file.
  await goto('#/assets');
  await page.getByLabel('Library files').setInputFiles(stills);
  await button('Select night-crossing.avif').waitFor();
  await page.getByLabel('Library files').setInputFiles({ name: 'voice.wav', mimeType: 'audio/wav', buffer: voice });
  for (const name of [...stills.map(s => s.split(/[\\/]/).at(-1)), 'voice.wav']) await button('Select ' + name).click();
  await button('New edit').click();
  await page.getByLabel('Edit name').fill('Talk');
  for (let i = 0; i < 2; i++) await slider(/Seconds per still/).press('ArrowLeft');
  assert.equal(await slider(/Seconds per still/).inputValue(), '2');
  await button('Open in Editing Room').click();
  const talk = await downloadButton(page, button('Export'), 90000);

  await button('Edits').click();
  await button('New edit').click();
  await page.getByText('Start with a clip or a picture').waitFor();
  const add = async (label, file) => {
    await button(label).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file);
  };
  await add('Add clips', { name: 'talk.mp4', mimeType: 'video/mp4', buffer: talk });
  await page.locator('.track-picture .clip').waitFor();
  await add('Add sound', { name: 'music.wav', mimeType: 'audio/wav', buffer: music });
  await page.locator('.clip-audio').waitFor();

  const panel = page.getByRole('region', { name: 'Pauses' });
  await panel.getByRole('checkbox', { name: 'music.wav' }).uncheck();
  await panel.getByRole('button', { name: 'Find pauses' }).click();
  await panel.getByRole('button', { name: 'Remove 2 pauses' }).waitFor();
  assert.equal(await page.locator('.pause-mark[aria-pressed=true]').count(), 2);
  for (const close of await page.locator('.toast button').all()) await close.click().catch(() => {});
  await panel.getByRole('button', { name: 'Cancel' }).scrollIntoViewIfNeeded();
  await capture('pauses');
  await panel.getByRole('button', { name: 'Remove 2 pauses' }).click();
  assert.equal(await page.locator('.track-picture .clip').count(), 3);
  await button('Undo').click();
  assert.equal(await page.locator('.track-picture .clip').count(), 1);
  await button('Redo').click();
  assert.equal(await page.locator('.track-picture .clip').count(), 3);
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  await page.locator('.track-picture .clip').nth(2).waitFor();
  const movie = await downloadButton(page, button('Export'), 90000);

  // The cuts leave .15 s on each side: 1.75 to 3.05 and 4.55 to 5.25. Two of six seconds go.
  const heard = await page.evaluate(`(${pitches})(${JSON.stringify(movie.toString('base64'))}, [440, 880, 1320, 3000])`);
  const expected = [[.2, 1.6], [1.9, 3.1], [3.4, 4], [0, 4]];
  const before = await look(talk, [.5, 3.1, 4.5]);
  const after = await look(movie, [.5, 1.9, 2.55, 2.85, 3.8]);
  const [one, two, three] = before.frames;
  const pictures = [one, two, two, three, three].map((want, i) => delta(want, after.frames[i]));
  console.log(width, 'seconds', after.duration, 'heard', JSON.stringify(heard), 'frame differences', pictures);
  assert.ok(delta(one, two) > 8 && delta(two, three) > 8, 'The test pictures look too similar');
  assert.ok(pictures.every(d => d < 5));
  assert.ok(Math.abs(after.duration - 4) < .09);
  expected.forEach(([from, to], i) => {
    assert.ok(Math.abs(heard[i].from - from) <= .05 && Math.abs(heard[i].to - to) <= .05, JSON.stringify(heard[i]));
    assert.equal(heard[i].gaps, 0, heard[i].hz + ' Hz was interrupted');
  });
  await write('measured', { seconds: after.duration, heard, pictures });
});
