// The browser's own scene engine draws the sketches. The optional paired
// provider is simulated and returns an existing JPEG. No model job is queued.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { checkBrowser, root } from './check-browser.mjs';
import { downloadButton, downloadProject } from './editor-output.mjs';

const filenames = ['amber-dunes.jpg', 'after-hours.jpg', 'product-shot.jpg'];
const inputs = filenames.map(file => join(root, 'apps/web/public/reel', file));
const bytes = await Promise.all(inputs.map(path => readFile(path)));
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
const title = 'Salt line';
const actions = ['Glowing sand fills the horizon.', 'A car takes the last bend.'];
await checkBrowser(async ({ page, width, base, goto, button, capture, write }) => {
  const origin = 'http://127.0.0.1:47859';
  const token = 'offline-storyboard';
  const requests = [];
  const reply = (route, json) => route.fulfill({ json, headers: { 'access-control-allow-origin': new URL(base).origin } });
  await page.addInitScript(({ origin, token }) => {
    window.__OPEN_STUDIO__ = { origin, token, comfy: location.origin + '/__comfy' };
  }, { origin, token });
  await page.route(origin + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    assert.equal(req.headers().authorization, 'Bearer ' + token);
    if (req.method() === 'GET' && path === '/status') return reply(route, {
      comfy: true, installing: false, progress: 100, models: ['Z-Image Turbo'],
      recommendation: { id: 'z-image', name: 'Z-Image Turbo', license: 'Apache-2.0', installed: true, gb: 12.2 },
    });
    assert.equal(path, '/generate');
    assert.equal(req.method(), 'POST');
    requests.push(req.postDataJSON());
    return reply(route, { image: requests.length === 1 ? 'missing' : 'data:image/jpeg;base64,' + bytes[2].toString('base64') });
  });
  const text = name => page.getByRole('textbox', { name, exact: true });
  const field = name => page.getByLabel(name, { exact: true });
  const shot = i => page.locator('.story-stage').nth(i);
  const captureStill = async i => shot(i).locator('img').evaluate(async img => {
    await img.decode();
    const bytes = new Uint8Array(await (await fetch(img.src)).arrayBuffer());
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return { width: img.naturalWidth, height: img.naturalHeight, sha: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') };
  });
  const upload = async (control, i) => {
    await control.click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(inputs[i]);
  };
  const sketch = async () => {
    await button('New sketch for shot 2').click();
    await page.locator('.story-progress').waitFor({ state: 'hidden' });
    return captureStill(1);
  };
  await goto('#/storyboard-generator');
  await field('Frame count').selectOption('3');
  await text('Story or script').fill(actions.join(' ') + ' A bridge emerges.');
  await button('Create storyboard').click();
  assert.equal(await field('Action 3').inputValue(), 'A bridge emerges.');
  await upload(button('Add cast references'), 2);
  await page.getByRole('tab', { name: 'Manual' }).click();
  await text('One frame per line').fill(actions.join('\n'));
  page.once('dialog', dialog => dialog.accept());
  await button('Rebuild storyboard').click();
  await text('Project title').fill(title);
  await text('Look across all shots').fill('Soft teal dusk');
  await field('Framing 2').selectOption('close-up');
  await field('Seconds 2').selectOption('5');
  await upload(shot(0).locator('.slot-ask'), 0);
  await upload(shot(1).locator('.slot-ask'), 1);
  const first = await captureStill(0);
  assert.equal(first.sha, hash(bytes[0]));
  assert.equal((await captureStill(1)).sha, hash(bytes[1]));
  const drawn = await sketch();
  const next = await sketch();
  assert.deepEqual([next.width, next.height], [1280, 720]);
  assert.notEqual(drawn.sha, next.sha);
  const previous = button('Swap previous still for shot 2');
  await previous.click();
  assert.deepEqual(await captureStill(1), drawn);
  assert.deepEqual(await captureStill(0), first);
  assert.ok(await button('Remove reference 1').isVisible());
  await shot(1).evaluate(el => el.scrollIntoView({ block: 'center' }));
  await capture('sketch');
  const guide = page.getByRole('combobox', { name: 'Guide for Z-Image' });
  await guide.selectOption({ index: 1 });
  const draft = button('Z-Image draft for shot 2');
  await draft.click();
  await page.getByRole('alert').filter({ hasText: /No image received/ }).first().waitFor();
  assert.deepEqual(await captureStill(1), drawn);
  await draft.click();
  await page.locator('.story-progress').waitFor({ state: 'hidden' });
  assert.equal((await captureStill(1)).sha, hash(bytes[2]));
  assert.equal(requests.length, 2);
  for (const r of requests) {
    assert.match(r.prompt, /close-up shot.*car takes.*Soft teal dusk/);
    assert.equal(r.image, 'data:image/jpeg;base64,' + bytes[2].toString('base64'));
    assert.equal(r.model, 'Z-Image Turbo');
  }
  await previous.click();
  assert.deepEqual(await captureStill(1), drawn);
  const csv = (await downloadButton(page, button('Export shot list'))).toString();
  for (const action of actions) assert.ok(csv.includes(action));
  await button('Open in Cinema Studio').click();
  await page.waitForFunction(() => document.querySelector('.board-frame img')?.naturalWidth > 0);
  await page.reload();
  assert.equal(await field('Film title').inputValue(), title);
  await page.locator('.shots button').nth(1).click();
  await page.waitForFunction(() => document.querySelector('.board-frame img')?.naturalWidth === 1280);
  await capture('cinema');
  await goto('#/community/projects');
  const { project, assets } = JSON.parse(await downloadProject(page, button('Download with media')));
  const file = id => hash(Buffer.from(assets[id].data, 'base64'));
  assert.equal(project.shots.length, 2);
  assert.deepEqual(project.shots.map(s => s.action), actions);
  assert.deepEqual(project.shots.map(s => file(s.imageId)), [first.sha, drawn.sha]);
  assert.equal(file(project.characters[0].imageId), hash(bytes[2]));
  assert.ok(project.shots.every(s => s.characterIds[0] === project.characters[0].id));
  assert.equal(project.shots[1].durationSec, 5);
  await goto('#/storyboard');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('combobox', { name: 'Open a saved storyboard' }).selectOption({ index: 1 });
  await button('Remove reference 1').waitFor();
  assert.deepEqual(await captureStill(0), first);
  assert.deepEqual(await captureStill(1), drawn);
  assert.equal(await field('Framing 2').inputValue(), 'close-up');
  assert.equal(await field('Seconds 2').inputValue(), '5');
  await page.locator('.story-input').evaluate(el => el.scrollIntoView({ block: 'center' }));
  await capture('restored');
  await write('storyboard', { auto: 3, manual: 2, castImages: 1, first, drawn, next, sourceFiles: Object.keys(assets).length,
    mockProviderRequests: requests.length, recoveredAfterFailure: true, restoredExactPictures: true });
  console.log(width, 'saved and reopened two shots, two independent sketches, one cast picture, simulated provider retry');
});
