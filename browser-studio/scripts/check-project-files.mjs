// Send real files between two independent browser profiles. IndexedDB is read
// only by this test. The user interface performs every write and download.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';

const jpg = join(root, 'apps/web/public/reel/amber-dunes.avif');
const mp4 = join(root, 'apps/web/public/reel/after-hours.mp4');
const wav = join(root, 'docs/local-runs/speech.wav');
const media = await Promise.all([jpg, mp4, wav].map(path => readFile(path)));
const profile = page => page.evaluate(async () => {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open('openhiggsfield');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const rows = await Promise.all(['edits', 'projects', 'assets'].map(table => new Promise((resolve, reject) => {
    const query = db.transaction(table).objectStore(table).getAll();
    query.onsuccess = () => resolve(query.result.map(row => ({
      id: row.id, name: row.name ?? row.title, bytes: row.blob?.size,
      media: row.shots?.map(shot => shot.imageId) ?? row.clips?.concat(row.sounds).map(clip => clip.assetId),
    })));
    query.onerror = () => reject(query.error);
  })));
  db.close();
  return rows;
});
const buttonOn = (page, name) => page.getByRole('button', { name, exact: true });
async function download(page, label, originals) {
  await buttonOn(page, label).click();
  const list = page.getByRole('dialog', { name: 'Check included files' });
  await list.getByRole('listitem').first().waitFor();
  assert.equal(await list.getByRole('listitem').count(), originals);
  const pending = page.waitForEvent('download');
  await buttonOn(page, 'Save project file').click();
  const item = await pending;
  return { name: item.suggestedFilename(), buffer: await readFile(await item.path()), mimeType: 'application/octet-stream' };
}
function timeline(bytes) {
  assert.equal(bytes.toString('ascii', 0, 8), 'OHFEDIT1');
  let offset = bytes.readUInt32BE(8) + 12;
  const header = JSON.parse(bytes.toString('utf8', 12, offset));
  assert.deepEqual(header.clips.map(clip => clip.kind), ['image', 'video']);
  assert.equal(header.clips[0].transition.kind, 'fade');
  assert.equal(header.sounds.length, 1);
  assert.equal(header.files.length, 3);
  for (const [i, file] of header.files.entries()) {
    assert.ok(bytes.subarray(offset, offset + file.size).equals(media[i]));
    offset += file.size;
  }
  assert.equal(offset, bytes.length);
  return header;
}
const decodedPicture = page => page.waitForFunction(() => document.querySelector('.board-frame img')?.naturalWidth > 0);

await checkBrowser(async ({ page, width, base, goto, button, capture, write, browser }) => {
  const source = await browser.newPage({ viewport: page.viewportSize(), reducedMotion: 'reduce', isMobile: width === 390, hasTouch: width === 390 });
  source.setDefaultTimeout(9000);
  const errors = [];
  source.on('pageerror', error => errors.push(error.message));
  await source.route('**/*', route => {
    if (route.request().url().startsWith(base)) return route.continue();
    errors.push('Unexpected request');
    return route.abort();
  });
  try {
    const click = label => buttonOn(source, label).click();
    await source.goto(base + '#/assets');
    await source.getByLabel('Library files').setInputFiles([jpg, mp4, wav]);
    for (const name of ['amber-dunes.avif', 'after-hours.mp4', 'speech.wav']) await click('Select ' + name);
    await click('New edit');
    await source.getByLabel('Edit name').fill('Road study');
    await source.getByRole('tab', { name: 'Fade', exact: true }).click();
    await click('Open in Editing Room');
    await source.getByRole('link', { name: 'Share editable timeline' }).click();
    const editFile = await download(source, 'Save editable timeline', 3);
    const firstTimeline = timeline(editFile.buffer);
    await source.goto(base + '#/cinema');
    await source.locator('.cine-home').getByRole('button', { name: 'New project' }).click();
    await source.getByLabel('Film title').fill('The last dune');
    await click('Add one shot');
    await click('Use my own file');
    await source.getByRole('dialog').locator('input[type=file]').setInputFiles(jpg);
    await decodedPicture(source);
    await source.goto(base + '#/community/projects');
    const filmFile = await download(source, 'Download with media', 1);
    const cinema = JSON.parse(filmFile.buffer);
    assert.equal(cinema.project.title, 'The last dune');
    assert.equal(cinema.project.shots.length, 1);
    assert.ok(media[0].equals(Buffer.from(cinema.assets[cinema.project.shots[0].imageId].data, 'base64')));
    const originals = await profile(source);
    assert.deepEqual(originals.map(list => list.length), [1, 1, 4]);
    await goto('#/community/projects');
    const file = page.getByLabel('Open a Cinema or Editing Room file');
    const alert = page.locator('.com-share [role=alert]');
    await file.waitFor({ state: 'attached' });
    const target = await profile(page);
    assert.deepEqual(target, [[], [], []]);
    await file.setInputFiles({ ...editFile, buffer: editFile.buffer.subarray(0, editFile.buffer.length - 5) });
    await alert.getByText(/incomplete/).waitFor();
    await file.setInputFiles({ ...filmFile, buffer: Buffer.from(JSON.stringify({ ...cinema, assets: {} })) });
    await alert.getByText(/missing a source/).waitFor();
    const badImage = structuredClone(cinema);
    Object.values(badImage.assets)[0].data = 'YWJj';
    await file.setInputFiles({ ...filmFile, buffer: Buffer.from(JSON.stringify(badImage)) });
    await alert.getByText(/could not be decoded/).waitFor();
    assert.deepEqual(await profile(page), target);
    await file.setInputFiles(editFile);
    await button('Remix in Editing Room').scrollIntoViewIfNeeded();
    await capture('review-edit');
    await button('Cancel import').click();
    await file.setInputFiles(filmFile);
    await button('Import Cinema project').scrollIntoViewIfNeeded();
    await capture('review-film');
    await button('Cancel import').click();
    assert.deepEqual(await profile(page), target);
    await file.setInputFiles(editFile);
    await button('Remix in Editing Room').click();
    const title = page.getByRole('textbox', { name: 'Name', exact: true });
    assert.equal(await title.inputValue(), 'Remix of Road study');
    await title.fill('Night crossing');
    await page.locator('.moment-pending').waitFor({ state: 'hidden' });
    await page.reload();
    assert.equal(await title.inputValue(), 'Night crossing');
    await page.locator('.clip-video').first().waitFor();
    await capture('imported-edit');
    await page.getByRole('link', { name: 'Share editable timeline' }).click();
    const secondTimeline = timeline((await download(page, 'Save editable timeline', 3)).buffer);
    assert.deepEqual(secondTimeline, { ...firstTimeline, name: 'Night crossing' });
    await file.setInputFiles(filmFile);
    await button('Import Cinema project').click();
    await decodedPicture(page);
    assert.equal(await page.getByLabel('Film title').inputValue(), 'Remix of The last dune');
    await page.getByLabel('Film title').fill('Arrival');
    await page.reload();
    await decodedPicture(page);
    assert.equal(await page.getByLabel('Film title').inputValue(), 'Arrival');
    await capture('imported-film');
    await goto('#/community/projects');
    const received = JSON.parse((await download(page, 'Download with media', 1)).buffer);
    assert.equal(received.project.title, 'Arrival');
    assert.notEqual(received.project.id, cinema.project.id);
    assert.notEqual(received.project.shots[0].imageId, cinema.project.shots[0].imageId);
    assert.deepEqual(received.assets[received.project.shots[0].imageId], cinema.assets[cinema.project.shots[0].imageId]);
    assert.deepEqual(await profile(source), originals);
    const remixes = await profile(page);
    assert.deepEqual(remixes.map(list => list.length), [1, 1, 4]);
    const oldIds = new Set(originals.flat().map(row => row.id));
    assert.ok(remixes.flat().every(row => !oldIds.has(row.id)));
    assert.deepEqual(errors, []);
    await write('transfer', {
      originalTitles: originals.slice(0, 2).flat().map(row => row.name),
      importedTitles: remixes.slice(0, 2).flat().map(row => row.name),
      unchangedMediaBytes: media.map(item => item.length), invalidImportsRejected: 3, cancelledImports: 2,
      freshIdentifiers: remixes.flat().length, matchingTimeline: true, originalProfileUnchanged: true,
    });
    console.log(width, 'cross-profile Cinema and edit transfer, cancellation, rejection, reload and unchanged media passed');
  } finally { await source.close(); }
});
