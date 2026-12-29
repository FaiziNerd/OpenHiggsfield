// Verify the user's crop on a source and across three sections of one movie.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, downloadButton, exportMovie, frame, preview } from './editor-output.mjs';

function bands(element) {
  const ctx = new OffscreenCanvas(54, 96).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(element, 0, 0, 54, 96);
  const average = y => {
    const pixels = ctx.getImageData(0, y, 54, 16).data;
    let value = 0;
    for (let i = 0; i < pixels.length; i += 4) value += pixels[i] + pixels[i + 1] + pixels[i + 2];
    return +(value / (54 * 16 * 3)).toFixed(2);
  };
  return [average(4), average(40), average(76)];
}

await checkBrowser(async context => {
  const { page, button, capture, width, write, goto } = context;
  const tab = name => page.getByRole('tab', { name, exact: true });
  const source = page.getByLabel('Reframed preview');
  const controls = page.locator('.framing-controls');
  const slider = name => controls.getByRole('slider', { name });
  const file = path => join(root, 'apps/web/public/reel', path);
  await goto('#/reframe');
  await button('Choose image').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file('after-hours.jpg'));
  await page.waitForFunction(() => document.querySelector('.reframe-stage img')?.naturalWidth > 0);
  await slider(/^Horizontal/).press('Home');
  const left = await source.evaluate(frame);
  await slider(/^Horizontal/).press('End');
  const right = await source.evaluate(frame);
  assert.ok(delta(left, right) > 10);
  await button('Reset').click();
  assert.equal(await slider(/^Horizontal/).inputValue(), '50');
  await tab('Fit').click();
  const fit = await source.evaluate(bands);
  assert.ok(fit[0] < 1 && fit[2] < 1 && fit[1] > 15);
  await tab('Blur').click();
  const blur = await source.evaluate(bands);
  assert.ok(blur[0] > 15 && blur[2] > 15 && Math.abs(fit[1] - blur[1]) < 1);
  await capture('image-blur');
  const png = await downloadButton(page, button('Save PNG'));
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
  await page.getByText('Picture saved to Library.').waitFor();
  await goto('#/assets');
  await button('Open Reframe · after-hours.jpg').click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('.viewer-media img').evaluate(el => el.decode());
  const decodedStill = await dialog.locator('.viewer-media img').evaluate(bands);
  assert.ok(decodedStill.every((colour, i) => Math.abs(colour - blur[i]) < 2));
  assert.ok((await downloadButton(page, dialog.getByRole('button', { name: 'Download', exact: true }))).equals(png));
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByLabel('Library files').setInputFiles(file('after-hours.mp4'));
  await button('Open after-hours.mp4').click();
  await page.getByRole('dialog').getByRole('link', { name: 'Reframe', exact: true }).click();
  await button('Shape: 9:16').waitFor();
  await button('Play').click();
  await page.waitForFunction(() => document.querySelector('.reframe-stage video')?.currentTime > .15);
  await button('Pause').click();
  await tab('Fill').click();
  await slider(/^Horizontal/).press('Home');
  await slider(/^Vertical/).press('End');
  await slider(/^Zoom/).press('PageUp');
  assert.equal(+await slider(/^Zoom/).inputValue(), 120);
  await capture('video-crop');
  await button('Open in Editing Room').click();
  const clips = page.locator('.clip-video');
  const ruler = page.getByRole('slider', { name: 'Playhead' });
  const seek = async time => {
    const zoom = +await page.getByRole('region', { name: 'Timeline', exact: true }).getByRole('slider', { name: 'Zoom', exact: true }).inputValue();
    await ruler.click({ position: { x: time * zoom, y: 6 } });
    assert.ok(Math.abs(+await ruler.getAttribute('aria-valuenow') - time) < .02);
  };
  await clips.first().waitFor();
  assert.equal(await slider(/^Horizontal/).inputValue(), '0');
  await seek(1);
  await button('Cut here (S)').click();
  await clips.nth(1).click();
  await button('Reset').click();
  await tab('Fit').click();
  await seek(2);
  await button('Cut here (S)').click();
  await clips.nth(2).click();
  await tab('Blur').click();
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  const settings = [], samples = [], times = [.5, 1.5, 2.5];
  for (const [i, name] of ['Fill', 'Fit', 'Blur'].entries()) {
    await clips.nth(i).click();
    assert.equal(await tab(name).getAttribute('aria-selected'), 'true');
    settings.push([name, +await slider(/^Horizontal/).inputValue(), +await slider(/^Vertical/).inputValue(), +await slider(/^Zoom/).inputValue()]);
    await seek(times[i]);
    samples.push(await preview(page, value => value.chroma > 5));
  }
  assert.deepEqual(settings, [['Fill', 0, 100, 120], ['Fit', 50, 50, 100], ['Blur', 50, 50, 100]]);
  await page.locator('.edit-view').scrollIntoViewIfNeeded();
  await capture('three-sections');
  const { info, video } = await exportMovie(context, 'Reframe · after-hours.mp4', 4, false, 1, '9:16');
  const decoded = [], borders = [];
  for (const [i, time] of times.entries()) {
    const output = await video.evaluate(frame, time + .003);
    const difference = delta(output, samples[i]);
    decoded.push({ ...output, difference });
    assert.ok(difference < 6, JSON.stringify({ i, difference, output, preview: samples[i] }));
    borders.push(await video.evaluate(bands));
  }
  assert.ok(borders[0][0] > 10 && borders[0][2] > 10);
  assert.ok(borders[1][0] < 2 && borders[1][2] < 2);
  assert.ok(borders[2][0] > 10 && borders[2][2] > 10);
  await capture('decoded-blur');
  await write('verified', { info, image: { left, right, fit, blur, decodedStill, pngBytes: png.length }, settings, times, samples, decoded, borders });
  console.log(width, 'reframe export differences', decoded.map(row => row.difference), 'bands', borders);
});
