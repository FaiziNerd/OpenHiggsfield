import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { submit } from './video-proof-flow.mjs';

// Admit exactly one authenticated launcher submission. Observe the returned job
// ID before permitting polls. Use the same checks with the offline fixture.
export async function guardVideoRequests(page) {
  const errors = [];
  let origin, accepted, response, sent = 0, polls = 0;
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', reply => {
    const request = reply.request();
    if (request.method() !== 'POST' || reply.url() !== origin + '/local-video' || !reply.ok()) return;
    const action = request.postDataJSON().action;
    if (action === 'submit') accepted = reply.json().then(body => body.id).catch(() => undefined);
    if (action === 'status') response = reply.json().then(body => body.video).catch(() => undefined);
  });
  await page.route('**/*', async route => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.hostname === '127.0.0.1' && target.protocol === 'http:') {
      if (['GET', 'HEAD', 'OPTIONS'].includes(request.method())) return route.fallback();
      if (request.method() === 'POST' && target.pathname === '/local-video' &&
        request.headers().authorization?.startsWith('Bearer ')) {
        const body = request.postDataJSON();
        if (isDeepStrictEqual(body, { action: 'inspect', model: submit.model })) return route.fallback();
        if (target.origin === origin) {
          if (!sent && isDeepStrictEqual(body, submit)) {
            sent++;
            return route.fallback();
          }
          const id = await accepted;
          if (sent === 1 && id && isDeepStrictEqual(body, { action: 'status', model: submit.model, id })) {
            polls++;
            return route.fallback();
          }
        }
      }
    }
    errors.push('Blocked ' + request.method() + ' ' + target.pathname);
    return route.abort();
  });
  return {
    async arm() {
      origin = await page.evaluate(() => window.__OPEN_STUDIO__.origin);
      assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    },
    async verify(bytes) {
      assert.deepEqual(errors, []);
      assert.equal(sent, 1);
      assert.ok(polls > 0);
      const encoded = await response;
      assert.match(encoded, /^data:video\/mp4;base64,/);
      const native = Buffer.from(encoded.split(',')[1], 'base64');
      assert.ok(native.equals(bytes), 'Download changed the native MP4.');
      return { sent, polls, native };
    },
  };
}
