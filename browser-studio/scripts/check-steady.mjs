import assert from 'node:assert/strict';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { checkBrowser } from './check-browser.mjs';
import { downloadButton, frame } from './editor-output.mjs';

// A slow pan with known handheld wobble added, and a red marker that the check
// follows by colour. The measurement shares no code with the steadying itself.
const COUNT = 60, FPS = 30, WIDTH = 640, HEIGHT = 360;
async function source(page) {
  const packets = await page.evaluate(async ({ COUNT, FPS, WIDTH, HEIGHT }) => {
    const packets = [];
    const ctx = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d');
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
    encoder.configure({ codec: 'avc1.42001f', width: WIDTH, height: HEIGHT, bitrate: 6000000, framerate: FPS, avc: { format: 'avc' } });
    for (let index = 0; index < COUNT; index++) {
      ctx.resetTransform();
      ctx.translate(WIDTH / 2 - 1.5 * (index - COUNT / 2) + 9 * Math.sin(index * 2.1), HEIGHT / 2 + 7 * Math.sin(index * 1.7));
      ctx.rotate(.012 * Math.sin(index * 2.6));
      let seed = 7;
      const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      ctx.fillStyle = '#33424a'; ctx.fillRect(-900, -900, 1800, 1800);
      for (let n = 0; n < 260; n++) {
        ctx.fillStyle = `hsl(${120 + 120 * next()} 30% ${15 + 60 * next()}%)`;
        ctx.fillRect(900 * (next() - .5), 600 * (next() - .5), 10 + 60 * next(), 10 + 60 * next());
      }
      ctx.fillStyle = '#ec2511'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 2 * Math.PI); ctx.fill();
      const part = new VideoFrame(ctx.canvas, { timestamp: Math.round(index * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      encoder.encode(part, { keyFrame: index % 30 === 0 });
      part.close();
    }
    await encoder.flush();
    encoder.close();
    return packets;
  }, { COUNT, FPS, WIDTH, HEIGHT });
  const target = new ArrayBufferTarget();
  const mux = new Muxer({ target, video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: FPS }, fastStart: 'in-memory' });
  for (const p of packets) mux.addVideoChunkRaw(Uint8Array.from(p.data), p.type, p.timestamp, p.duration,
    p.description && { decoderConfig: { codec: 'avc1.42001f', description: Uint8Array.from(p.description).buffer } });
  mux.finalize();
  return { name: 'Handheld.mp4', mimeType: 'video/mp4', buffer: Buffer.from(target.buffer) };
}

/** Marker position, and the darkest border pixel: an uncovered edge is pure black. */
function look(video) {
  const { videoWidth: w, videoHeight: h } = video;
  const ctx = new OffscreenCanvas(w, h).getContext('2d');
  ctx.drawImage(video, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  let x = 0, y = 0, count = 0, edge = 255;
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]], column = i % w, row = Math.floor(i / w);
    if (r > 155 && g < 90 && b < 80) { x += column; y += row; count++; }
    if (!column || !row || column === w - 1 || row === h - 1) edge = Math.min(edge, Math.max(r, g, b));
  }
  if (count < 400) throw Error('The red marker is missing.');
  return { x: x / count, y: y / count, edge };
}
async function measure(video) {
  const points = [];
  for (let index = 0; index < COUNT; index++) {
    await video.evaluate(frame, (index + .5) / FPS);
    points.push(await video.evaluate(look));
  }
  let jolt = 0;
  for (let i = 2; i < COUNT; i++)
    jolt += (points[i].x - 2 * points[i - 1].x + points[i - 2].x) ** 2 + (points[i].y - 2 * points[i - 1].y + points[i - 2].y) ** 2;
  return { jolt: Math.sqrt(jolt / (COUNT - 2)), travel: points.at(-1).x - points[0].x, edge: Math.min(...points.map(p => p.edge)) };
}

await checkBrowser(async ({ page, goto, width, button, capture, write }) => {
  await goto('#/video/steady');
  await capture('steady-empty');
  await page.locator('.steady .slot-ask').click();
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(await source(page));
  await button('Steady clip').click();
  await button('Stop').click();
  await button('Steady clip').waitFor();
  await button('Steady clip').click();
  await button('Download').waitFor({ timeout: 90000 });
  const before = await measure(page.getByLabel('Original clip'));
  const after = await measure(page.getByLabel('Steadied clip'));
  await page.getByLabel('Steadied clip').evaluate(frame, 1);
  await page.getByLabel('Original clip').evaluate(frame, 1);
  await capture('steady-result');
  assert.ok(after.jolt < before.jolt * .2, `Shake went from ${before.jolt} to ${after.jolt} pixels`);
  assert.ok(Math.abs(after.travel / before.travel - 1) < .5, `The pan changed from ${before.travel} to ${after.travel} pixels`);
  assert.ok(after.edge > 8, 'A border is showing');
  const bytes = await downloadButton(page, button('Download'));
  assert.equal(bytes.toString('latin1', 4, 8), 'ftyp');
  await page.getByText('Saved to Library').waitFor();
  const report = await page.locator('.steady > [role=status]').innerText();
  await write('steady', { before, after, report });
  console.log(width, 'shake in pixels', before.jolt.toFixed(2), 'to', after.jolt.toFixed(2), '|', report);
});
