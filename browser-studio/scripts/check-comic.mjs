import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { strFromU8,unzipSync,unzlibSync } from 'fflate';
import { PDFDocument, PDFName } from 'pdf-lib';
import { checkBrowser,root } from './check-browser.mjs';
import { downloadButton } from './editor-output.mjs';

const digest=data=>createHash('sha256').update(data).digest('hex');
async function pixels(page,bytes) {
  return page.evaluate(async text=>{
    const raw=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
    const image=await createImageBitmap(new Blob([raw],{type:'image/png'}));
    const {width,height}=image;
    const g=new OffscreenCanvas(width,height).getContext('2d');
    g.drawImage(image,0,0);
    const rgba=g.getImageData(0,0,width,height).data;
    const rgb=new Uint8Array(width*height*3);
    for(let i=0,k=0; i<rgba.length; i+=4) {
      rgb[k++]=rgba[i];rgb[k++]=rgba[i+1];rgb[k++]=rgba[i+2];
    }
    const sha=await crypto.subtle.digest('SHA-256',rgb);
    const hash=Array.from(new Uint8Array(sha),n=>n.toString(16).padStart(2,'0')).join('');
    image.close();
    return {width,height,hash};
  },Buffer.from(bytes).toString('base64'));
}

await checkBrowser(async ({page,goto,write,width,button,capture,mobile})=>{
  const tab=name=>page.getByRole('tab',{name,exact:true});
  const box=name=>page.getByRole('textbox',{name,exact:true});
  const range=name=>page.getByRole('slider',{name,exact:true});
  const select=name=>page.getByRole('combobox',{name,exact:true});
  const preview=page.getByLabel('Page preview');
  const ready=async()=>{
    await page.locator('.comic-preview[aria-busy=false]').waitFor({timeout:30000});
    const errors=await page.getByRole('alert').allInnerTexts();
    assert.deepEqual(errors,[]);
    assert(await button('Page PNG').isEnabled());
  };
  const upload=async name=>{
    await tab('Picture').click();
    await button('Choose panel picture').click();
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles(join(root,'apps/web/public/reel/'+name+'.avif'));
    await page.getByText(name+'.jpg',{exact:true}).waitFor();
    await ready();
  };
  const position=async n=>Math.round((await button('Panel '+n).boundingBox()).x);
  const paint=()=>preview.evaluate(el=>el.toDataURL().split(',')[1]);
  const download=async name=>{await ready();return downloadButton(page,button(name),90000)};
  await goto('#/mangaka-intro');
  await ready();
  await box('Book title').fill('Light & shadow');
  await box('Chapter title').fill('An evening errand');
  await box('Chapter plan').fill('A messenger takes the last car home.');
  await upload('after-hours');
  await button('Panel 2').click();
  await upload('amber-dunes');
  await range('Zoom').fill('140');
  await range('Pan').fill('85');
  await tab('Dialogue').click();
  await box('Speaker').fill('Nell');
  await box('Dialogue').fill('The light is on. '.repeat(70));
  await page.getByRole('alert').filter({hasText:/Panel 2/}).waitFor();
  assert(await button('Page PNG').isDisabled());
  await box('Dialogue').fill('You waited for me?');
  await range('Balloon X').fill('75');
  await range('Balloon Y').fill('80');
  await ready();
  await capture('lettering');
  await button('Panel 3').click();
  await upload('violet-gate');
  await tab('Dialogue').click();
  await box('Dialogue').fill('Of course.');
  assert((await position(2)) < (await position(3)));
  await tab('Right to left').click();
  await ready();
  assert((await position(2)) > (await position(3)));
  const first = await paint();
  await button('Move earlier').click();
  await ready();
  assert((await paint())!==first);
  await button('Move later').click();
  await ready();
  assert((await paint())===first);
  await button('Add chapter').click();
  await box('Chapter title').fill('One more stop');
  await tab('Picture').click();
  await box('Background cue').fill('Planet in daylight');
  await button('Add panel').click();
  await box('Background cue').fill('An observatory');
  await tab('Page layout').click();
  await select('Panel arrangement').selectOption('grid');
  await button('Add page').click();
  await tab('Picture').click();
  await box('Background cue').fill('Forest');
  await button('Page up').click();
  assert.equal(await button('Page 1').getAttribute('aria-pressed'),'true');
  await button('Page down').click();
  await button('Earlier').click();
  await button('Later').click();
  await select('Chapter').selectOption('0');
  await ready();
  await page.reload();
  await ready();
  assert.equal(await box('Book title').inputValue(),'Light & shadow');
  assert.equal(await box('Chapter plan').inputValue(),'A messenger takes the last car home.');
  assert((await paint())===first,'Panel pixels changed after reload');
  await button('Panel 2').click();
  assert.equal(await range('Zoom').inputValue(),'140');
  assert.equal(await range('Pan').inputValue(),'85');
  await tab('Dialogue').click();
  assert.equal(await box('Dialogue').inputValue(),'You waited for me?');
  assert.equal(await range('Balloon X').inputValue(),'75');
  if (mobile) await preview.evaluate(el=>el.scrollIntoView({block:'center'}));
  await capture('chapter');
  const png=await download('Page PNG');
  const expected=await pixels(page,Buffer.from(first,'base64'));
  assert.deepEqual(await pixels(page,png),expected);
  await button('PDF').click();
  await button('Stop export').click();
  await button('Stop export').waitFor({state:'hidden'});
  const pdf=await download('PDF');
  const cbz=await download('CBZ');
  const webtoon=await download('Webtoon');
  const files=unzipSync(cbz);
  const paths=Object.keys(files).filter(k=>k.endsWith('.png'));
  assert.deepEqual(paths,['ch001-p001.png','ch002-p001.png','ch002-p002.png']);
  assert.match(strFromU8(files['ComicInfo.xml']),/Light &amp; shadow/);
  assert.match(strFromU8(files['ComicInfo.xml']),/YesAndRightToLeft/);
  assert(png.equals(Buffer.from(files[paths[0]])));
  const book=await PDFDocument.load(pdf);
  assert.equal(book.getTitle(),'Light & shadow');
  assert.equal(book.getPageCount(),3);
  const signatures=[];
  for (const [i,entry] of book.getPages().entries()) {
    assert.deepEqual(entry.getSize(),{width:600,height:840});
    const images=entry.node.Resources().lookup(PDFName.of('XObject'));
    const stream=images.lookup(images.keys()[0]);
    const rgb=unzlibSync(stream.getContents());
    assert.equal(rgb.length,1200*1680*3);
    const pagePixels=await pixels(page,files[paths[i]]);
    assert.equal(digest(rgb),pagePixels.hash);
    signatures.push(pagePixels.hash);
  }
  assert.equal(new Set(signatures).size,3);
  const strip=await pixels(page,webtoon);
  assert.equal(strip.width,800);
  // Comparing the first three panel centers with the corresponding page pixels
  // detects left-to-right cropping of a right-to-left spread.
  const reading=await page.evaluate(async b64=>{
    const img=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]));
    const g=new OffscreenCanvas(img.width,img.height).getContext('2d');
    g.drawImage(img,0,0);
    const ref=document.querySelector('.comic-preview canvas').getContext('2d');
    const line = (ctx,x,y)=>ctx.getImageData(x-3,y-3,6,6).data.reduce((a,b,i)=>{if(i%4<3)a[i%4]+=b/36;return a},[0,0,0]);
    const first=Math.round(786*800/1112),next=Math.round(786*800/546);
    const points=[[600,437,20+first/2],[883,1243,40+first+next/2],[317,1243,60+first+next*1.5]];
    return points.map(([x,y,t])=>{
      const actual=line(g,400,Math.round(t)),expected=line(ref,x,y);
      return Math.max(...actual.map((n,i)=>Math.abs(n-expected[i])));
    });
  },webtoon.toString('base64'));
  assert(reading.every(n=>n<18),JSON.stringify(reading));
  const info={chapters:2,pages:3,reading:'rtl',overflowRecovered:true,cancelled:true,sourcePixelsRestored:true,
    archive:paths,pdfRgbMatchesArchive:signatures,webtoon:strip,centerDelta:reading};
  await write('exports',info);
  if (width===1440&&process.env.STUDIO_SCREEN_DIR) await writeFile(join(process.env.STUDIO_SCREEN_DIR,'page.png'),png);
  console.log(width,info);
});
