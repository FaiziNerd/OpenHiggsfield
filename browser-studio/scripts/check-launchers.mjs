import assert from 'node:assert/strict';
import {join} from 'node:path';
import {checkBrowser, root} from './check-browser.mjs';

await checkBrowser(async ({page,width,mobile,route,goto,capture,write,button})=>{
  const rect=locator=>locator.evaluate(e=>{
    const r=e.getBoundingClientRect();
    return [r.x,r.y,r.width,r.height].map(Math.round);
  });
  const prompt=page.getByRole('textbox',{name:'Prompt',exact:true});
  const model=page.locator('main button[aria-label^="Model:"]');
  const upload=async()=>page.locator('input[type=file]').setInputFiles(join(root,'apps/web/public/reel/studio-arc.avif'));
  for(const kind of ['image','video']) {
    const video=kind==='video';
    const load=async path=>{
      // The aliases share one editor instance. Exercise each as a direct visit.
      await page.goto('about:blank');
      await goto('#/'+path);
      await page.locator('.create-launch').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForFunction(()=>document.querySelector('.create-launch video').readyState>=2);
    };
    await load('ai-'+kind);
    const values={};
    const box=async (selector,expected)=>{
      const actual=await rect(page.locator(selector).first());
      assert.deepEqual(actual,expected,kind+' '+selector);
      values[selector]=actual;
    };
    await box('.create-launch',[0,52,width,mobile?532:788]);
    await box('.create-launch h1',mobile?[24,video?188:136,342,108]:video?[321,310,799,144]:[272,270,896,216]);
    const guide=await rect(page.locator('.guide-start'));
    assert.deepEqual(guide.slice(0,3),[0,mobile?584:840,width]);
    assert.ok(Math.abs(guide[3]-(mobile?(video?1876:1970):(video?1022:966)))<=4,'Three-step height '+guide[3]);
    values.guide=guide;
    if(mobile&&video) {
      await box('.phone-video',[110,400,170,48]);
      assert.equal(await page.locator('.create-bar').isVisible(),false);
    }else{
      await box('.launch-input .chip',mobile?[36,344,32,32]:[397,648,32,32]);
      await box('.create-bar textarea',mobile?[80,344,274,48]:[441,648,474,48]);
      await box('.create-bar .generate',mobile?[36,448,318,40]:[923,652,120,80]);
      assert.equal((await rect(model))[1],mobile?404:700);
      assert.equal(await page.locator('[aria-label^="Shape:"]').count(),1);
      assert.equal(await page.locator('[aria-label^="Length:"]').count(),+video);
    }
    await capture(kind);
    values.sections=await page.locator('.creation-guide>section').evaluateAll(ss=>ss.map(s=>({
      section:s.className, height:Math.round(s.getBoundingClientRect().height), links:s.querySelectorAll('a').length,
      buttons:s.querySelectorAll('button').length
    })));
    // The subscription area is replaced by our own local/browser/provider comparison.
    const baseline=video
      ? mobile?[1876,1758,632,532,547,552,704,null,774,1124,1656]:[1022,2219,720,936,817,980,854,null,626,900,520]
      : mobile?[1970,2746,1183,812,490,null,774,988,1576]:[966,1873,998,1054,510,null,626,836,520];
    assert.equal(values.sections.length,baseline.length);
    for(const [i,{section,height}] of values.sections.entries()) {
      if(baseline[i])assert.ok(Math.abs(height-baseline[i])<=32,section+' measured '+height+' vs '+baseline[i]);
      if(process.env.STUDIO_SCREEN_DIR&&i!==0){
        const pane=page.locator('.'+section);
        await pane.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-52));
        await pane.locator('img').evaluateAll(items=>Promise.all(items.map(i=>{i.loading='eager';return i.decode()})));
        await capture(kind+'-'+section.slice(6));
      }
    }
    values.footer=await page.locator('footer section').evaluateAll(ss=>ss.map(s=>s.querySelectorAll('a').length));
    assert.deepEqual(values.footer,[16,12,8,18,3,7,4,8,3]);
    await page.locator('footer').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-52));
    await capture(kind+'-footer');
    assert.equal(await page.locator('.guide-more a').count(),video?58:54);
    if(video)assert.equal(await page.locator('.guide-badges a').count(),14);
    else assert.equal(await page.locator('.guide-variations button').count(),30);
    assert.equal(await page.locator('.guide-lessons a').count(),12);
    assert.equal(await page.locator('.guide-faq details').count(),10);
    assert.equal(await page.locator('.guide-faq details[open]').count(),1);
    await page.locator('.guide-faq summary').nth(3).click();
    assert.equal(await page.locator('.guide-faq details[open]').count(),1);
    assert.match(await page.locator('.guide-faq details[open]').innerText(),/Camera Moves/);
    await page.locator('.guide-start').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-52));
    await page.locator('.guide-start img').evaluateAll(items=>Promise.all(items.map(i=>i.decode())));
    await capture(kind+'-guide');
    for(const item of video?['examples','shots','lessons']:['examples','lessons']){
      const slides=page.getByRole('region',{name:item,exact:true});
      const track=slides.locator('.guide-track');
      const x=(await rect(track))[0];
      assert.equal(await button('Previous '+item).isEnabled(),false);
      await button('Next '+item).click();
      await page.waitForFunction(([name,x])=>document.querySelector('[aria-label="'+name+'"] .guide-track').getBoundingClientRect().x<x-30,[item,x]);
      await button('Previous '+item).click();
      await page.waitForFunction(([name,x])=>Math.round(document.querySelector('[aria-label="'+name+'"] .guide-track').getBoundingClientRect().x)===x,[item,x]);
      assert.equal((await rect(track))[0],x);
    }
    if(!video) {
      const choice=button('Hand holding a glass perfume bottle against the low sun');
      await choice.click();
      assert.equal(await choice.getAttribute('aria-pressed'),'true');
    }
    await page.locator('.guide-cases .guide-idea').first().click();
    assert.match(await prompt.inputValue(),video?/cyclist/:/gold watch/);
    assert.equal(await page.evaluate(()=>scrollY),0);
    await load(kind);
    if(video)await button('Explore all models').click();
    const filter=page.getByRole('searchbox',{name:'Search by model or provider'});
    await filter.fill('no model by this name');
    assert.equal(await page.locator('.guide-models').innerText(),'No matching models');
    await filter.fill(video?'Happy Wan':'Mini Pixel Art');
    await button('Use this model').click();
    assert.match(await model.getAttribute('aria-label'),video?/Wan/:/Mini Pixel Art/);
    await load(kind);
    const phrase=video?'The camera pushes toward the silver arch':'Silver arch under a midnight sky';
    if(mobile&&video)await button('Open video editor').click();
    await prompt.fill(phrase);
    if(video){
      const length=page.locator('main [aria-label^="Length:"]').first();
      await length.click();
      const other=page.locator('[role="menuitemradio"][aria-checked=false]').first();
      const choice=await other.innerText();
      await other.click();
      assert.ok((await length.innerText()).includes(choice));
      values.length=choice;
      if(mobile)await page.locator('main .slot button').first().click();
      else await button('Add start frame').click();
      await upload();
    }else{
      await button('Add reference pictures').click();
      await upload();
      await page.locator('.create-bar .input-status').waitFor();
      assert.ok(await button('Generate').isDisabled());
      await page.locator('.input-status button').click();
      assert.ok(await button('Generate').isEnabled());
    }
    if(!(mobile&&video))await page.locator('.create-bar button[aria-label="Open full editor"]').click();
    await page.locator(video?'.video-studio':'.image-page').waitFor();
    assert.equal(await prompt.inputValue(),phrase);
    const picture=page.locator('main img[alt="studio-arc.jpg"]').first();
    await picture.waitFor();
    await picture.evaluate(i=>i.decode());
    values.reference=await picture.evaluate(i=>[i.naturalWidth,i.naturalHeight]);
    assert.deepEqual(values.reference,[1120,630]);
    if(video){
      assert.ok((await page.locator('main [aria-label^="Length:"]').innerText()).includes(values.length));
      assert.equal(await button('Generate').isDisabled(),true);
      await capture(kind+'-conflict');
      await page.locator('main .input-status button').click();
      assert.equal(await button('Generate').isEnabled(),true);
      await picture.waitFor();
      assert.equal(await prompt.inputValue(),phrase);
    }
    values.compatibleModel=await model.getAttribute('aria-label');
    assert.equal(await page.locator('.foot').isVisible(),false);
    await capture(kind+'-handoff');
    await load('ai-'+kind);
    await page.locator('.guide-lessons [href="#/learn?lesson=prompt"]').click();
    await route('#/learn?lesson=prompt');
    await page.locator('main .lesson').waitFor();
    assert.match(await page.locator('main .lesson h2').innerText(),/prompts that work/i);
    await write(kind,values);
    console.log(kind,width,guide,'shape, controls, prompt, reference, editor and lesson passed');
  }
});
