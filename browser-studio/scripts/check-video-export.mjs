// Exercise the real production controls with original local files. No model
// inference, provider accounts, uploads or remote codecs are used.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createFile, MP4BoxBuffer } from 'mp4box';
import { preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.STUDIO_SCREEN_DIR;
if (out) await mkdir(out, { recursive: true });
const working = await mkdtemp(join(tmpdir(), 'studio-exports-'));
const server = await preview({ root: join(root,'apps/web'), preview:{ host:'127.0.0.1', port:0, open:false } });
const base = 'http://127.0.0.1:' + server.httpServer.address().port;
const browser = await chromium.launch({channel:process.env.SCREEN_BROWSER || 'chrome',headless:true});
const results = [];
const errors = [];
const reference = await readFile(join(root,'docs/local-runs/speech.wav'));
function delayMs(a,b) {
  // Compare 5 ms amplitude envelopes over the entire clip to catch a shifted dub.
  let best = { score: -1, ms: Infinity };
  for(let offset=-50;offset<=50;offset++) {
    let dot = 0, aa = 0, bb = 0;
    for(let i=0;i<a.length;i++) {
      const x=a[i], y=b[i+offset] ?? 0;
      dot += x*y;
      aa += x*x;
      bb += y*y;
    }
    const score=dot/Math.sqrt(aa*bb);
    if(score>best.score) best={score,ms:offset*5};
  }
  return best;
}
try {
  let source = join(root, 'apps/web/public/reel/after-hours.mp4');
  for (const [mode, width] of [['dub',1440], ['hdr',1440], ['30',390], ['48',1440], ['60',390]]) {
    const page = await browser.newPage({ viewport:{ width, height: width === 1440 ? 900 : 844 } });
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      if (route.request().url().startsWith(base + '/')) return route.continue();
      errors.push('Unexpected network request ' + route.request().url().slice(0,64));
      return route.abort();
    });
    const button = name => page.getByRole('button',{name, exact:true});
    const load = async (label, file) => {
      await button(label).click();
      await page.locator('input[type=file]').last().setInputFiles(file);
      await button('Change ' + label).waitFor();
    };
    const dub = mode === 'dub';
    await page.goto(base + (dub ? '/#/audio/translate' : '/#/video/edit'));
    await load(dub ? 'Original clip' : 'Your clip',source);
    if (dub) await load('New recording',join(root,'docs/local-runs/speech.wav'));
    else await page.locator('select').filter({has: page.locator('option[value=hdr]')}).selectOption(mode);
    const go = button(dub ? 'Replace audio locally' : 'Convert locally');
    const status = page.locator('small[role=status]').last();
    if (mode === 'hdr') {
      await go.click();
      await button('Stop export').click();
      await status.filter({hasText:'Stopped.'}).waitFor();
      assert.equal(await page.locator('.made-open').count(),0);
    }
    await go.click();
    await go.waitFor({ timeout:120000 });
    assert.match(await status.innerText(),/Saved to your video library/);
    await page.locator('.made-open').first().click();
    const video = page.locator('.viewer-media video');
    await video.waitFor();
    const {original, waveform, ...playback} = await video.evaluate(async (element, wav) => {
      await element.play();
      element.pause();
      const capture = async t => {
        const ready = new Promise((resolve,reject) => {
          element.addEventListener('seeked',resolve,{once:true});
          element.addEventListener('error',()=>reject(Error('Playback failed.')),{once:true});
        });
        element.currentTime = t;
        await ready;
        const ctx = new OffscreenCanvas(80,45).getContext('2d');
        ctx.drawImage(element,0,0,80,45);
        return ctx.getImageData(0,0,80,45).data;
      };
      const a = await capture(.2), b = await capture(1.8);
      const delta = a.reduce((n,value,i) => n + Math.abs(value - b[i]),0) / a.length;
      const bytes = await (await fetch(element.src)).arrayBuffer();
      const audio = await new OfflineAudioContext(1,48000,48000).decodeAudioData(bytes);
      const source = await new OfflineAudioContext(1,48000,48000).decodeAudioData(Uint8Array.from(atob(wav), char => char.charCodeAt(0)).buffer);
      const envelope = buffer => {
        const samples = buffer.getChannelData(0);
        const n = buffer.sampleRate / 200;
        return Array.from({length:Math.floor(buffer.length/n)}, (_,i) =>
          Math.sqrt(samples.subarray(i*n,(i+1)*n).reduce((sum,x)=>sum+x*x,0) / n));
      };
      const rms = Math.sqrt(audio.getChannelData(0).reduce((sum,sample)=>sum + sample ** 2,0) / audio.length);
      return { original:envelope(source),waveform:envelope(audio),width:element.videoWidth, height:element.videoHeight, duration:element.duration, audioSeconds:audio.duration, rms, delta };
    },reference.toString('base64'));
    playback.audioLag=delayMs(original,waveform);
    assert.ok(playback.audioLag.score > .95 && Math.abs(playback.audioLag.ms) <= 20,JSON.stringify(playback.audioLag));
    assert.ok(playback.delta > .3 && playback.rms > .005);
    assert.ok(Math.abs(playback.duration - 4) < .15 && Math.abs(playback.duration - playback.audioSeconds) < .2);
    assert.equal(playback.width,640);
    assert.equal(playback.height,360);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    if(out) await page.screenshot({path:join(out,mode+'-'+width+'.jpg'),quality:86,animations:'disabled'});
    const download = page.waitForEvent('download');
    await page.getByRole('dialog').getByRole('button',{name:'Download'}).click();
    const path = join(working,mode+'.mp4');
    await (await download).saveAs(path);
    const bytes = await readFile(path);
    const file = createFile(false);
    file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(Uint8Array.from(bytes).buffer,0),true);
    file.flush();
    const info = file.getInfo();
    assert.equal(info.audioTracks.length,1);
    const track = info.videoTracks[0];
    const fps = ['dub','hdr'].includes(mode) ? 24 : Number(mode);
    assert.equal(track.nb_samples,4*fps);
    if(mode === 'hdr'){
      assert.match(track.codec,/^vp09\.02/);
      const vpc = bytes.indexOf('vpcC');
      assert.ok(vpc > 0 && bytes[vpc+10] >> 4 === 10);
      assert.equal(bytes.subarray(vpc+11,vpc+14).toString('hex'),'091009');
      assert.ok(bytes.includes(Buffer.from('6e636c7800090010000900','hex')));
    } else assert.match(track.codec,/^avc1/);
    const report = { mode, width, fps, codec:track.codec, audioCodec:info.audioTracks[0].codec, playback, sha256:createHash('sha256').update(bytes).digest('hex') };
    results.push(report);
    console.log(mode,fps,track.codec,playback);
    if(dub) source=path;
    await page.close();
  }
  assert.deepEqual(errors,[]);
  if(out) await writeFile(join(out,'exports.json'),JSON.stringify(results,null,2)+'\n');
}finally{
  await browser.close();
  await server.close();
  await rm(working,{recursive:true,force:true});
}
