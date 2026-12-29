// Offline behavior tests. The simulated speech worker stalls first, then supplies a known PCM test buffer.
// scripts/prove-generation.mjs is a separate, opt-in test for real inference.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const out = process.env.STUDIO_SCREEN_DIR;
if (out) mkdirSync(out, { recursive: true });
const server = await preview({ root: fileURLToPath(new URL('../apps/web', import.meta.url)), preview: { host: '127.0.0.1', port: 0, open: false } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome', headless: true });
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 844 } });
    context.setDefaultTimeout(8500);
    const errors = [];
    context.on('page', tab => tab.on('pageerror', err => errors.push(err.message)));
    await context.route('**/*', route => {
      const request = route.request();
      if (request.url().startsWith(base + '/')) return route.continue();
      errors.push('Unexpected external request');
      return route.abort();
    });
    await context.addInitScript(() => {
      const Native = window.Worker;
      window.Worker = class {
        constructor(url, options) {
          if (!new URL(url).pathname.includes('/assets/worker-')) return new Native(url, options);
        }
        terminate() { sessionStorage.setItem('terminated', 'yes'); }
        postMessage({ text }) {
          const calls = Number(sessionStorage.getItem('speech-calls')) + 1;
          sessionStorage.setItem('speech-calls', calls);
          if (calls === 1) { this.onmessage({ data: { status: 'Test worker waiting' } }); return; }
          const raw = new ArrayBuffer(48044);
          const v = new DataView(raw);
          const tag = (at, s) => new Uint8Array(raw, at, s.length).set(new TextEncoder().encode(s));
          tag(0, 'RIFF'); tag(8, 'WAVEfmt '); tag(36, 'data');
          v.setUint32(4, 48036, true); v.setUint32(16, 16, true);
          v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 24000, true);
          v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
          v.setUint32(40, 48000, true);
          new Int16Array(raw, 44).fill(text.length * 10);
          this.onmessage({ data: { blob: new Blob([raw], { type: 'audio/wav' }) } });
        }
      };
    });
    const page = await context.newPage();
    const button = (name, tab = page) => tab.getByRole('button', { name, exact: true });
    const capture = async label => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      if (out) await page.screenshot({ path: out + '/' + label + '-' + width + '.jpg', animations: 'disabled', quality: 87 });
    };
    await page.goto(base + '/#/canvas');
    await page.getByRole('button', { name: /Local voiceover/ }).click();
    const prompt = page.getByRole('textbox', { name: 'Prompt', exact: true });
    await prompt.fill('The light shines across the sea.');
    await page.getByLabel('Name', { exact: true }).fill('Offline test');
    const graphUrl = page.url();
    const connections = async index => {
      await button('Edit connections').click();
      const field = page.getByLabel('3. Voice level · Speech', { exact: true });
      assert.deepEqual(await field.locator('option').allTextContents(), ['Disconnected', '2. Make speech']);
      await field.selectOption({ index });
      await button('Done').click();
    };
    await button('Run all').click();
    await page.locator('.desk-progress').getByText(/Test worker waiting/).waitFor();
    await button('Stop').click();
    await button('Retry').waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('terminated')), 'yes');
    await button('Retry').click();
    await page.getByText('3 of 3 complete', { exact: true }).waitFor();
    await connections(0);
    await button('Run all').click();
    await page.locator('.desk-progress').getByText(/Connect the output/).waitFor();
    await page.getByText('2 of 3 complete · 1 failed', { exact: true }).waitFor();
    await button('Run all').waitFor();
    await capture('failed-link');
    await page.reload();
    await button('Retry').waitFor();
    assert.equal(await prompt.inputValue(), 'The light shines across the sea.');
    assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Offline test');
    await connections(1);
    await button('Retry').click();
    await page.getByText('3 of 3 complete', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('speech-calls')), '3');
    await page.waitForFunction(() => [...document.querySelectorAll('article audio')].filter(a => a.duration === 1).length === 2);
    await capture('retry-complete');
    await page.reload();
    await page.getByText('3 of 3 complete', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'Work together' }).click();
    await button('Start room').click();
    await button('Invite').click();
    const invite = await page.getByLabel('Invite link', { exact: true }).inputValue();
    await button('Close').click();
    const peer = await context.newPage();
    await peer.goto(invite);
    await button('Join room', peer).click();
    await peer.getByText('2 present').waitFor();
    const peerText = peer.getByRole('textbox', { name: 'Prompt', exact: true });
    assert.equal(await peerText.inputValue(), 'The light shines across the sea.');
    assert.equal(await peer.locator('audio').count(), 0);
    await peerText.fill('Revision for the second editor.');
    await page.waitForFunction(() => document.querySelector('textarea')?.value === 'Revision for the second editor.');
    await page.mouse.move(235, 286);
    await peer.locator('.desk-peer').waitFor();
    const warning = new Promise(resolve => peer.once('dialog', async dialog => {
      assert.match(dialog.message(), /Run this shared graph/);
      await dialog.dismiss();
      resolve();
    }));
    await button('Run all', peer).click();
    await warning;
    assert.equal(await peer.evaluate(() => sessionStorage.getItem('speech-calls')), null);
    await button('Save & exit', peer).click();
    await peer.waitForURL(/#\/canvas\/flow_/);
    assert.notEqual(peer.url(), graphUrl);
    await peer.reload();
    assert.equal(await peerText.inputValue(), 'Revision for the second editor.');
    await page.goto(graphUrl);
    assert.equal(await prompt.inputValue(), 'The light shines across the sea.');
    assert.deepEqual(errors, []);
    await context.close();
    console.log(width + 'px passed wiring, stop, retry, reuse, reopen, invite, private outputs, cursors, confirmation and independent copies.');
  }
} finally {
  await browser.close();
  await server.close();
}
