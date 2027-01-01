// Export one timeline in every format, then again in a browser without H.264.
// Read each file back with a separate demuxer and with the browser's decoder.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { ALL_FORMATS, BufferSource, EncodedPacketSink, Input } from 'mediabunny';
import { checkBrowser, root } from './check-browser.mjs';
import { downloadButton } from './editor-output.mjs';

const source = join(root, 'docs/animatic/last-bend.mp4');
const SECONDS = 6, FPS = 24;

async function inspect(bytes) {
  const input = new Input({ source: new BufferSource(Uint8Array.from(bytes)), formats: ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
  const times = [];
  for await (const packet of new EncodedPacketSink(video).packets()) times.push(packet.timestamp);
  times.sort((a, b) => a - b);
  return {
    container: bytes.toString('latin1', 4, 8) === 'ftyp' ? 'mp4' : bytes.readUInt32BE(0) === 0x1a45dfa3 ? 'webm' : 'unknown',
    video: video.codec, audio: audio?.codec, size: [video.displayWidth, video.displayHeight], frames: times.length,
    longestGap: Math.max(...times.slice(1).map((t, i) => t - times[i])), duration: await input.computeDuration(), bytes: bytes.length,
  };
}
/** Compare a few frames and the sound with the source, as a viewer's browser decodes them. */
async function compare(page, bytes, type) {
  return page.evaluate(async ({ file, original, type }) => {
    const blob = (text, type) => new Blob([Uint8Array.from(atob(text), c => c.charCodeAt(0))], { type });
    const frames = async data => {
      const video = Object.assign(document.createElement('video'), { muted: true, src: URL.createObjectURL(data) });
      await new Promise((done, bad) => { video.onloadeddata = done; video.onerror = () => bad(Error('The file does not play.')); });
      const shots = [];
      for (const time of [.52, 2.52, 5.52]) {
        const ready = new Promise(done => video.addEventListener('seeked', done, { once: true }));
        video.currentTime = time; await ready; await new Promise(done => setTimeout(done, 60));
        const ctx = new OffscreenCanvas(64, 36).getContext('2d');
        ctx.drawImage(video, 0, 0, 64, 36);
        shots.push(ctx.getImageData(0, 0, 64, 36).data);
      }
      return shots;
    };
    const level = async data => {
      const sound = (await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await data.arrayBuffer())).getChannelData(0);
      return Math.sqrt(sound.reduce((n, x) => n + x * x, 0) / sound.length);
    };
    const a = blob(original, 'video/mp4'), b = blob(file, type);
    const [before, after] = [await frames(a), await frames(b)];
    return { difference: Math.max(...before.map((shot, i) => shot.reduce((n, x, j) => n + Math.abs(x - after[i][j]), 0) / shot.length)), loudness: await level(b) / await level(a) };
  }, { file: bytes.toString('base64'), original: (await import('node:fs')).readFileSync(source).toString('base64'), type });
}

await checkBrowser(async ({ page, goto, width, mobile, button, capture, write }) => {
  // The narrow run also stands in for a browser built without H.264.
  if (mobile) await page.addInitScript(() => {
    const ask = VideoEncoder.isConfigSupported.bind(VideoEncoder);
    VideoEncoder.isConfigSupported = async config => config.codec.startsWith('avc1') ? { supported: false, config } : ask(config);
  });
  await goto('#/video/edit');
  await button('Your clip').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(source);
  await button('Edit this clip on a timeline').click();
  await button('Export').waitFor();
  const choose = async name => {
    await button('Export format').click();
    const option = page.locator('.export-format').filter({ hasText: name });
    await option.waitFor();
    return option;
  };
  const report = {};
  const runs = mobile ? [['Automatic', 'mp4', 'vp9']] :
    [['Automatic', 'mp4', 'avc'], ['WebM · VP9', 'webm', 'vp9'], ['MP4 · AV1', 'mp4', 'av1']];
  for (const [name, container, codec] of runs) {
    const option = await choose(name);
    if (name === 'Automatic') {
      await capture('export-format');
      const h264 = page.locator('.export-format').filter({ hasText: 'MP4 · H.264' }).last();
      assert.equal(await h264.isDisabled(), mobile);
      if (mobile) assert.match(await option.innerText(), /VP9, because this browser cannot write H\.264/);
    }
    await option.click();
    const began = Date.now();
    const bytes = await downloadButton(page, button('Export'), 60000);
    const seconds = (Date.now() - began) / 1000;
    const file = await inspect(bytes), match = await compare(page, bytes, 'video/' + container);
    console.log(width, name, JSON.stringify({ ...file, ...match, seconds }));
    assert.equal(file.container, container);
    assert.equal(file.video, codec);
    assert.equal(file.frames, SECONDS * FPS);
    assert.ok(file.longestGap < 1.1 / FPS, 'A frame is missing');
    assert.ok(Math.abs(file.duration - SECONDS) < .1);
    assert.ok(match.difference < 4 && Math.abs(match.loudness - 1) < .1, JSON.stringify(match));
    await button('Export').waitFor();
    report[name] = { ...file, ...match, seconds };
  }
  if (!mobile) {
    await page.reload();
    await button('Export format').click();
    assert.equal(await page.locator('.export-format[aria-pressed=true] strong').innerText(), 'MP4 · AV1', 'The choice was forgotten');
  }
  await write('export-format', report);
});
