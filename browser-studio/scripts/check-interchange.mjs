// Build an edit through the real Library and Editing Room controls, then export it for another editor.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { checkBrowser, root } from './check-browser.mjs';

const reel = name => join(root, 'apps/web/public/reel', name);
function tone(seconds, rate = 48000) {
  const count = seconds * rate; const wav = Buffer.alloc(44 + count * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + count * 2, 4); wav.write('WAVEfmt ', 8);
  for (const [at, value] of [[16, 16], [24, rate], [28, rate * 2], [40, count * 2]]) wav.writeUInt32LE(value, at);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36);
  for (let i = 0; i < count; i++) wav.writeInt16LE(Math.round(8000 * Math.sin(i * 2 * Math.PI * 440 / rate)), 44 + i * 2);
  return { name: 'score.wav', mimeType: 'audio/wav', buffer: wav };
}

await checkBrowser(async ({ page, width, goto, button, write }) => {
  page.setDefaultTimeout(30_000);
  await goto('#/assets');
  // A clip with its own sound, recorded here so the repository needs no extra fixture.
  const spoken = Buffer.from(await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
    const paint = canvas.getContext('2d');
    const audio = new AudioContext(); await audio.resume();
    const out = audio.createMediaStreamDestination(); const tone = audio.createOscillator();
    tone.connect(out); tone.start();
    const stream = new MediaStream([...canvas.captureStream(30).getTracks(), ...out.stream.getTracks()]);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus' });
    const parts = []; recorder.ondataavailable = e => parts.push(e.data);
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    const began = performance.now(); recorder.start();
    await new Promise(resolve => { const draw = () => { paint.fillStyle = `hsl(${(performance.now() - began) / 10} 80% 50%)`; paint.fillRect(0, 0, 320, 180);
      if (performance.now() - began < 2000) requestAnimationFrame(draw); else resolve(); }; draw(); });
    recorder.stop(); await stopped; await audio.close();
    return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
  }));
  await page.getByLabel('Library files').setInputFiles([
    { name: 'dunes.mp4', mimeType: 'video/mp4', buffer: await readFile(reel('amber-dunes.mp4')) },
    { name: 'night.mp4', mimeType: 'video/mp4', buffer: await readFile(reel('night-crossing.mp4')) },
    { name: 'still.avif', mimeType: 'image/avif', buffer: await readFile(reel('cover.avif')) },
    tone(3),
    { name: 'voice.webm', mimeType: 'video/webm', buffer: spoken },
  ]);
  for (const name of ['dunes.mp4', 'night.mp4', 'still.avif', 'score.wav', 'voice.webm']) await button('Select ' + name).click();
  await button('New edit').click();
  await page.getByLabel('Edit name').fill('Road & <study>');
  await page.getByRole('tab', { name: 'Fade', exact: true }).click();
  await button('Open in Editing Room').click();
  await page.locator('.clip-video').first().waitFor();
  await page.getByRole('button', { name: 'Edits' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Export for another editor' }).or(button('Export for another editor')).click();
  const item = await pending;
  assert.equal(item.suggestedFilename(), 'road-study-for-editors.zip');
  const bytes = await readFile(await item.path());
  const files = unzipSync(bytes);
  const media = Object.keys(files).filter(name => name.startsWith('media/'));
  assert.equal(media.length, 5);
  assert.ok(media.some(name => name.endsWith('-still.png')), 'the AVIF still is converted for other editors');
  const sound = JSON.parse(strFromU8(files['timeline.otio'])).tracks.children.find(track => track.name === 'Clip sound');
  assert.deepEqual(sound.children.filter(c => c.OTIO_SCHEMA === 'Clip.2').map(c => c.name), ['voice.webm'], 'only the clip with sound has a sound track');
  assert.match(strFromU8(files['README.txt']), /WebM/);
  assert.ok(['timeline.otio', 'timeline.xml', 'README.txt'].every(name => files[name]));
  const otio = JSON.parse(strFromU8(files['timeline.otio']));
  assert.equal(otio.name, 'Road & <study>');
  const [picture] = otio.tracks.children;
  assert.equal(picture.children.filter(c => c.OTIO_SCHEMA === 'Transition.1').length, 3);
  for (const track of otio.tracks.children) for (const clip of track.children) if (clip.media_references) {
    assert.ok(files[clip.media_references.DEFAULT_MEDIA.target_url], 'every reference is in the package');
  }
  assert.match(strFromU8(files['timeline.xml']), /<name>Road &amp; &lt;study&gt;<\/name>/);
  await write('interchange-zip', bytes.toString('base64'));
});
console.log('An edit leaves the Editing Room with its originals and two timeline formats.');
