// Use the actual six-second Storyboard composition and verify the audio after
// replacing its last two seconds. Never request an inference model or paid service.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, downloadProject, exportMovie, frame } from './editor-output.mjs';

const path = join(root, 'docs/animatic/last-bend.mp4');
const original = await readFile(path);
const inputs = ['after-hours.avif', 'amber-dunes.avif'].map(file => join(root, 'apps/web/public/reel', file));
async function correlation(video, expected) {
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const decoded = await ctx.decodeAudioData(await (await fetch(video.src)).arrayBuffer());
  const data = decoded.getChannelData(0);
  const envelope = [];
  for (let i = 0; i < 6 * 48000; i += 240) {
    let total = 0;
    for (let j = i; j < i + 240; j++) total += data[j] ** 2;
    envelope.push(Math.sqrt(total / 240));
  }
  if (!expected) return envelope;
  let xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < envelope.length; i++) {
    xx += expected[i] ** 2; yy += envelope[i] ** 2; xy += envelope[i] * expected[i];
  }
  return { correlation: xy / Math.sqrt(xx * yy), level: Math.sqrt(yy / xx) };
}

await checkBrowser(async context => {
  const { page, width, button, link, goto, capture, write } = context;
  const control = name => page.getByLabel(name, { exact: true });
  const tab = name => page.getByRole('tab', { name, exact: true });
  const range = name => page.getByRole('slider', { name, exact: true });
  const upload = async (target, files) => {
    await target.click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(files);
  };
  await goto('#/katana');
  await upload(page.locator('.cut-source .slot-ask'), path);
  await upload(button('Add pictures'), inputs);
  await capture('reference');
  const reference = control('Reference preview');
  const audio = await reference.evaluate(correlation);
  const originalStart = await reference.evaluate(frame, .5);
  const originalEnd = await reference.evaluate(frame, 5.6);
  await button('Find cuts').click();
  await button('Stop').click();
  await button('Find cuts').click();
  await button('Rebuild segments').waitFor({ timeout: 45000 });
  await page.locator('.cut-progress').waitFor({ state: 'hidden', timeout: 45000 });
  const parts = page.locator('.cut-parts article');
  assert.equal(await parts.count(), 2, await page.locator('.cut-parts').innerText());
  assert.equal(await range('Cut 1').inputValue(), '4');
  await tab('Equal lengths').click();
  await button('Rebuild segments').click();
  assert.equal(await parts.count(), 4);
  assert.equal(await range('Cut 1').inputValue(), '1.5');
  await tab('Detect changes').click();
  await button('Rebuild segments').click();
  await range('Cut 1').press('ArrowLeft');
  assert.equal(await range('Cut 1').inputValue(), '3.999');
  await range('Cut 1').press('ArrowRight');
  await button('Review segment 2').click();
  const cursor = range('Reference position');
  for (let i = 0; i < 20; i++) await cursor.press('ArrowRight');
  assert.equal(await cursor.inputValue(), '5');
  await button('Split at playhead').click();
  assert.equal(await parts.count(), 3);
  await button('Join after segment 2').click();
  assert.equal(await parts.count(), 2);
  await button('Split at playhead').click();
  assert.equal(await parts.count(), 3);
  await control('Picture for segment 1').selectOption({ index: 0 });
  await control('Picture for segment 2').selectOption({ index: 1 });
  await control('Picture for segment 3').selectOption({ index: 2 });
  await control('Motion for segment 2').selectOption('dolly-in');
  await control('Motion for segment 3').selectOption('arc-left');
  // A single failed picture decode must not discard completed or pending moves.
  await page.evaluate(() => {
    const decode = window.createImageBitmap;
    window.createImageBitmap = async () => { window.createImageBitmap = decode; throw Error('Simulated picture decode failure'); };
  });
  await button('Prepare remaining moves · 2').click();
  await page.locator('.cut-progress').waitFor({ state: 'hidden', timeout: 60000 });
  const stable = await control('Move 3').getAttribute('src');
  assert.ok(stable?.startsWith('blob:'));
  assert.ok(await button('Open in Editing Room').isDisabled());
  await button('Retry segment 2').scrollIntoViewIfNeeded();
  await capture('retry');
  await button('Retry segment 2').click();
  await page.locator('.cut-progress').waitFor({ state: 'hidden', timeout: 60000 });
  assert.equal(await control('Move 3').getAttribute('src'), stable);
  const previews = await Promise.all([control('Move 2').evaluate(frame, .1), control('Move 3').evaluate(frame, .6)]);
  assert.ok(delta(...previews) > 10);
  await capture('ready');
  await button('Open in Editing Room').click();
  await page.locator('.track-score .clip-audio').waitFor();
  await page.reload();
  await page.locator('.track-score .clip-audio').waitFor();
  assert.equal(await page.locator('.track-picture .clip').count(), 3);
  await capture('timeline');
  const title = 'Match cuts · last-bend.mp4';
  const { video, info } = await exportMovie(context, title, 6, true, 0);
  const sound = await video.evaluate(correlation, audio);
  const previous = await video.evaluate(frame, .5);
  const middle = await video.evaluate(frame, 4.1);
  const end = await video.evaluate(frame, 5.6);
  const errors = [delta(previous, originalStart), delta(middle, previews[0]), delta(end, previews[1])];
  console.log(width, 'Match cuts', info, sound, errors);
  assert.ok(sound.correlation > .98 && Math.abs(sound.level - 1) < .03);
  assert.ok(errors.every(e => e < 5) && delta(end, originalEnd) > 10);
  await link('Reopen edit').click();
  await link('Share editable timeline').click();
  const edit = await downloadProject(page, button('Save editable timeline'));
  const at = 12 + edit.readUInt32BE(8), data = JSON.parse(edit.toString('utf8', 12, at));
  assert.deepEqual(data.clips.map(c => [c.start, c.length, c.volume]), [[0, 4, 0], [4, 1, 0], [5, 1, 0]]);
  assert.ok(edit.subarray(at, at + original.length).equals(original));
  assert.equal(data.files.length, 4);
  assert.equal(data.files[3].type, 'audio/wav');
  assert.equal(data.sounds[0].length, 6);
  await write('cuts', { info, detected: 4, fixed: 1.5, manual: 5, errors, sound, failedSegment: 2, preservedSegment: 3, timeline: data.clips, soundtrack: data.sounds[0] });
});
