import assert from 'node:assert/strict';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { checkBrowser } from './check-browser.mjs';
import { downloadProject, exportMovie, frame, preview } from './editor-output.mjs';

// A calibration target with known motion and a hard cut at frame 24.
// Encode locally, without model assets, filesystem writes or external traffic.
async function source(page) {
  const packets = await page.evaluate(async () => {
    const packets = [];
    const ctx = new OffscreenCanvas(400, 200).getContext('2d');
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        const config = meta?.decoderConfig?.description;
        packets.push({ data: Array.from(bytes), type: chunk.type, timestamp: chunk.timestamp, duration: chunk.duration,
          description: config ? Array.from(new Uint8Array(config)) : undefined });
      },
      error(error) { throw error; },
    });
    encoder.configure({ codec: 'avc1.42001f', width: 400, height: 200, bitrate: 3000000, framerate: 24, avc: { format: 'avc' } });
    for (let index = 0; index < 48; index++) {
      const x = index < 24 ? 120 + 4 * index : 272 - 4 * (index - 24);
      ctx.fillStyle = index < 24 ? '#112939' : '#c6e8dd';
      ctx.fillRect(0, 0, 400, 200);
      for (const [radius, color] of [[23, '#222222'], [19, '#ec2511'], [5, '#ffffff']]) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, 100, radius, 0, 2 * Math.PI); ctx.fill();
      }
      const part = new VideoFrame(ctx.canvas, { timestamp: Math.round(index * 1e6 / 24), duration: Math.round(1e6 / 24) });
      encoder.encode(part, { keyFrame: index % 24 === 0 });
      part.close();
    }
    await encoder.flush();
    encoder.close();
    return packets;
  });
  const target = new ArrayBufferTarget();
  const mux = new Muxer({ target, video: { codec: 'avc', width: 400, height: 200, frameRate: 24 }, fastStart: 'in-memory' });
  for (const p of packets) mux.addVideoChunkRaw(Uint8Array.from(p.data), p.type, p.timestamp, p.duration,
    p.description && { decoderConfig: { codec: 'avc1.42001f', description: Uint8Array.from(p.description).buffer } });
  mux.finalize();
  return { name: 'Target.mp4', mimeType: 'video/mp4', buffer: Buffer.from(target.buffer) };
}

function center(video) {
  const ctx = new OffscreenCanvas(90, 160).getContext('2d');
  ctx.drawImage(video, 0, 0, 90, 160);
  const pixels = ctx.getImageData(0, 0, 90, 160).data;
  let total = 0, count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] > 155 && pixels[i + 1] < 80 && pixels[i + 2] < 70) {
      total += (i / 4 % 90) + .5;
      count++;
    }
  }
  if (count < 400) throw Error('The red target has left the crop.');
  return +(100 * total / count / 90).toFixed(2);
}

await checkBrowser(async context => {
  const { page, goto, width, button, capture, write } = context;
  await goto('#/ai/video/reframe');
  await button('Choose video').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(await source(page));
  await button('Follow subject').click();
  const target = button('Mark subject');
  const clickAt = async x => {
    await page.waitForFunction(() => {
      const area = document.querySelector('.follow-area');
      return area && !area.disabled && area.clientWidth === 2 * area.clientHeight;
    });
    const box = await target.boundingBox();
    await target.click({ position: { x: box.width * x, y: box.height / 2 } });
  };
  await clickAt(.30);
  await button('Track subject').click();
  await button('Apply tracking').waitFor();
  const review = page.getByLabel('Review cuts and uncertain matches');
  await review.selectOption('1');
  await page.waitForFunction(() => {
    const video = document.querySelector('.follow-area video');
    return video && !video.seeking && Math.abs(video.currentTime - 1) < .01;
  });
  await capture('scene-change');
  const tracked = await page.locator('.follow-point').evaluate(element => parseFloat(element.style.left));
  assert.ok(Math.abs(tracked - 68) < 3, 'Failed to locate the target after the cut, got ' + tracked);
  await clickAt(.68);
  await button('Correction 1.00 s').waitFor();
  await button('Track subject').click();
  await button('Apply tracking').waitFor();
  await capture('correction');
  await button('Apply tracking').click();
  await button('Review tracking').waitFor();
  await button('Open in Editing Room').click();
  await button('Review tracking').waitFor();
  const playhead = page.getByRole('slider', { name: 'Playhead' });
  await playhead.click({ position: { x: 60, y: 6 } });
  await button('Cut here (S)').click();
  await page.locator('.moment-pending').waitFor({ state: 'hidden' });
  await page.reload();
  await page.locator('.clip-video').nth(1).click();
  await button('Review tracking').click();
  await button('Correction 1.00 s').click();
  await button('Apply tracking').click();
  await playhead.click({ position: { x: 90, y: 5 } });
  await preview(page, data => data.rgb[1] > 145);
  await page.locator('.edit-view').scrollIntoViewIfNeeded();
  await capture('editor');
  await page.getByRole('link', { name: 'Share editable timeline' }).click();
  const edit = await downloadProject(page, button('Save editable timeline'));
  const settings = JSON.parse(edit.toString('utf8', 12, edit.readUInt32BE(8) + 12));
  assert.equal(settings.clips.length, 2);
  assert.deepEqual(settings.clips[0].framing, settings.clips[1].framing);
  const samples = settings.clips[0].framing.track;
  assert.equal(samples.length, 24);
  assert.ok(samples.some(p => p.time === 1 && p.manual && p.cut));
  await goto('#/editor');
  await page.locator('.clip-video').nth(1).waitFor();
  const { video, info } = await exportMovie(context, 'Reframe · Target.mp4', 2, false, 0, '9:16');
  const measured = [];
  for (const index of [0, 6, 12, 18, 23, 24, 30, 36, 42, 46]) {
    await video.evaluate(frame, index / 24 + .004);
    const x = await video.evaluate(center);
    assert.ok(Math.abs(x - 50) < 6, 'Target center is ' + x + '% on frame ' + index);
    measured.push({ frame: index, centerPercent: x });
  }
  await capture('decoded');
  await write('tracking', { info, detectedAfterCut: tracked, correctionTime: 1, samples: samples.length, measured });
  console.log(width, 'tracking verified, largest horizontal displacement in percent', Math.max(...measured.map(v => Math.abs(v.centerPercent - 50))));
});
