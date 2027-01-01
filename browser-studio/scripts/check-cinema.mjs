// A staged camera move rendered to real PNG and MP4 files with the browser's
// local 3D renderer. No inference, external media or remote service is used.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { createFile, MP4BoxBuffer } from 'mp4box';
import { checkBrowser } from './check-browser.mjs';
import { delta, downloadButton, downloadProject, frame } from './editor-output.mjs';

function inspect(bytes) {
  const file = createFile(false);
  file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(Uint8Array.from(bytes).buffer, 0), true);
  file.flush();
  const tracks = file.getInfo();
  assert.equal(tracks.audioTracks.length, 0);
  const video = tracks.videoTracks[0];
  assert.deepEqual([video.video.width, video.video.height, video.duration / video.timescale, video.nb_samples], [1280, 720, 3, 72]);
  return { ...video.video, codec: video.codec, frames: video.nb_samples, duration: 3 };
}
await checkBrowser(async ({ page, width, button, capture, write, goto }) => {
  const title = 'Arrival study';
  const label = name => page.getByLabel(name, { exact: true });
  const tab = name => page.getByRole('tab', { name, exact: true });
  const input = async (name, value) => {
    const field = page.getByRole('spinbutton', { name, exact: true });
    await field.fill(String(value)); await field.press('Tab');
    assert.equal(+await field.inputValue(), value);
  };
  const exportFilm = async () => {
    await button('Export').scrollIntoViewIfNeeded();
    await button('Export').click();
    return JSON.parse(await downloadProject(page, button('Project with all files')));
  };
  const openStage = async () => {
    await button('Block in 3D').click();
    await label('View through camera').waitFor();
  };
  const camera = label('View through camera');
  const position = label('Camera position in time');
  const filmFrame = page.locator('.board-frame video');
  const stageImage = page.locator('.board-frame img');
  await goto('#/cinema');
  await page.locator('.cine-home').getByRole('button', { name: 'New project' }).click();
  await label('Film title').fill(title);
  await button('Add one shot').click();
  const url = page.url();
  await openStage();
  await label('Pose').selectOption('walk');
  await input('X (m)', -.3);
  await input('Turn (°)', 35);
  await button('Add person').click();
  await label('Pose').selectOption('point');
  await input('X (m)', .65);
  await button('Add car').click();
  await input('Z (m)', -2);
  await button('Delete object').click();
  await button('Undo').click();
  assert.equal(await label('Selected object').inputValue(), '2');
  await label('Move preset').selectOption('dolly-in');
  await tab('End').click();
  await input('Lens (mm)', 42);
  await input('Camera X (m)', .25);
  await input('Camera Z (m)', 4.6);
  await input('Tilt (°)', -4);
  await tab('Start').click();
  await camera.evaluate(c => c.scrollIntoView({ block: 'center' }));
  const start = await camera.evaluate(frame);
  await capture('stage');
  await button('Play move').click();
  await page.waitForFunction(() => +document.querySelector('[aria-label="Camera position in time"]').value > .12);
  await button('Pause move').click();
  await position.press('End');
  const end = await camera.evaluate(frame);
  assert.ok(delta(start, end) > 1);
  await button('Save the move').click();
  await button('Cancel').click();
  await button('Save the move').waitFor();
  const movie = await downloadButton(page, button('Save the move'), 45000);
  const info = inspect(movie);
  const still = await downloadButton(page, button('Save PNG'));
  assert.equal(still.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([still.readUInt32BE(16), still.readUInt32BE(20)], [1280, 720]);
  await button('Use as shot picture').click();
  await stageImage.waitFor();
  await tab('Takes').click();
  await button('Saved as Take 1').waitFor();
  await page.reload();
  await openStage();
  assert.equal(await label('Pose').inputValue(), 'walk');
  await label('Selected object').selectOption('1');
  assert.equal(await label('Pose').inputValue(), 'point');
  await tab('End').click();
  assert.equal(await label('Lens (mm)').inputValue(), '42');
  // One failed canvas capture should neither replace the guide nor close the stage.
  await camera.evaluate(c => {
    c.toBlob = function (done) { delete c.toBlob; done(null); };
  });
  await button('Use as shot picture').click();
  assert.match(await page.locator('.previz [role=alert]').innerText(), /earlier takes/);
  await capture('recovery');
  await button('Use motion take').click();
  await filmFrame.waitFor({ timeout: 45000 });
  await tab('Takes').click();
  await button('Saved as Take 2').waitFor();
  const firstFrame = await filmFrame.evaluate(frame, .01);
  const lastFrame = await filmFrame.evaluate(frame, 2.98);
  const differences = [delta(start, firstFrame), delta(end, lastFrame)];
  assert.ok(differences.every(value => value < 5) && delta(firstFrame, lastFrame) > 1, JSON.stringify(differences));
  await capture('takes');
  const rows = page.locator('.inspect-body .big-row');
  await rows.first().getByRole('button', { name: 'Use' }).click();
  await stageImage.waitFor();
  await rows.last().getByRole('button', { name: 'Use' }).click();
  await filmFrame.waitFor();
  const original = await exportFilm();
  const shot = original.project.shots[0];
  assert.equal(shot.extras.takes.length, 2);
  const media = (film, id) => Buffer.from(film.assets[id].data, 'base64');
  assert.ok(media(original, shot.guideId).equals(still));
  inspect(media(original, shot.videoId));
  assert.deepEqual(shot.blocking.items.map(item => item.kind), ['person', 'person', 'car']);
  if (await button('Show sidebar').isVisible()) await button('Show sidebar').click();
  await button('More for ' + title).scrollIntoViewIfNeeded();
  await button('More for ' + title).click();
  await button('Delete').click();
  await button('Move to Trash').click();
  await button('Restore ' + title).waitFor();
  await page.reload();
  await button('Delete ' + title + ' forever').click();
  await button('Cancel').click();
  await capture('trash');
  await button('Restore ' + title).click();
  await page.waitForURL(url);
  await filmFrame.waitFor();
  const restored = await exportFilm();
  assert.deepEqual(restored.project.shots[0], shot);
  assert.ok(media(restored, shot.guideId).equals(still));
  assert.ok(media(restored, shot.videoId).equals(media(original, shot.videoId)));
  if (width === 1440 && process.env.STUDIO_SCREEN_DIR) {
    await writeFile(join(process.env.STUDIO_SCREEN_DIR, 'arrival.png'), still);
    await writeFile(join(process.env.STUDIO_SCREEN_DIR, 'arrival.mp4'), movie);
  }
  await write('cinema', { info, differences, start, end, firstFrame, lastFrame, blocking: shot.blocking, takes: shot.extras.takes.length,
    restoredGuideBytes: still.length, restoredMovieBytes: media(original, shot.videoId).length, preservedAfterError: true });
  console.log(width, 'Cinema', info, 'frame differences', differences, 'two takes recovered after reload');
});
