// Exports real movies with overlapping sounds, decodes them again and measures what a viewer would hear.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { measureLoudness } from '../packages/on-device/src/loudness.ts';
import { checkBrowser, root } from './check-browser.mjs';

const rate = 48000;
function wav(seconds, sample) {
  const n = seconds * rate, file = Buffer.alloc(44 + n * 4);
  file.write('RIFF'); file.writeUInt32LE(file.length - 8, 4); file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(2, 22);
  file.writeUInt32LE(rate, 24); file.writeUInt32LE(rate * 4, 28); file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) file.writeInt16LE(Math.round(32767 * sample(i / rate)), 44 + i * 4 + c * 2);
  return file;
}
const loud = wav(4, t => .8 * Math.sin(2 * Math.PI * 220 * t));
const spoken = await readFile(join(root, 'docs/local-runs/speech.wav'));
const words = (spoken.length - 44) / 2;
const quiet = wav(4, t => .25 * spoken.readInt16LE(44 + 2 * (Math.floor(t * 24000) % words)) / 32768);

await checkBrowser(async ({ page, width, goto, button, capture, write }) => {
  const measure = async bytes => {
    const channels = await page.evaluate(async base64 => {
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const audio = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(bytes.buffer);
      return Array.from({ length: audio.numberOfChannels }, (_, c) => {
        const data = new Uint8Array(audio.getChannelData(c).slice().buffer);
        let text = '';
        for (let i = 0; i < data.length; i += 32768) text += String.fromCharCode(...data.subarray(i, i + 32768));
        return btoa(text);
      });
    }, bytes.toString('base64'));
    const samples = channels.map(text => new Float32Array(Uint8Array.from(Buffer.from(text, 'base64')).buffer));
    const over = samples[0].reduce((count, value) => count + (Math.abs(value) > 1), 0) / samples[0].length;
    return { ...await measureLoudness(samples, rate), over };
  };
  const add = async (label, file) => {
    await button(label).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  const start = async sounds => {
    await goto('#/editing-room?tool=moments');
    await button('Media').click();
    await add('Add clips', join(root, 'apps/web/public/reel/after-hours.mp4'));
    await page.locator('.clip-video').waitFor();
    for (const [i, buffer] of sounds.entries()) {
      await add('Add sound', { name: `Sound ${i + 1}.wav`, mimeType: 'audio/wav', buffer });
      await page.waitForFunction(count => document.querySelectorAll('.clip-audio').length === count, i + 1);
    }
  };
  const panel = page.getByRole('region', { name: 'Loudness' });
  const pick = value => panel.getByLabel('Export loudness').selectOption(value);
  const check = async () => {
    await button('Check loudness').click();
    await panel.getByText(/LUFS/).last().waitFor({ timeout: 30000 });
    return panel.locator('[role=status]').innerText();
  };
  const exported = async () => {
    await page.locator('.moment-pending').waitFor({ state: 'hidden' });
    const download = page.waitForEvent('download', { timeout: 90000 });
    await button('Export').click();
    return measure(await readFile(await (await download).path()));
  };

  await start([loud, loud]);
  const warning = await check();
  assert.match(warning, /Peaks above 0 dB will distort/);
  await panel.scrollIntoViewIfNeeded();
  await capture('loudness-warning');
  const untouched = await exported();
  assert.ok(untouched.over > .1, 'The test sounds no longer distort: ' + JSON.stringify(untouched));
  await pick('peak');
  await check();
  const safe = await exported();
  assert.ok(safe.over === 0 && safe.peak < 0, JSON.stringify(safe));
  await pick('-14');
  const promised = await check();
  const online = await exported();
  assert.ok(Math.abs(online.lufs + 14) < .5 && online.over === 0, JSON.stringify(online));
  await panel.scrollIntoViewIfNeeded();
  await capture('loudness-matched');
  // The choice belongs to the edit and survives a reload.
  await page.reload();
  await button('Media').click();
  await panel.waitFor();
  assert.equal(await panel.getByLabel('Export loudness').inputValue(), '-14');

  await button('Edits').click();
  await page.getByText('New edit', { exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('.clip-video, .clip-audio'));
  await button('Media').click();
  await add('Add clips', join(root, 'apps/web/public/reel/after-hours.mp4'));
  await page.locator('.clip-video').waitFor();
  await add('Add sound', { name: 'Quiet voice.wav', mimeType: 'audio/wav', buffer: quiet });
  await page.locator('.clip-audio').waitFor();
  const before = await exported();
  await pick('-16');
  await check();
  const speech = await exported();
  assert.ok(before.lufs < -28 && Math.abs(speech.lufs + 16) < .7 && speech.peak < 0, JSON.stringify({ before, speech }));
  // The quick mixer offers the same choice.
  await goto('#/audio/sound');
  const load = async (label, file) => {
    await button(label).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file);
    await button('Change ' + label).waitFor();
  };
  await load('Original clip', join(root, 'apps/web/public/reel/after-hours.mp4'));
  await load('New recording', { name: 'Quiet voice.wav', mimeType: 'audio/wav', buffer: quiet });
  await page.getByLabel('Export loudness').selectOption('-16');
  await button('Mix audio locally').click();
  await button('Mix audio locally').waitFor({ timeout: 90000 });
  await page.locator('.made-open').first().click();
  await page.locator('.viewer-media video').waitFor();
  const saved = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: 'Download' }).click();
  const mixed = await measure(await readFile(await (await saved).path()));
  assert.ok(Math.abs(mixed.lufs + 16) < .7 && mixed.peak < 0, JSON.stringify(mixed));
  const result = { mixed, untouched, safe, promised, online, quietVoice: before, matchedVoice: speech };
  console.log(width, result);
  await write('loudness', result);
});
