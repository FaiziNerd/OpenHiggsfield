// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { exportBundle, importBundle, keep, newProject, newShot } from '@openhiggsfield/studio-core';
import { expect, it } from 'vitest';
import { checkMedia, fileName } from './media.ts';
import { packCanvas, readCanvas } from './pack-canvas.ts';

it.each([
  ['image/gif', 'gif'], ['image/avif', 'avif'], ['image/bmp', 'bmp'], ['audio/x-m4a', 'm4a'], ['audio/flac', 'flac'],
  ['audio/x-flac', 'flac'], ['audio/ogg', 'ogg'], ['audio/webm;codecs=opus', 'weba'], ['audio/mp3', 'mp3'], ['video/x-m4v', 'm4v'], ['video/ogg', 'ogv'],
])('a %s download gets the ending %s', (type, ending) => {
  expect(fileName('Night market', type)).toBe('night-market.' + ending);
});

it('a download keeps every letter of a Hindi or Thai name', () => {
  expect(fileName('हिन्दी कहानी', 'image/png')).toBe('हिन्दी-कहानी.png');
  expect(fileName('ผู้หญิง ที่ตลาด', 'image/png')).toBe('ผู้หญิง-ที่ตลาด.png');
  expect(fileName('I ❤️ Paris', 'image/png')).toBe('i-paris.png');
});

it.each(['image/bmp', 'video/x-matroska', 'video/matroska'])('a film with an accepted %s file opens again', async type => {
  const blob = new Blob(['x'], { type });
  const kind = checkMedia(blob, 'file');
  const film = newProject({ shots: [newShot({ [kind + 'Id']: await keep(blob, 'file') })] });
  const { file } = await exportBundle(film);
  expect((await importBundle(await file.text())).shots).toHaveLength(1);
});

it('a shared film with an SVG drawing is still refused', async () => {
  const film = newProject({ shots: [newShot({ imageId: await keep(new Blob(['<svg/>'], { type: 'image/svg+xml' }), 'file') })] });
  const { file } = await exportBundle(film);
  await expect(importBundle(await file.text())).rejects.toThrow(/not allowed/);
});

it('a canvas with an accepted BMP picture opens again', async () => {
  const assetId = await keep(new Blob(['x'], { type: 'image/bmp' }), 'scan');
  const file = await packCanvas({ id: 'flow_1', name: 'F', updatedAt: 1, edges: [],
    nodes: [{ id: 'box_1', type: 'upload', x: 0, y: 0, data: { assetId } }] }, { x: 0, y: 0, k: 1 });
  expect((await readCanvas(file, async () => {})).sources.size).toBe(1);
});
