// Check that the exact composition on screen survives reload and is exported at the playhead.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { downloadButton } from './editor-output.mjs';

await checkBrowser(async ({ page, button, goto, capture }) => {
  await goto('#/motion-design');
  const tab = name => page.getByRole('tab', { name, exact:true });
  const slider = name => page.getByRole('slider', { name, exact:true });
  const canvas = page.getByLabel('Motion preview');
  const pixels = () => canvas.evaluate(async el => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    return el.toDataURL('image/png').split(',')[1];
  });
  await tab('Logo').click();
  await button('Upload your logo').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(join(root, 'apps/web/public/reel/after-hours.jpg'));
  await button('Change Upload your logo').waitFor();
  await page.getByRole('textbox', {name:'Headline'}).fill('The night ride');
  await slider('Preview position').fill('80');
  await tab('Layers').click();
  await button('Chart or logo').click();
  await page.locator('.md-form button:enabled').filter({hasText:'Save frame'}).waitFor();
  const before = await pixels();
  await slider('Position X').fill('20');
  const after = await pixels();
  assert.notEqual(before, after);
  await button('Undo').click();
  assert.equal(await pixels(), before);
  await button('Redo').click();
  assert.equal(await pixels(), after);
  await button('Save draft').click();
  await page.getByText('Draft saved here').waitFor();
  await page.reload();
  await page.locator('.md-form button:enabled').filter({hasText:'Save frame'}).waitFor();
  assert.equal(await tab('Layers').getAttribute('aria-selected'), 'true');
  assert.equal(await button('Chart or logo').getAttribute('aria-pressed'), 'true');
  assert.equal(await slider('Position X').inputValue(), '20');
  assert.equal(await slider('Preview position').inputValue(), '80');
  assert.equal(await pixels(), after);
  await capture('motion-resume');
  const png = await downloadButton(page, button('Save frame'));
  assert.ok(png.equals(Buffer.from(after, 'base64')), 'Downloaded frame differs from the edited preview');
});
