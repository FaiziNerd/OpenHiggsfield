// Decode the saved native output offline. This check cannot trigger generation.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { compact, measureMotion, model, submit, verifyMotion, verifyNative, videoInfo } from './video-proof-flow.mjs';

const read = file => readFile(new URL('../docs/local-runs/' + file, import.meta.url));
const report = JSON.parse(await read('video.json'));
assert.equal(report.screen, 'Video');
assert.ok([model, compact].includes(report.model));
assert.equal(report.licence, 'Apache-2.0');
assert.deepEqual(report.submitted, submit);
assert.equal(report.sent, 1);
assert.ok(report.polls > 0 && Number.isFinite(report.seconds) && report.seconds > 0);
assert.ok(Number.isFinite(Date.parse(report.captured)));
assert.equal(report.file, 'video.mp4');
const bytes = await read(report.file);
assert.equal(report.bytes, bytes.length);
const digest = createHash('sha256').update(bytes).digest('hex');
for (const key of ['sha256', 'nativeSha256', 'librarySha256']) assert.equal(report[key], digest);
const info = videoInfo(bytes);
assert.deepEqual(report.info, info);
verifyNative(info);
verifyMotion(info, report.measured);
for (const shot of ['video-ready', 'video-prompt', 'video', 'video-library']) {
  const jpg = await read(shot + '.jpg');
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9);
}
const browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome', headless: true });
try {
  const page = await browser.newPage({ offline: true });
  await page.evaluate(data => {
    const element = document.createElement('video');
    element.src = 'data:video/mp4;base64,' + data;
    element.preload = 'auto';
    document.body.append(element);
  }, bytes.toString('base64'));
  verifyMotion(info, await page.locator('video').evaluate(measureMotion));
} finally {
  await browser.close();
}
console.log(report.model, report.seconds + 's', report.file, info);
