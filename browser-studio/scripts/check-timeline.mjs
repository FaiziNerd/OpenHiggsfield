// Assemble and decode an actual Editing Room export, including the embedded
// audio. Only the existing local fixtures are used and nothing is uploaded.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, downloadButton, exportMovie, frame, number, preview } from './editor-output.mjs';

const voice = join(root, 'docs/local-runs/speech.wav');
const inputs = ['amber-dunes.avif', 'after-hours.avif'].map(name => join(root, 'apps/web/public/reel', name));
const title = 'Daybreak';

async function soundCheck(video, reference) {
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const decoded = await ctx.decodeAudioData(await (await fetch(video.src)).arrayBuffer());
  const input = await ctx.decodeAudioData(Uint8Array.from(atob(reference), c => c.charCodeAt(0)).buffer);
  const expected = input.getChannelData(0), actual = decoded.getChannelData(0);
  function energy(pcm, ms) {
    let sum = 0;
    for (let i = ms * 48; i < ms * 48 + 240; i++) sum += pcm[i] ** 2;
    return Math.sqrt(sum / 240);
  }
  // Compare 5 ms envelopes over the audible range after the 0.25 s timeline
  // offset and 0.10 s source trim. Allow for encoder priming when estimating lag.
  let best = { correlation: -1 };
  for (let shift = -100; shift <= 100; shift++) {
    let dot = 0, xx = 0, yy = 0;
    for (let ms = 0; ms < 2200; ms += 5) {
      const a = energy(expected, 100 + ms), b = energy(actual, 250 + ms + shift);
      dot += a * b; xx += a * a; yy += b * b;
    }
    const correlation = dot / Math.sqrt(xx * yy);
    if (correlation > best.correlation) best = { shift, correlation, gain: Math.sqrt(yy / xx) };
  }
  const peak = samples => samples.reduce((v, sample) => Math.max(v, Math.abs(sample)), 0);
  return { ...best, leadingPeak: peak(actual.slice(0, 8000)), trailingPeak: peak(actual.slice(-8000)) };
}

await checkBrowser(async context => {
  const { width, page, button, goto, capture, write } = context;
  const slider = name => page.getByRole('slider', { name });
  await goto('#/assets');
  await page.getByLabel('Library files').setInputFiles([...inputs, voice]);
  for (const name of ['amber-dunes.jpg', 'after-hours.jpg', 'speech.wav']) await button('Select ' + name).click();
  await button('New edit').click();
  await page.getByLabel('Edit name').fill(title);
  await slider(/Seconds per still/).press('ArrowLeft');
  await slider(/Seconds per still/).press('ArrowLeft');
  assert.equal(await slider(/Seconds per still/).inputValue(), '2');
  await button('Open in Editing Room').click();
  const left = await preview(page, data => data.chroma > 10);
  const clips = page.locator('.track-picture .clip');
  await clips.first().click();
  await button('Later').click();
  assert.match(await clips.first().innerText(), /after-hours/);
  await button('Earlier').click();
  assert.match(await clips.first().innerText(), /amber-dunes/);
  const playhead = slider('Playhead');
  await playhead.click({ position: { x: 45, y: 5 } });
  await button('Cut here (S)').click();
  assert.equal(await clips.count(), 3);
  await button('Undo').click();
  assert.equal(await clips.count(), 2);
  await button('Redo').click();
  assert.equal(await clips.count(), 3);
  await button('Undo').click();
  await button('Transition 1 · Cut').click();
  await page.getByLabel('Transition', { exact: true }).selectOption('black');
  await button('Done').click();
  await button('Transition 1 · Dip to black · 0.5 s').waitFor();
  const black = await preview(page, data => Math.max(...data.rgb) < 2);
  await page.locator('.clip-audio').click();
  await number(page, 'Start (s)', .25);
  await slider(/Starts inside the file/).press('ArrowRight');
  const length = slider(/^Length/);
  for (let i = 0; i < 8 && +await length.inputValue() > 2.7; i++) await length.press('PageDown');
  assert.ok(+await length.inputValue() >= 2.3 && +await length.inputValue() <= 2.7);
  for (let i = 0; i < 10; i++) await slider(/^Volume/).press('ArrowLeft');
  assert.equal(+await slider(/^Volume/).inputValue(), .5);
  const captions = page.locator('.caption-tools');
  await captions.locator('input[type=file]').setInputFiles({
    name: 'guide.srt', mimeType: 'application/x-subrip', buffer: Buffer.from('1\n00:00:00,250 --> 00:00:01,250\nMorning\n'),
  });
  await page.getByLabel('Caption text').fill('First light');
  await page.getByLabel('Caption style').selectOption('yellow');
  await number(page, 'End (s)', 1);
  const srt = (await downloadButton(page, button('Export SRT'))).toString();
  assert.match(srt, /00:00:00,250 --> 00:00:01,000\s+First light/);
  const vtt = (await downloadButton(page, button('Export VTT'))).toString();
  assert.match(vtt, /00:00:00\.250 --> 00:00:01\.000\s+First light/);
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  await button('Transition 1 · Dip to black · 0.5 s').waitFor();
  assert.equal(await playhead.getAttribute('aria-valuemax'), '3.5');
  assert.ok(delta(left, await preview(page, d => d.chroma > 10)) < 1);
  await playhead.press('End');
  const right = await preview(page, data => data.chroma > 10 && delta(left, data) > 10);
  await page.locator('.clip-caption').click();
  const caption = await preview(page, data => data.yellow > left.yellow + 10);
  await page.locator('.edit-view').scrollIntoViewIfNeeded();
  await capture('timeline');
  await button('Play').click();
  await page.waitForFunction(() => +document.querySelector('.ruler').getAttribute('aria-valuenow') > .45);
  await button('Pause').click();
  const { video, info, bytes } = await exportMovie(context, title, 3.5, true, 3);
  const one = await video.evaluate(frame, .125);
  const subtitle = await video.evaluate(frame, .625);
  await capture('export-caption');
  const gap = await video.evaluate(frame, 1.754);
  const two = await video.evaluate(frame, 2.875);
  const audio = await video.evaluate(soundCheck, (await readFile(voice)).toString('base64'));
  const colors = [delta(left, one), delta(right, two), delta(black, gap), delta(caption, subtitle)];
  console.log(width, 'frame differences', colors, 'audio', audio);
  assert.ok(colors.every(error => error < 5));
  assert.ok(subtitle.yellow > one.yellow + 10);
  assert.ok(audio.correlation > .95 && Math.abs(audio.shift) < 42);
  assert.ok(Math.abs(audio.gain - .5) < .05);
  assert.ok(audio.leadingPeak < .001 && audio.trailingPeak < .001);
  await page.getByRole('link', { name: 'Reopen edit', exact: true }).click();
  await button('Transition 1 · Dip to black · 0.5 s').waitFor();
  assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), title);
  if (width === 1440 && process.env.STUDIO_SCREEN_DIR)
    await writeFile(join(process.env.STUDIO_SCREEN_DIR, 'daybreak.mp4'), bytes);
  await write('decoded', { info, srt, vtt, preview: { left, right, black, caption }, frames: { one, two, gap, subtitle }, colors, audio });
});
