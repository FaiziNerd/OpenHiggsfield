// Production browser harness. Build once, then exercise a fresh project subpath
// at both viewport sizes. External providers and weight downloads are blocked.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {preview} from 'vite';

export const root=fileURLToPath(new URL('..',import.meta.url));
const dir=process.env.STUDIO_SCREEN_DIR;
export async function checkBrowser(run,widths=[1440,390]) {
  const prefix='/OpenHiggsfield/';
  const server=await preview({root:join(root,'apps/web'),base:prefix,preview:{host:'127.0.0.1',port:0,open:false}});
  const base='http://127.0.0.1:'+server.httpServer.address().port+prefix;
  let browser;
  try {
    if(dir) await mkdir(dir,{recursive:true});
    browser=await chromium.launch({channel:process.env.SCREEN_BROWSER||'chrome',headless:true});
    for(const width of widths) {
      const mobile=width===390;
      const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
      const errors=[];
      page.setDefaultTimeout(9000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
      await page.route('**/*',route=>{
        if(route.request().url().startsWith(base))return route.continue();
        errors.push('Unexpected request '+route.request().url().slice(0,72));
        return route.abort();
      });
      const route=async hash=>{
        await page.waitForFunction(hash=>location.hash===hash,hash);
        await page.waitForFunction(()=>document.querySelector('main')?.innerText.trim().length>0&&!document.querySelector('main .page-wait'));
        assert.doesNotMatch(await page.locator('main').innerText(),/There is no page here|This page stopped working/);
      };
      const goto=async hash=>{await page.goto(base+hash);await route(hash)};
      const capture=async name=>{
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,name+' overflowed');
        assert.deepEqual(errors,[]);
        if(dir)await page.screenshot({path:join(dir,name+'-'+width+'.jpg'),quality:85,animations:'disabled'});
      };
      const write=async (name,data)=>{if(dir)await writeFile(join(dir,name+'-'+width+'.json'),JSON.stringify(data,null,2)+'\n')};
      const button=name=>page.getByRole('button',{name,exact:true});
      const link=name=>page.getByRole('link',{name,exact:true});
      try {
        await run({page,width,mobile,base,route,goto,capture,write,button,link,browser});
        assert.deepEqual(errors,[]);
      } catch(error){console.error(width,page.url(),errors);throw error}
      finally{await page.close()}
    }
  }finally{await browser?.close();await server.close()}
}
