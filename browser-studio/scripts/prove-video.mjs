// Explicit opt-in. One local video submission, no weight downloads, no external traffic.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { guardVideoRequests } from './video-proof-guard.mjs';
import { chromium } from 'playwright-core';
import { launch } from '../../runtime/launch.mjs';
import { makeVideo, submit, verifyNative } from './video-proof-flow.mjs';

if (process.argv[2] !== '--video' || !process.env.COMFYUI_DIR)
  throw Error('Choose --video and set COMFYUI_DIR to the shared ComfyUI directory.');
process.env.STUDIO_NO_OPEN = '1';
const output = file => new URL('../docs/local-runs/' + file, import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const { url, stop } = await launch({ localPort: 0 });
let browser;
try {
  await mkdir(output(''), { recursive: true });
  browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(25000);
  const guard = await guardVideoRequests(page);
  await page.goto(url);
  await guard.arm();
  const capture = key => page.screenshot({ path: output(key + '.jpg').pathname, animations: 'disabled' });
  const run = await makeVideo(page, url, capture, 91 * 60 * 1000);
  const { sent, polls, native } = await guard.verify(run.bytes);
  verifyNative(run.info);
  const report = {
    screen: 'Video', model: run.name, licence: 'Apache-2.0', submitted: submit, seconds: run.seconds,
    sent, polls, file: 'video.mp4', bytes: run.bytes.length, info: run.info, measured: run.measured,
    sha256: hash(run.bytes), nativeSha256: hash(native), librarySha256: hash(run.restored),
    captured: new Date().toISOString(),
  };
  await writeFile(output(report.file), run.bytes);
  await writeFile(output('video.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(report);
} finally {
  await browser?.close();
  stop();
}
