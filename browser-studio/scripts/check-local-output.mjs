// Read the saved evidence without starting a model, server or network request.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const name = process.argv[2];
const models = {
  sprite: ['Image', 'Mini Pixel Art L-P1', 'MIT'],
  image: ['Image', 'Z-Image Turbo', 'Apache-2.0'],
  speech: ['Audio', 'Kokoro-82M v1.0 ONNX Q8', 'Apache-2.0'],
  canvas: ['Canvas', 'Kokoro-82M v1.0 ONNX Q8', 'Apache-2.0']
};
if (!Object.hasOwn(models, name)) throw Error('Choose an evidence set from ' + Object.keys(models).join(', '));
const read = file => readFile(new URL('../docs/local-runs/' + file, import.meta.url));
const report = JSON.parse(await read(name + '.json'));
const { file, model, licence, screen, dimensions, input, saved, seconds } = report;
const image = screen === 'Image';
const sprite = name === 'sprite';
assert.deepEqual([screen, model, licence], models[name]);
assert.ok(Number.isFinite(seconds) && seconds > 0);
assert.ok(Number.isFinite(Date.parse(report.captured)));
assert.ok(input.trim());
assert.equal(file, name + (image ? '.png' : '.wav'));
const bytes = await read(file);
assert.equal(createHash('sha256').update(bytes).digest('hex'), report.sha256);
assert.equal(bytes.length, report.bytes);
assert.equal(saved.length, 1);
assert.equal(saved[0].modelName, sprite ? 'Mini Pixel Art' : image ? model : 'Kokoro · Browser voice');
assert.equal(saved[0].kind, image ? 'image' : 'audio');
if (name === 'canvas') assert.equal(saved[0].from, 'canvas');
const screenshot = await read(name + '.jpg');
assert.equal(screenshot.readUInt16BE(0), 0xffd8);
assert.equal(screenshot.readUInt16BE(screenshot.length - 2), 0xffd9);

if (image) {
  const size = sprite ? 16 : 768;
  if (sprite) {
    assert.equal(saved[0].seed, 137);
    assert.deepEqual(report.files, ['model.onnx', 'palette.bin', 'vocab.json'].map(path => '/__models/mini-pixel-art/' + path));
  } else {
    assert.deepEqual(report.submitted,{provider:'comfyui',model:'Z-Image Turbo',width:768,height:768,quality:'full',seed:137});
    assert.equal(saved[0].aspect,'1:1');
    assert.equal(saved[0].resolution,'full');
    assert.equal(saved[0].seed,137);
    assert.equal(report.nativeSha256,report.sha256);
    assert.ok(dimensions.distinctTones>20);
    for(const path of ['paired-image.jpg','image-prompt.jpg','image-library.jpg']){
      const shot=await read(path);
      assert.equal(shot.readUInt16BE(0),0xffd8);
      assert.equal(shot.readUInt16BE(shot.length-2),0xffd9);
    }
  }
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [size, size]);
  assert.deepEqual([dimensions.width, dimensions.height], [size, size]);
  const { chromium } = createRequire(import.meta.url)('playwright-core');
  const browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome', headless: true });
  try {
    const page = await browser.newPage({ offline: true });
    const colors = await page.evaluate(async data => {
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
      const { width, height } = bitmap;
      const ctx = new OffscreenCanvas(width, height).getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      const pixels = new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer);
      return new Set(pixels.filter(n => n >>> 24)).size;
    }, bytes.toString('base64'));
    assert.ok(colors > (sprite ? 4 : 20), 'The result lacks a usable range of colors.');
  } finally {
    await browser.close();
  }
} else {
  assert.deepEqual(report.files, ['cmudict.dict', 'onnx/model_quantized.onnx', 'voices/af_heart.bin'].map(path => '/__models/kokoro/' + path));
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(bytes.toString('ascii', 36, 40), 'data');
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
  assert.equal(bytes.readUInt32LE(40), bytes.length - 44);
  assert.deepEqual([bytes.readUInt16LE(20), bytes.readUInt16LE(22), bytes.readUInt32LE(24), bytes.readUInt16LE(34)], [1, 1, 24000, 16]);
  const count = (bytes.length - 44) / 2;
  assert.ok(Number.isInteger(count) && count > 24000);
  let peak = 0, energy = 0, crossings = 0, previous = 0;
  for (let offset = 44; offset < bytes.length; offset += 2) {
    const sample = bytes.readInt16LE(offset) / 32768;
    peak = Math.max(peak, Math.abs(sample));
    energy += sample ** 2;
    if (sample * previous < 0) ++crossings;
    previous = sample;
  }
  const rms = Math.sqrt(energy / count);
  assert.ok(peak > 0.01 && rms > 0.001 && crossings > 50);
  assert.equal(dimensions.sampleRate, 24000);
  assert.ok(Math.abs(count / 24000 - dimensions.duration) < 0.001);
  assert.ok(Math.abs(peak - dimensions.peak) < 0.0001 && Math.abs(rms - dimensions.rms) < 0.0001);
  if (name === 'canvas') {
    assert.ok(Math.abs(peak - 10 ** (-3 / 20)) < 0.001);
    assert.equal(bytes.readInt16LE(44), 0);
    assert.equal(bytes.readInt16LE(bytes.length - 2), 0);
  }
}
console.log(file, model, seconds + 's', 'validated saved output and measurements.');
