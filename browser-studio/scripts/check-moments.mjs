// Time-range editing and real WebGL export of a local studio clip.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { delta, exportMovie, frame, number, preview } from './editor-output.mjs';

await checkBrowser(async context => {
  const { page, goto, width, capture, button, write } = context;
  await goto('#/editing-room?tool=moments');
  const title = 'Night lights';
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(title);
  await button('Add clips').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(join(root, 'apps/web/public/reel/after-hours.mp4'));
  await page.locator('.clip-video').waitFor();
  await preview(page, data => data.chroma > 20);
  await page.locator('.clip-video').click();
  const length = page.getByRole('slider', { name: /^Length/ });
  // The source is four seconds. Trim exactly two seconds from its tail.
  for (let i = 0; i < 20; i++) await length.press('ArrowLeft');
  assert.equal(+await length.inputValue(), 2);
  await button('Moments').click();
  await button('Colour').click();
  await preview(page, data => data.chroma < 2 && data.rgb[0] > 20);
  await number(page, 'In (s)', .5);
  assert.equal(await page.locator('.ruler').getAttribute('aria-valuenow'), '1.25');
  await preview(page, data => data.chroma < 2 && data.rgb[0] > 20);
  await number(page, 'Out (s)', 1.5);
  assert.equal(await page.locator('.ruler').getAttribute('aria-valuenow'), '1');
  const tracks = page.locator('.clip-moment');
  const fields = page.locator('.moment-list button');
  const position = async () => (await fields.allTextContents()).map(text => text.replace(/\s+/g, ' '));
  const grey = await preview(page, data => data.chroma < 2 && data.rgb[0] > 20);
  await button('Original').click();
  const original = await preview(page, data => data.chroma > 20);
  await capture('original');
  await button('Edited').click();
  await preview(page, data => delta(grey, data) < 1 && data.chroma < 2);
  await button('Relight').click();
  const bright = await preview(page, data => data.chroma < 2 && data.rgb[0] > grey.rgb[0] + 15);
  await button('Apply earlier').click();
  assert.match((await position())[0], /1\. Relight/);
  await button('Apply later').click();
  assert.match((await position())[0], /1\. Colour/);
  await button('Remove effect').click();
  assert.equal(await tracks.count(), 1);
  await button('Undo').click();
  assert.equal(await tracks.count(), 2);
  await button('Redo').click();
  assert.equal(await tracks.count(), 1);
  await button('Undo').click();
  assert.equal(await tracks.count(), 2);
  await fields.last().click();
  const edge = tracks.last().locator('.edge-r');
  await edge.scrollIntoViewIfNeeded();
  const handle = await edge.boundingBox();
  const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 15, y, { steps: 3 });
  await page.mouse.up();
  assert.equal(+await page.getByLabel('Out (s)').inputValue(), 1.75);
  await number(page, 'Out (s)', 1.5);
  const ranges = await position();
  assert.equal(ranges.filter(text => text.includes('0.50–1.50 s')).length, 2);
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  await fields.last().waitFor();
  assert.deepEqual(await position(), ranges);
  await fields.last().click();
  await preview(page, data => delta(bright, data) < 2 && data.chroma < 2);
  // Test the three spatial effects against the same exact frame. All edits
  // are removed again so the export still has the two measured passes.
  const pixels = () => page.getByLabel('Preview', { exact: true }).evaluate(canvas => {
    const ctx = new OffscreenCanvas(160, 90).getContext('2d');
    ctx.drawImage(canvas, 0, 0, 160, 90);
    return Array.from(ctx.getImageData(0, 0, 160, 90).data.filter((_, i) => i % 4 === 0));
  });
  const baseline = await pixels();
  const waitChange = async changed => {
    for (let attempt = 0; attempt < 50; attempt++) {
      const values = await pixels();
      const distance = values.reduce((sum, v, i) => sum + Math.abs(v - baseline[i]), 0) / values.length;
      if (changed ? distance > .3 : distance < .05) return distance;
      await page.waitForTimeout(80);
    }
    throw Error('Effect comparison failed at the reference frame.');
  };
  const differences = {};
  for (const effect of ['Selective focus', 'Move camera', 'Change angle']) {
    await fields.last().click();
    await button(effect).click();
    assert.equal(await tracks.count(), 3);
    differences[effect] = await waitChange(true);
    await button('Remove effect').click();
    await waitChange(false);
  }
  await fields.last().click();
  await page.locator('.edit-view').scrollIntoViewIfNeeded();
  await capture('stack');
  // Keep Original selected while exporting to prove it is a preview-only switch.
  await button('Original').click();
  await preview(page, data => delta(original, data) < 2 && data.chroma > 20);
  assert.equal(await button('Original').getAttribute('aria-pressed'), 'true');
  const { video, info } = await exportMovie(context, title, 2, false, 0);
  const start = await video.evaluate(frame, .25);
  const middle = await video.evaluate(frame, 1.005);
  await capture('decoded');
  const end = await video.evaluate(frame, 1.75);
  assert.ok(start.chroma > 20 && end.chroma > 20);
  assert.ok(middle.chroma < 3 && delta(middle, bright) < 6);
  await write('verified', { info, ranges, original, grey, bright, differences, start, middle, end });
  console.log(width, 'normal, grayscale, relit, exported', original, grey, bright, middle);
});
