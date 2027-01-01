// Two existing local narration WAVs exercise the full-length audio track and a
// shot-linked cue. Nothing is synthesized, sent or downloaded from a provider.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, downloadButton, downloadProject, frame, verifyMovie } from './editor-output.mjs';

const paths = ['apps/web/public/reel/amber-dunes.avif', 'apps/web/public/reel/after-hours.avif',
  'docs/local-runs/speech.wav', 'docs/local-runs/canvas.wav'].map(path => join(root, path));
const sources = await Promise.all(paths.map(path => readFile(path)));
const words = ['Crossing the dunes.', 'A car takes the last bend.'];
const title = 'Last bend';
async function measure(video, references) {
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const result = await ctx.decodeAudioData(await (await fetch(video.src)).arrayBuffer());
  const actual = result.getChannelData(0);
  const inputs = await Promise.all(references.map(s => ctx.decodeAudioData(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer)));
  const sample = (data, ms) => {
    let energy = 0;
    for (let i = ms * 48; i < ms * 48 + 240; i++) energy += data[i] ** 2;
    return Math.sqrt(energy);
  };
  const compare = (audio, start, length) => {
    const expected = audio.getChannelData(0);
    let best = { correlation: -1 };
    for (let shift = -80; shift <= 80; shift++) {
      let xx = 0, yy = 0, xy = 0;
      for (let ms = 0; ms < length; ms += 5) {
        const x = sample(expected, ms), y = sample(actual, start + ms + shift);
        xx += x*x; yy += y*y; xy += x*y;
      }
      const correlation = xy / Math.sqrt(xx * yy);
      if (correlation > best.correlation) best = { shift, correlation, gain: Math.sqrt(yy / xx) };
    }
    return best;
  };
  const peak = (a, b) => actual.slice(a * 48, b * 48).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  return { score: compare(inputs[0], 200, 3700), cue: compare(inputs[1], 4500, 1400), opening: peak(0, 120), gap: peak(4250, 4400) };
}

await checkBrowser(async context => {
  const { page, button, goto, capture, write, width, link } = context;
  const input = name => page.getByLabel(name, { exact: true });
  const slider = name => page.getByRole('slider', { name, exact: true });
  const upload = async (target, index) => {
    await target.click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(paths[index]);
  };
  const adjust = async (name, key, count, expected) => {
    for (let i = 0; i < count; i++) await slider(name).press(key);
    assert.equal(+await slider(name).inputValue(), expected, name);
  };
  const view = input('Animatic preview');
  const shot = async (index, previous) => {
    await button('Go to shot ' + index).click();
    for (let i = 0; i < 50; i++) {
      const current = await view.evaluate(frame);
      if (current.chroma > 10 && (!previous || delta(current, previous) > 10)) return current;
      await page.waitForTimeout(80);
    }
    throw Error('Animatic did not change to shot ' + index);
  };
  await goto('#/storyboard-generator?mode=animatic');
  await page.getByRole('tab', { name: 'Manual' }).click();
  await page.getByRole('textbox', { name: 'One frame per line' }).fill(words.toReversed().join('\n'));
  page.once('dialog', dialog => dialog.accept());
  await button('Rebuild storyboard').click();
  await input('Project title').fill(title);
  const slots = page.locator('.story-stage .slot-ask');
  await upload(slots.first(), 1);
  await upload(slots.first(), 0);
  await upload(button('Add soundtrack'), 2);
  await adjust('Soundtrack volume', 'PageDown', 1, 25);
  await adjust('Soundtrack delay', 'ArrowRight', 4, .2);
  await upload(button('Add shot audio 1'), 3);
  await adjust('Shot audio 1 volume', 'PageDown', 3, 70);
  await adjust('Shot audio 1 delay', 'ArrowRight', 10, .5);
  await button('Move frame 1 later').click();
  assert.equal(await input('Action 2').inputValue(), words[1]);
  assert.equal(+await slider('Shot audio 2 delay').inputValue(), .5);
  await input('Seconds 1').selectOption('4');
  await input('Seconds 2').selectOption('2');
  await page.getByText(/1.50 s used of/).waitFor();
  await page.locator('.story-sound').last().scrollIntoViewIfNeeded();
  await capture('cue');
  await button('Preview & export').click();
  const first = await shot(1);
  const second = await shot(2, first);
  assert.match(await page.locator('.story-review').innerText(), /Frame 2 · 2 audio clips/);
  assert.equal(+await slider('Animatic position').inputValue(), 4);
  await button('Play animatic').click();
  await page.waitForFunction(() => +document.querySelector('[aria-label="Animatic position"]').value > 4.22);
  await button('Pause animatic').click();
  await capture('preview');
  await button('Go to shot 1').click();
  assert.equal(+await slider('Animatic position').inputValue(), 0);
  await button('Export animatic').click();
  await page.getByRole('button', { name: /^Stop ·/ }).click();
  await button('Export animatic').waitFor();
  const bytes = await downloadButton(page, button('Export animatic'), 90000);
  await button('Open in Editing Room').click();
  await page.locator('.track-score .clip-audio').waitFor();
  const editor = page.url();
  await page.reload();
  await page.locator('.track-score .clip-audio').waitFor();
  const { video, info } = await verifyMovie(context, bytes, title, 6, true, 0);
  const differences = [delta(first, await video.evaluate(frame, .25)), delta(second, await video.evaluate(frame, 4.25))];
  assert.ok(differences.every(x => x < 5), JSON.stringify(differences));
  const audio = await video.evaluate(measure, sources.slice(2).map(b => b.toString('base64')));
  console.log(width, 'animatic', info, differences, audio);
  for (const [part, gain] of [[audio.score, .25], [audio.cue, .70]]) {
    assert.ok(Math.abs(part.shift) < 40 && part.correlation > .95 && Math.abs(part.gain - gain) < .05);
  }
  assert.ok(audio.opening < .001 && audio.gap < .001);
  await link('Reopen edit').click();
  await page.waitForURL(editor);
  const cue = page.locator('.track-sound .clip-audio, .track-audio .clip-audio');
  await page.locator('.track-score .clip-audio').click();
  assert.equal(+await input('Start (s)').inputValue(), .2);
  await cue.click();
  assert.equal(+await input('Start (s)').inputValue(), 4.5);
  await page.locator('.track-picture .clip').first().click();
  await adjust('Length', 'ArrowLeft', 5, 3.5);
  await cue.click();
  assert.equal(+await input('Start (s)').inputValue(), 4);
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await capture('linked');
  await link('Share editable timeline').click();
  const editable = await downloadProject(page, button('Save editable timeline'));
  let offset = editable.readUInt32BE(8) + 12;
  const data = JSON.parse(editable.toString('utf8', 12, offset));
  assert.deepEqual(data.sounds.map(s => [s.start, s.follow.shot, s.volume, s.follow.delay]), [[.2, null, .25, .2], [4, 1, .7, .5]]);
  assert.deepEqual(data.captions.map(c => [c.start, c.text]), [[0, words[0]], [3.5, words[1]]]);
  assert.equal(data.files.length, 4);
  for (const [i, file] of data.files.entries()) {
    assert.ok(sources[i].equals(editable.subarray(offset, offset + file.size)));
    offset += file.size;
  }
  assert.equal(offset, editable.length);
  if (width === 1440 && process.env.STUDIO_SCREEN_DIR) await writeFile(join(process.env.STUDIO_SCREEN_DIR, 'last-bend.mp4'), bytes);
  await write('animatic', { info, differences, audio, afterTrim: { cues: data.sounds, captions: data.captions, originalFiles: 4 } });
});
