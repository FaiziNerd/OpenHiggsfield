// Real browser audio export, with a measured test signal in place of a song.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createFile, MP4BoxBuffer } from 'mp4box';
import { checkBrowser,root } from './check-browser.mjs';

const rate=48000;
function stereoWav(length,sample){
  const n=Math.round(length*rate);
  const file=Buffer.alloc(44+n*4);
  file.write('RIFF');file.writeUInt32LE(file.length-8,4);file.write('WAVEfmt ',8);
  file.writeUInt32LE(16,16);file.writeUInt16LE(1,20);file.writeUInt16LE(2,22);
  file.writeUInt32LE(rate,24);file.writeUInt32LE(rate*4,28);file.writeUInt16LE(4,32);
  file.writeUInt16LE(16,34);file.write('data',36);file.writeUInt32LE(n*4,40);
  for(let i=0;i<n;i++)for(let c=0;c<2;c++)file.writeInt16LE(Math.round(32767*sample(i/rate,c)),44+i*4+c*2);
  return file;
}
const spoken=await readFile(join(root,'docs/local-runs/speech.wav'));
assert.equal(spoken.readUInt32LE(24),24000);
const sine=(t,hz)=>Math.sin(2*Math.PI*hz*t);
// Real speech in the middle of the clip plus a quiet calibration bed throughout.
const original=stereoWav(4,(t,c)=>.006*sine(t,300)+(t>=.9&&t<2.6?spoken.readInt16LE(44+2*Math.floor((t-.9)*24000))/32768:0));
const overlay=stereoWav(3.6,(t,c)=>c===1?0:.10*sine(t,t<.3?2800:5200));

await checkBrowser(async({page,width,goto,button,capture,write,mobile})=>{
  const tab=name=>page.getByRole('tab',{name,exact:true});
  const load=async(label,file)=>{
    await button(label).click();
    await page.locator('input[type=file]').last().setInputFiles(file);
    await button('Change '+label).waitFor();
  };
  const run=async name=>{
    await button(name).click();
    await button(name).waitFor({timeout:90000});
    assert.match(await page.locator('small[role=status]').last().innerText(),/Saved to your video library/);
    await page.locator('.made-open').first().click();
    await page.locator('.viewer-media video').waitFor();
    const download=page.waitForEvent('download');
    await page.getByRole('dialog').getByRole('button',{name:'Download'}).click();
    return readFile(await (await download).path());
  };
  await goto('#/mobile/audio');
  await button('Generate').waitFor();
  if(mobile){
    const dock=await page.locator('.mobile-dock').boundingBox();
    const generate=await button('Generate').boundingBox();
    assert.ok(generate.y+generate.height<=dock.y,JSON.stringify({generate,dock}));
  }
  await tab('Translate').click();
  await load('Original clip',join(root,'apps/web/public/reel/after-hours.mp4'));
  await load('New recording',{name:'Spoken guide.wav',mimeType:'audio/wav',buffer:original});
  const base=await run('Replace audio locally');
  await page.keyboard.press('Escape');
  await tab('Sounds').click();
  await tab('Generate a sound').click();
  await page.getByText(/Connect ElevenLabs under/).waitFor();
  await tab('Mix with video').click();
  await load('Original clip',{name:'Spoken guide.mp4',mimeType:'video/mp4',buffer:base});
  await load('New recording',{name:'Calibration.wav',mimeType:'audio/wav',buffer:overlay});
  const number=label=>page.getByRole('spinbutton',{name:label});
  const slider=label=>page.getByRole('slider',{name:label});
  await number('Start at (s)').fill('6');
  await button('Mix audio locally').click();
  const status=page.locator('small[role=status]').last();
  await status.filter({hasText:/before the video ends/}).waitFor();
  await number('Start at (s)').fill('.4');
  await number('Skip (s)').fill('4');
  await button('Mix audio locally').click();
  await status.filter({hasText:/Skip fewer seconds/}).waitFor();
  await number('Skip (s)').fill('.3');
  await number('Fade (s)').fill('.12');
  await slider('New audio volume').press('PageDown');
  await slider('Reduce by').press('PageUp');
  assert.equal(await slider('New audio volume').inputValue(),'50');
  assert.equal(await slider('Reduce by').inputValue(),'80');
  await page.getByLabel('Automatically lower').selectOption('none');
  assert.equal(await slider('Reduce by').count(),0);
  await page.getByLabel('Automatically lower').selectOption('overlay');
  await button('Mix audio locally').scrollIntoViewIfNeeded();
  if(mobile){
    const dock=await page.locator('.mobile-dock').boundingBox();
    const mix=await button('Mix audio locally').boundingBox();
    assert.ok(mix.y+mix.height<=dock.y,JSON.stringify({mix,dock}));
  }
  await capture('mix-controls');
  const bytes=await run('Mix audio locally');
  const mp4=createFile(false);
  mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(Uint8Array.from(bytes).buffer,0),true);
  mp4.flush();
  const info=mp4.getInfo();
  const videoTrack=info.videoTracks[0];
  assert.equal(videoTrack.nb_samples,96);
  assert.equal(videoTrack.duration/videoTrack.timescale,4);
  assert.equal(info.audioTracks.length,1);
  const metrics=await page.locator('.viewer-media video').evaluate(async(video,original)=>{
    await video.play();video.pause();
    const context=new OfflineAudioContext(2,1,48000);
    const audio=await context.decodeAudioData(await (await fetch(video.src)).arrayBuffer());
    const before=await context.decodeAudioData(Uint8Array.from(atob(original),c=>c.charCodeAt(0)).buffer);
    const rate=audio.sampleRate;
    const level=(from,to,hz,channel=0)=>{
      const data=audio.getChannelData(channel);
      let real=0,imag=0;
      for(let i=Math.round(from*rate);i<Math.round(to*rate);i++){
        real+=data[i]*Math.cos(i/rate*2*Math.PI*hz);
        imag+=data[i]*Math.sin(i/rate*2*Math.PI*hz);
      }
      return 2*Math.hypot(real,imag)/(rate*(to-from));
    };
    const a=audio.getChannelData(1),b=before.getChannelData(1);
    let product=0,aa=0,bb=0;
    for(let i=rate;i<rate*2.5;i++){product+=a[i]*b[i];aa+=a[i]**2;bb+=b[i]**2}
    return {duration:video.duration,audioDuration:audio.duration,width:video.videoWidth,height:video.videoHeight,
      voiceCorrelation:product/Math.sqrt(aa*bb),voiceGain:Math.sqrt(aa/bb),bed:level(.1,.3,300),
      early:level(.1,.3,5200),fadeIn:level(.43,.47,5200),full:level(.6,.8,5200),
      skipped:level(.6,.8,2800),duringSpeech:level(1.1,2.4,5200),afterSpeech:level(3.33,3.52,5200),
      fadeOut:level(3.63,3.67,5200),late:level(3.8,3.95,5200)};
  },original.toString('base64'));
  console.log(width,metrics);
  assert.equal(metrics.width,640);assert.equal(metrics.height,360);
  assert.ok(Math.abs(metrics.duration-4)<.05&&Math.abs(metrics.audioDuration-4)<.05);
  assert.ok(metrics.voiceCorrelation>.96&&Math.abs(metrics.voiceGain-1)<.08);
  assert.ok(Math.abs(metrics.bed-.006)<.0015);
  assert.ok(metrics.early<.001&&metrics.late<.001&&metrics.skipped<.001);
  assert.ok(metrics.fadeIn>.01&&metrics.fadeIn<.03&&metrics.fadeOut>.01&&metrics.fadeOut<.03);
  assert.ok(Math.abs(metrics.full-.05)<.006&&metrics.duringSpeech<metrics.full*.5&&metrics.afterSpeech>metrics.full*.9);
  await capture('mix-result');
  await goto('#/assets');
  await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.library-item').length===2);
  await write('mix',{...metrics,frames:videoTrack.nb_samples,trackDuration:videoTrack.duration/videoTrack.timescale,saved:2,sha256:createHash('sha256').update(bytes).digest('hex')});
});
