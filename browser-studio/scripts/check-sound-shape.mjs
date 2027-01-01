// Fade music and lower it under a voice, then measure the preview and the exported movie.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser, root } from './check-browser.mjs';
import { downloadButton } from './editor-output.mjs';

const rate = 48000;
function wav(seconds, sample) {
  const n = seconds * rate; const file = Buffer.alloc(44 + n * 2);
  file.write('RIFF'); file.writeUInt32LE(file.length - 8, 4); file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24); file.writeUInt32LE(rate * 2, 28); file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) file.writeInt16LE(Math.round(32767 * sample(i / rate)), 44 + i * 2);
  return file;
}
const tone = (hz, t) => Math.sin(2 * Math.PI * hz * t);
// Two words close together. The music should stay down between them.
const voice = wav(8, t => (t >= 3 && t < 3.8) || (t >= 4.2 && t < 5) ? .3 * tone(400, t) : 0);
const music = wav(8, t => .2 * tone(3000, t));
const still = join(root, 'apps/web/public/reel/amber-dunes.avif');
const moments = [.5, 1, 2.4, 3.2, 4, 4.9, 5.8, 7, 7.5];
// Full level is 1. A fade of 1 s at the start and 2 s at the end, and 12 dB down from 3 to 5 s.
const wanted = [.5, 1, 1, .251, .251, .251, 1, .5, .25];

/** How loud the 3 kHz music is around each moment. */
const levels = `((pcm, rate, moments) => moments.map(t => {
  let re = 0, im = 0; const n = Math.round(rate * .02), from = Math.round(t * rate) - n / 2;
  for (let i = 0; i < n; i++) { const p = 2 * Math.PI * 3000 * i / rate; re += pcm[from + i] * Math.cos(p); im += pcm[from + i] * Math.sin(p); }
  return Math.hypot(re, im) / n * 2 / .2;
}))`;

await checkBrowser(async ({ page, width, goto, button, capture, write }) => {
  await page.addInitScript(`{
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!(this.context instanceof OfflineAudioContext)) globalThis.previewed = ${levels}(this.buffer.getChannelData(0), this.buffer.sampleRate, ${JSON.stringify(moments)});
      return start.apply(this, args);
    };
  }`);
  await goto('#/editor');
  await page.reload();
  const add = async (label, file) => {
    await button(label).click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(file);
  };
  await goto('#/assets');
  await page.getByLabel('Library files').setInputFiles(still);
  await button('Select amber-dunes.avif').click();
  await button('New edit').click();
  await button('Open in Editing Room').click();
  await page.locator('.track-picture .clip').click();
  await page.getByLabel('Length').fill('8');
  await add('Add sound', { name: 'voice.wav', mimeType: 'audio/wav', buffer: voice });
  await page.locator('.clip-audio').waitFor();
  await add('Add sound', { name: 'music.wav', mimeType: 'audio/wav', buffer: music });
  const song = page.locator('.clip-audio', { hasText: 'music.wav' });
  await song.waitFor();
  // New sounds start at the playhead, so put both at the beginning.
  for (const name of ['voice.wav', 'music.wav']) {
    await page.locator('.clip-audio', { hasText: name }).dispatchEvent('click');
    await page.getByLabel('Start (s)').fill('0');
    await page.getByLabel('Start (s)').press('Tab');
  }
  await page.getByLabel('Fade in').fill('1');
  await page.getByLabel('Fade out').fill('2');
  await page.getByLabel('Lower under voices').selectOption('12');
  await page.getByLabel('Lower under voices').scrollIntoViewIfNeeded();
  await capture('sound-shape');
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  await song.waitFor();

  await button('Play').click();
  await page.waitForFunction(() => globalThis.previewed, undefined, { timeout: 20000 });
  const preview = await page.evaluate(() => globalThis.previewed);
  await button('Pause').click();
  const movie = await downloadButton(page, button('Export'), 60000);
  const exported = await page.evaluate(`(async () => {
    const bytes = Uint8Array.from(atob(${JSON.stringify(movie.toString('base64'))}), c => c.charCodeAt(0));
    const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes.buffer);
    return ${levels}(sound.getChannelData(0), 48000, ${JSON.stringify(moments)});
  })()`);
  console.log(width, 'preview', preview.map(v => v.toFixed(2)).join(' '), 'export', exported.map(v => v.toFixed(2)).join(' '));
  for (const [name, heard] of Object.entries({ preview, exported })) wanted.forEach((want, i) =>
    assert.ok(Math.abs(heard[i] - want) < .06, `${name} at ${moments[i]} s is ${heard[i]}, not ${want}`));
  await write('measured', { moments, wanted, preview, exported });
});
