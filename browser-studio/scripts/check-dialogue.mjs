// Offline worker test by default. Real inference requires --record and an already
// installed set of model files in the paired launcher. Remote requests are blocked.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {checkBrowser,root} from './check-browser.mjs';
import {checkRecording,hash} from './check-dialogue-output.mjs';

const record=process.argv.includes('--record');
const input='Host: Are the gates still open?\nGuest: Yes. The garden closes at six.\nHost: Good, we have time for a walk.';
const files=['cmudict.dict','onnx/model_quantized.onnx','voices/af_heart.bin','voices/am_michael.bin'];
const output=join(root,'docs/local-runs');

async function exercise(page,base,width,capture){
  const button=name=>page.getByRole('button',{name,exact:true});
  const field=page.getByLabel('Conversation',{exact:true});
  const download=async name=>{
    const pending=page.waitForEvent('download');
    await page.getByRole(name==='Download WAV'?'link':'button',{name,exact:true}).click();
    return readFile(await (await pending).path());
  };
  const ready=page.getByRole('link',{name:'Download WAV'});
  const wait=async()=>{
    await ready.or(page.getByRole('alert')).first().waitFor({timeout:record?180000:9000});
    if(!await ready.isVisible())throw Error(await page.getByRole('alert').first().innerText());
  };
  await page.goto(base+'#/audio');
  if(record){
    const available=await page.evaluate(files=>Promise.all(files.map(async file=>(await fetch('/__models/kokoro/'+file,{method:'HEAD',redirect:'error'})).status)),files);
    assert.deepEqual(available,files.map(()=>200),'The four local files must be installed first.');
  }
  await page.getByRole('link',{name:'Two speakers'}).click();
  await field.fill('Host: One line');
  assert.equal(await button('Make conversation').isDisabled(),true);
  await field.fill(input);
  const guest=page.getByLabel('Guest voice');
  await guest.selectOption('af_heart');
  assert.equal(await button('Make conversation').isDisabled(),true);
  await guest.selectOption('am_michael');
  assert.equal(await page.getByLabel('Host voice').inputValue(),'af_heart');
  await capture('dialogue-draft');
  if(!record){
    await button('Make conversation').click();
    await page.getByText(/Waiting in test/).waitFor();
    await button('Stop').click();
    await page.getByText(/Stopped/).waitFor();
    await button('Make conversation').click();
    await button('Retry').waitFor();
    assert.equal(await ready.count(),0);
  }
  const started=Date.now();
  await button(record?'Make conversation':'Retry').click();
  await wait();
  const seconds=(Date.now()-started)/1000;
  const before=await download('Download WAV');
  await page.getByLabel('Pause after line 1').fill('850');
  assert.equal(await ready.count(),0);
  await button('Update conversation').click();
  await wait();
  await page.getByText(/Reused 3 of 3 lines/).waitFor();
  const after=await download('Download WAV');
  const srt=await download('Download captions');
  const edited=checkRecording(before,after,String(srt));
  const player=page.locator('main audio');
  await player.evaluate(audio=>new Promise(resolve=>{if(audio.readyState>=1)resolve();else audio.onloadedmetadata=resolve}));
  await button('Play from line 2').click();
  await page.waitForFunction(at=>{
    const el=document.querySelector('main audio');
    return !el.paused&&el.readyState>=2&&el.currentTime>at+.02;
  },edited.cues[1].start/1000);
  const position=await player.evaluate(a=>{a.pause();return a.currentTime});
  assert.ok(Math.abs(position-edited.cues[1].start/1000)<0.35);
  await capture('dialogue');
  if(!record){
    assert.deepEqual(await page.evaluate(()=>window.speechCalls),['af_heart','af_heart','am_michael','am_michael','af_heart']);
    await page.getByRole('link',{name:'Add to Editing Room'}).click();
    await page.waitForFunction(()=>location.hash.startsWith('#/editor/'));
  }
  await page.goto(base+'#/audio/dialogue');
  await page.reload();
  await field.waitFor();
  assert.equal(await field.inputValue(),input);
  assert.equal(await page.getByLabel('Pause after line 1').inputValue(),'850');
  await page.locator('main a[href="#/assets"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('.library-item').length===2);
  const saved=await page.locator('.library-item').count();
  assert.equal(saved,2);
  if(record){
    const sha256={};
    for(const [file,bytes] of Object.entries({'dialogue-first.wav':before,'dialogue.wav':after,'dialogue.srt':srt})){
      await writeFile(join(output,file),bytes);sha256[file]=hash(bytes);
    }
    const report={model:'Kokoro-82M v1.0 ONNX Q8',licence:'Apache-2.0',voices:['af_heart','am_michael'],
      seconds,edited,saved,files,sha256,captured:new Date().toISOString()};
    await writeFile(join(output,'dialogue.json'),JSON.stringify(report,null,2)+'\n');
  }
  console.log(width,record?'Kokoro':'fixture',seconds,'s to render',edited);
}
if(record){
  if(!process.env.COMFYUI_DIR)throw Error('Point COMFYUI_DIR at the shared installation.');
  process.env.STUDIO_NO_OPEN='1';
  const {launch}=await import('../../runtime/launch.mjs');
  const {url,stop}=await launch({localPort:0});
  let browser;
  try{
    await mkdir(output,{recursive:true});
    const errors=[],seen=new Set();
    browser=await chromium.launch({channel:process.env.SCREEN_BROWSER||'chrome',headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.context().on('response',response=>{
      const {pathname}=new URL(response.url());
      if(pathname.startsWith('/__models/kokoro/')&&response.ok()&&response.request().method()==='GET')seen.add(pathname.slice('/__models/kokoro/'.length));
    });
    await page.context().route('**/*',route=>{
      const req=route.request(),target=new URL(req.url());
      if(target.hostname==='127.0.0.1'&&['GET','HEAD','OPTIONS'].includes(req.method()))return route.continue();
      errors.push('Unexpected request '+target.pathname);
      return route.abort();
    });
    await exercise(page,url,1440,name=>page.screenshot({path:join(output,name+'.jpg'),quality:87,animations:'disabled'}));
    assert.deepEqual([...seen].sort(),files);
    assert.deepEqual(errors,[]);
  }finally{
    await browser?.close();await stop();
  }
}else{
  await checkBrowser(async({page,base,width,capture})=>{
    await page.addInitScript(()=>{
      const Native=window.Worker;
      window.speechCalls=[];
      window.Worker=class{
        constructor(url,opts){if(!new URL(url).pathname.includes('/assets/worker-'))return new Native(url,opts)}
        terminate(){}
        postMessage({voice}){
          const call=window.speechCalls.push(voice);
          if(call===1)return this.onmessage({data:{status:'Waiting in test'}});
          if(call===3)return this.onmessage({data:{error:'Retry the guest line.'}});
          const data=new ArrayBuffer(48044),v=new DataView(data);
          const label=(at,s)=>new Uint8Array(data,at,s.length).set(new TextEncoder().encode(s));
          label(0,'RIFF');label(8,'WAVEfmt ');label(36,'data');
          v.setUint32(4,48036,true);v.setUint32(16,16,true);
          v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);
          v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
          v.setUint32(40,48000,true);
          new Int16Array(data,44).fill(voice==='af_heart'?1000:-1200);
          this.onmessage({data:{blob:new Blob([data],{type:'audio/wav'})}});
        }
      };
    });
    await exercise(page,base,width,capture);
  });
}
