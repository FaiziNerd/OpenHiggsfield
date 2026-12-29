// Verify the two local WAVs and subtitles without launching or downloading a model.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const ms=stamp=>{
  const [h,m,s,f]=stamp.split(/[:,]/).map(Number);
  return ((h*60+m)*60+s)*1000+f;
};
export function checkRecording(before,after,srt){
  const cues=[...srt.matchAll(/^(\d\d:\d\d:\d\d,\d\d\d) --> (\d\d:\d\d:\d\d,\d\d\d)\r?\n(Host|Guest): (.+)$/gm)].map(([,start,end,speaker,text])=>({start:ms(start),end:ms(end),speaker,text}));
  assert.deepEqual(cues.map(c=>c.speaker),['Host','Guest','Host']);
  const wav=bytes=>{
    assert.equal(bytes.subarray(0,4).toString(),'RIFF');
    assert.equal(bytes.subarray(8,16).toString(),'WAVEfmt ');
    assert.equal(bytes.readUInt32LE(40),bytes.length-44);
    assert.equal(bytes.readUInt16LE(22),1);
    assert.equal(bytes.readUInt16LE(34),16);
    assert.equal(bytes.readUInt32LE(24),24000);
    return bytes.subarray(44);
  };
  const a=wav(before),b=wav(after);
  assert.equal(cues[1].start-cues[0].end,850);
  assert.equal(cues[2].start-cues[1].end,300);
  assert.ok(Math.abs(cues[2].end-b.length/48)<=0.5);
  const insertion=(cues[0].end+30)*48;
  const extra=550*48;
  assert.equal(b.length-a.length,extra);
  assert.ok(a.subarray(0,insertion).equals(b.subarray(0,insertion)));
  assert.ok(a.subarray(insertion).equals(b.subarray(insertion+extra)));
  assert.ok(b.subarray(insertion,insertion+extra).every(n=>!n));
  for(const [i,cue] of cues.entries()){
    const slice=b.subarray(cue.start*48,cue.end*48);
    assert.ok(slice.length>4800);
    let peak=0,total=0;
    for(let pos=0;pos<slice.length;pos+=2){
      const v=slice.readInt16LE(pos)/32767;
      peak=Math.max(peak,Math.abs(v));total+=v*v;
    }
    assert.ok(Math.abs(peak-10**(-3/20))<0.03&&total>1);
    const next=cues[i+1];
    if(next)assert.ok(b.subarray((cue.end+1)*48,(next.start-1)*48).every(v=>!v));
  }
  return {cues,extraSamples:extra/2,seconds:b.length/48000};
}
if(import.meta.main){
  const read=path=>readFile(new URL('../docs/local-runs/'+path,import.meta.url));
  const report=JSON.parse(await read('dialogue.json'));
  assert.equal(report.model,'Kokoro-82M v1.0 ONNX Q8');
  assert.deepEqual(report.voices,['af_heart','am_michael']);
  assert.ok(report.seconds>0);
  assert.equal(report.saved,2);
  assert.deepEqual(report.files,['cmudict.dict','onnx/model_quantized.onnx','voices/af_heart.bin','voices/am_michael.bin']);
  for(const [path,expected] of Object.entries(report.sha256))assert.equal(hash(await read(path)),expected,path);
  const result=checkRecording(await read('dialogue-first.wav'),await read('dialogue.wav'),String(await read('dialogue.srt')));
  assert.deepEqual(result,report.edited);
  console.log('Verified',result.seconds,'s, three labelled lines, two voices and',result.extraSamples,'samples of added silence.');
}
