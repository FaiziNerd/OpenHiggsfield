// Move a whole studio between two independent browser profiles through the real buttons,
// including a multitrack project in the browser's private file system.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';

const picture = join(root, 'apps/web/public/reel/amber-dunes.avif');
const state = page => page.evaluate(async () => {
  const request = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const db = await request(indexedDB.open('openhiggsfield'));
  const count = {};
  for (const table of ['assets', 'creations', 'edits']) count[table] = await request(db.transaction(table).objectStore(table).count());
  const stored = await request(db.transaction('assets').objectStore('assets').getAll());
  const originals = stored.flatMap(asset => Object.values(asset).filter(value => value instanceof Blob).map(value => `${value.constructor.name} ${value.name ?? ''} ${value.size}`));
  db.close();
  const files = [];
  async function walk(dir, path) {
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === 'directory') await walk(handle, path + name + '/');
      else if (!path.includes('/cache/') && !path.startsWith('content/proxies')) files.push(path + name + ':' + (name === 'index.json' ? '' : (await handle.getFile()).size));
    }
  }
  await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle('studio-edits', { create: true }), '');
  return { count, originals, files: files.sort() };
});

await checkBrowser(async ({ page, width, base, goto, button, capture, browser }) => {
  const source = await browser.newPage({ viewport: page.viewportSize(), reducedMotion: 'reduce', isMobile: width === 390, hasTouch: width === 390 });
  source.setDefaultTimeout(30_000);
  try {
    await source.goto(base + '#/assets');
    await source.getByLabel('Library files').setInputFiles(picture);
    await source.getByRole('button', { name: 'Select amber-dunes.jpg' }).or(source.getByRole('button', { name: /^Select amber-dunes/ })).waitFor();
    await source.goto(base + '#/editor/new?example=car');
    await source.getByRole('button', { name: 'Download project' }).waitFor();
    await source.getByRole('button', { name: 'Save', exact: true }).click();
    await source.getByRole('button', { name: 'Save & close' }).click();
    await source.getByText('Night drive · Example').waitFor();
    await source.evaluate(() => localStorage.setItem('openhiggsfield.sources', '{"fal":{"key":"do-not-copy","url":"","on":true}}'));
    const before = await state(source);
    assert.equal(before.count.creations, 1);
    assert.ok(before.originals.length > 0, 'the imported picture is stored as a file');
    assert.ok(before.files.some(file => /^projects\/[^/]+\/project\.json:\d+$/.test(file)), 'a multitrack project exists');

    await source.goto(base + '#/trust');
    const pending = source.waitForEvent('download');
    await source.getByRole('button', { name: 'Download backup' }).click();
    const item = await pending;
    assert.match(item.suggestedFilename(), /\.ohfbackup$/);
    const bytes = await readFile(await item.path());
    assert.equal(bytes.toString('ascii', 0, 8), 'OHFBACK1');
    assert.ok(!bytes.includes('do-not-copy'));
    const file = { name: item.suggestedFilename(), buffer: bytes, mimeType: 'application/octet-stream' };

    await goto('#/trust');
    await page.getByLabel('Studio backup file').setInputFiles({ ...file, buffer: bytes.subarray(0, bytes.length - 3) });
    await page.getByRole('alert').getByText(/damaged/).waitFor();
    await page.getByLabel('Studio backup file').setInputFiles(file);
    await page.getByText(/1 multitrack project/).waitFor();
    await button('Restore').scrollIntoViewIfNeeded();
    await capture('backup-review');
    await button('Restore').click();
    await page.getByText(/^Restored:/).waitFor();
    await button('Reload the studio').click();
    const after = await state(page);
    assert.deepEqual(after, before);
    await goto('#/assets');
    await page.getByRole('button', { name: /^Select amber-dunes/ }).waitFor();
    // The restored project opens in the editor with its media.
    await goto('#/editor');
    await page.getByRole('link', { name: /Night drive · Example/ }).click();
    await page.getByRole('button', { name: 'Download project' }).waitFor({ timeout: 30_000 });
    assert.equal(await page.getByRole('alert').count(), 0);
    await capture('backup-reopened');
  } finally { await source.close(); }
});
console.log('A studio backup restores Library files and multitrack projects in a second browser.');
