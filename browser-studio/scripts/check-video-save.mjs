// The runner here only returns the studio's existing MP4. This verifies the
// controls at both widths. It is not evidence of a model run.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { guardVideoRequests } from './video-proof-guard.mjs';
import { checkBrowser, root } from './check-browser.mjs';
import { compact, makeVideo, model, submit } from './video-proof-flow.mjs';

const original = await readFile(join(root, 'apps/web/public/reel/after-hours.mp4'));
await checkBrowser(async ({ page, base, goto, width, mobile, capture, write }) => {
  const origin = 'http://127.0.0.1:47859', token = 'offline-test';
  const name = mobile ? compact : model;
  const attempts = [], polls = [], rejected = [];
  const send = (route, json) => route.fulfill({ json, headers: { 'access-control-allow-origin': new URL(base).origin } });
  await page.addInitScript(({ origin, token }) => {
    window.__OPEN_STUDIO__ = { token, origin, comfy: location.origin + '/__comfy' };
  }, { origin, token });
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === new URL(base).origin && url.pathname.startsWith('/__comfy/') && req.method() === 'GET')
      return send(route, { devices: [{ name: 'MPS', vram_total: 24 * 2 ** 30 }] });
    if (url.origin !== origin) return route.fallback();
    if (req.headers().authorization === 'Bearer ' + token) {
      if (req.method() === 'GET' && url.pathname === '/status') return send(route, {
        memoryGB: 24, vramGB: 24, gpu: 'Offline test', diskGB: 100, comfy: true, installing: false,
        progress: 100, models: [], recommendation: null, reason: '',
      });
      if (req.method() === 'POST' && url.pathname === '/local-video') {
        const body = req.postDataJSON();
        if (body.action === 'inspect' && body.model === submit.model) return send(route, {
          model: submit.model, name, ...(mobile && { variant: 'compact' }), license: 'Apache-2.0',
          gb: mobile ? 4.5 : 11, ready: true, installed: true, canInstall: false,
        });
        if (body.action === 'submit') {
          attempts.push(body);
          return send(route, { id: 'offline_fixture' });
        }
        if (body.action === 'status' && body.model === submit.model && body.id === 'offline_fixture') {
          polls.push(body);
          if (polls.length === 1) return send(route, { state: 'pending' });
          return send(route, { state: 'completed', video: 'data:video/mp4;base64,' + original.toString('base64') });
        }
      }
    }
    rejected.push(req.method() + ' ' + url.pathname);
    return route.abort();
  });
  const guard = await guardVideoRequests(page);
  await goto('#/gpu');
  await guard.arm();
  const result = await makeVideo(page, base, key => capture('simulated-' + key), 15000);
  const proof = await guard.verify(result.bytes);
  assert.equal(proof.polls, 2);
  assert.equal(result.name, name);
  assert.equal(polls.length, 2);
  assert.deepEqual(attempts, [submit]);
  assert.deepEqual(rejected, []);
  assert.ok(original.equals(result.bytes));
  assert.equal(result.info.frames, 96);
  await write('simulated-video', { fixture: 'apps/web/public/reel/after-hours.mp4', name, request: attempts[0],
    replies: ['pending', 'completed'], unchangedDownloads: 2, decodedFixture: result.info, measurements: result.measured });
  console.log(width, name, 'controls, simulated submission, polling, playback, downloads and reuse verified');
});
