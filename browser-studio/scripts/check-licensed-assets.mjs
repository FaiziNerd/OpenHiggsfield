// Check the deployed files, including lazy chunks, against the declared sources.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MODELS, RUNTIME } from '../packages/on-device/src/vendor/massless/image-models.js';

const root = fileURLToPath(new URL('..',import.meta.url));
const built = join(root,'apps/web/dist');
const files = await readdir(built,{recursive:true});
const banned = /@ffmpeg|ffmpeg-core|migan_pipeline|andraniksargsyan\/migan|phonemizer\.js|espeak-ng|\bA?GPL-3\.0\b/i;
for (const filename of files.filter(f => /\.(?:js|mjs|html|txt)$/i.test(f))) {
  assert.doesNotMatch(await readFile(join(built,filename),'utf8'), banned, filename);
}
const credits = await readFile(join(built,'third-party-notices.txt'),'utf8');
assert.equal(credits,await readFile(join(root,'apps/web/public/third-party-notices.txt'),'utf8'));
for(const term of ['oflow ', 'mp4-muxer ', 'mp4box ', 'Copyright (c) Microsoft Corporation', 'CMUdict', 'Kokoro-82M', 'mini-pixel-art', 'massless'])
  assert.ok(credits.includes(term),term);
const wasm = files.filter(f=>f.endsWith('.wasm'));
assert.equal(wasm.length,1);
assert.deepEqual(await readFile(join(built,wasm[0])),await readFile(join(root,'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm')));
const manifest = JSON.parse(await readFile(join(root,'docs/preview-media.json'),'utf8'));
assert.deepEqual(files.filter(f=>/\.(?:mp4|webm|avif|gif|webp|png|jpe?g|wav|mp3|flac|ogg|onnx|bin)$/i.test(f)).sort(),
  manifest.map(x=>x.path).sort());
assert.deepEqual(Object.keys(MODELS).sort(),['birefnet','depth','esrgan','modnet']);
for (const item of [...Object.values(MODELS),RUNTIME]) {
  assert.match(item.license,/^(?:MIT|Apache-2\.0|BSD-3-Clause)$/);
  for (const file of item.files ? Object.values(item.files) : [item.lib,item.wasm]) {
    assert.ok(file.size > 0);
    assert.match(file.sha256,/^[a-f0-9]{64}$/);
    assert.match(file.url,/^(?:https:\/\/huggingface\.co\/.+\/resolve\/[a-f0-9]{40}\/|https:\/\/cdn\.jsdelivr\.net\/(?:gh\/.+@[a-f0-9]{40}\/|npm\/onnxruntime-web@1\.30\.0\/))/);
  }
}
// Exercise the actual shipped worker. Both precision settings must fill a
// high-contrast hole, keep every outside pixel intact and issue no fetches.
const workerFile = files.find(f=>f.includes('/image-ai-worker-')&&f.endsWith('.js'));
assert.ok(workerFile);
globalThis.self = {};
let network = 0;
globalThis.fetch = async () => { network++; throw Error('Unexpected transfer'); };
await import(pathToFileURL(join(built,workerFile)));
for (const method of ['texture','detail']) {
  const w=64,h=64, hole=new Uint8Array(w*h), rgba=new Uint8ClampedArray(w*h*4);
  for (let i=0;i<hole.length;i++) {
    const x=i%w,y=Math.floor(i/w);
    hole[i]=Number(x>24&&x<40&&y>24&&y<40);
    rgba.set(hole[i]?[255,0,0,255]:[20+x,130+y,170,255],i*4);
  }
  const source = rgba.slice();
  const done=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Repair worker timed out.')),5000);
    self.postMessage=message=>{
      if(message.type==='progress') return;
      clearTimeout(timer);
      resolve(message);
    };
    self.onmessage({data:{id:1,type:'erase',payload:{method,rgba,hole,w,h}}});
  });
  assert.equal(done.type,'done',done.message);
  assert.equal(done.result.backend,'cpu');
  const result=done.result.data;
  for(let i=0;i<hole.length;i++) {
    if(hole[i]) assert.ok(result[i*4+2]>120);
    else assert.deepEqual(result.subarray(i*4,i*4+4),source.subarray(i*4,i*4+4));
  }
  assert.equal(network,0);
}
console.log('Verified preview inventory, packaged credits, exact runtime, permitted image models and two offline repair modes.');
