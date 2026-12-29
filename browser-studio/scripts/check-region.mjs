// A deterministic runner fixture returning a flat blue image. This tests mask
// geometry and source-pixel protection. It never queues a generation.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { checkBrowser,root } from './check-browser.mjs';

await checkBrowser(async ({page,base,width,button,link,goto,capture,write})=>{
  const origin = 'http://127.0.0.1:47883';
  const token = 'local-simulated-runner';
  const requests = [];
  let mock;
  await page.addInitScript(({origin,token})=>{
    window.__OPEN_STUDIO__={origin,token,comfy:location.origin+'/__comfy'};
  },{origin,token});
  await page.route(origin+'/**',async route=>{
    const request=route.request();
    const path=new URL(request.url()).pathname;
    assert.equal(request.headers().authorization,'Bearer '+token);
    const reply=json=>route.fulfill({json,headers:{'Access-Control-Allow-Origin':new URL(base).origin}});
    if(path==='/status' && request.method()==='GET')return reply({
      comfy:true,installing:false,progress:100,models:['Z-Image Turbo'],
      recommendation:{id:'z-image',name:'Z-Image Turbo',license:'Apache-2.0',installed:true,gb:12.2}
    });
    if(path==='/generate' && request.method()==='POST') {
      requests.push(request.postDataJSON());
      return reply({image:requests.length===1?'missing':mock});
    }
    return route.abort();
  });
  await goto('#/image-editing');
  await button('Edit it now').click();
  await page.locator('input[type=file]').last().setInputFiles(join(root,'apps/web/public/reel/after-hours.avif'));
  await button('Box').click();
  const canvas=page.locator('canvas.paint-surface');
  await canvas.scrollIntoViewIfNeeded();
  const box=await canvas.boundingBox();
  const point=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
  await page.mouse.move(...point(.2,.2));
  await page.mouse.down();
  await page.mouse.move(...point(.8,.8),{steps:8});
  await page.mouse.up();
  const preview=button('Preview edit');
  await button('Undo selection').click();
  assert.ok(await preview.isDisabled());
  await button('Redo selection').click();
  assert.ok(await preview.isEnabled());
  await button('Subtract').click();
  await page.mouse.click(...point(.5,.5));
  await page.getByRole('tab',{name:'AI edit'}).click();
  const strength=page.getByLabel('Edit strength');
  await strength.press('ArrowRight');
  assert.equal(await strength.inputValue(),'76');
  const text='A polished blue scooter reflects the evening sun.';
  await page.getByLabel('Edit instruction').fill(text);
  await capture('selection');
  mock=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#2068f0';
    ctx.fillRect(0,0,512,512);
    return canvas.toDataURL();
  });
  assert.equal(requests.length,0);
  await preview.click();
  await page.getByRole('alert').filter({hasText:'No edited picture'}).waitFor();
  assert.equal(await page.getByLabel('Edit instruction').inputValue(),text);
  await preview.click();
  await button('Save revision to Library').waitFor();
  assert.equal(requests.length,2);
  assert.deepEqual(requests[0],requests[1]);
  const {image,mask,...settings}=requests[1];
  assert.deepEqual(settings,{provider:'comfyui',model:'Z-Image Turbo',width:512,height:512,prompt:text,strength:.76});
  const result=await page.evaluate(async ({image,mask})=>{
    async function read(src){
      // Decode both inputs exactly as the editor does. Chromium can use a
      // different JPEG chroma upsampler for an HTML image drawn on a GPU canvas.
      const pic=await createImageBitmap(await (await fetch(src)).blob());
      const {width,height}=pic;
      const ctx=new OffscreenCanvas(width,height).getContext('2d');
      ctx.drawImage(pic,0,0);
      pic.close();
      return {width,height,pixels:ctx.getImageData(0,0,width,height).data};
    }
    const before=await read(document.querySelector('[alt=Original]').src);
    const after=await read(document.querySelector('[alt="Edited preview"]').src);
    const input=await read(image), guide=await read(mask);
    const {width,height}=before;
    let outside=0,changes=0,altered=0,center=0,wrongMask=0;
    for(let i=0;i<width*height;i++){
      const x=i%width/width, y=Math.floor(i/width)/height, p=i*4;
      const changed=[0,1,2,3].some(j=>before.pixels[p+j]!==after.pixels[p+j]);
      if(x<.185||x>.815||y<.185||y>.815) {
        outside++;
        if(changed) changes++;
      }
      if(x>.485&&x<.515&&y>.485&&y<.515&&changed) center++;
      if(changed) altered++;
    }
    for(let i=0;i<512*512;i++){
      const x=i%512, y=Math.floor(i/512),p=i*4;
      const [r,g,b,a]=guide.pixels.subarray(p,p+4);
      if(r!==g||r!==b||a!==255)wrongMask++;
      if((x<94||x>418||y<164||y>348||x===256&&y===256)&&r!==0)wrongMask++;
      if(x>140&&x<170&&y>186&&y<299&&r!==255)wrongMask++;
    }
    return {width,height,output:[after.width,after.height],model:[input.width,input.height],
      mask:[guide.width,guide.height],outside,changes,altered,center,wrongMask};
  },{image,mask});
  assert.deepEqual(result.output,[1120,630]);
  assert.deepEqual(result.model,[512,512]);
  assert.deepEqual(result.mask,[512,512]);
  assert.ok(result.outside>400000 && result.altered>220000,JSON.stringify(result));
  assert.equal(result.changes+result.wrongMask+result.center,0,JSON.stringify(result));
  await page.getByLabel('Compare before and after').press('ArrowLeft');
  await button('Save revision to Library').click();
  await link('Turn into video').waitFor();
  await capture('saved-revision');
  await link('Turn into video').click();
  await page.locator('.slot-media img').first().waitFor();
  assert.match(page.url(),/ai\/video\?start=/);
  assert.equal(await page.locator('.slot-media img').first().evaluate(async img=>{await img.decode();return img.naturalWidth}),1120);
  await capture('start-frame');
  await write('simulated-mask',{fixture:'512 pixel solid blue substitute',settings,result});
  console.log(width,result);
});
