// Signed-out layout measurements, with original local art and words.
// Use --page=slug to verify one category or omit it for the complete directory.
import assert from 'node:assert/strict';
import {checkBrowser} from './check-browser.mjs';
const groups=['camera-motion','enhance-style','face-identity','video-editing','ads-products','games-characters','extras','trending-templates'];
const sizes=[9,8,6,6,20,10,5,20];
const pageOnly=process.argv.find(a=>a.startsWith('--page='))?.split('=')[1];
if(pageOnly)assert.ok(['apps',...groups].includes(pageOnly));
await checkBrowser(async({page,width,mobile,goto,route,capture,write})=>{
  const reports={};
  const measure=async name=>{
    const report=await page.evaluate(()=>{
      const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)};
      const get=selector=>box(document.querySelector(selector));
      const tools=[...document.querySelectorAll('.tool-card')];
      const title=get('.app-directory h1');
      const search=get('.app-filters input');
      const nav=get('.app-filters nav');
      const heading=get('.tool-group h2');
      const first=box(tools[0]);
      const cards=tools.map(a=>a.hash.split('?')[0]);
      const second=box(tools[1]);
      const columns=tools.filter(t=>box(t)[1]===first[1]).length;
      const category=document.querySelector('.app-filters [aria-pressed=true]').textContent;
      return {title,search,nav,heading,first,second,columns,cards,category,height:document.documentElement.scrollHeight};
    });
    reports[name]=report;
    console.log(width,name,JSON.stringify({...report,cards:report.cards.length}));
    const near=(actual,want,margin)=>want.forEach((x,i)=>assert.ok(Math.abs(actual[i]-x)<=margin,JSON.stringify({actual,want})));
    near(report.title,mobile?[16,76,358,80]:[96,160,1248,48],1);
    near(report.search,mobile?[57,252,304,20]:[137,288,185,20],4);
    near(report.nav,mobile?[16,308,358,44]:[371,276,969,44],4);
    near(report.heading.slice(0,2),mobile?[16,400]:[96,376],1);
    if(name==='apps'){
      near(report.first,mobile?[16,496,248,388]:[96,452,237,401],2);
      near(report.second.slice(0,2),mobile?[280,496]:[349,452],2);
      assert.equal(await page.locator('.tool-group').count(),8);
      assert.equal(await page.locator('.tool-group header a').count(),7);
      assert.equal(report.cards.length,40);
      assert.equal(await page.locator('.tool-card span').count(),5);
      assert.equal(await page.locator('.tool-group[data-category="extras"] .tool-card').count(),5);
    }else{
      near(report.first,mobile?[16,484,167,name==='face-identity'?279:255]:[96,460,230,324],3);
      near(report.second.slice(0,2),mobile?[207,484]:[350,460],2);
      assert.equal(report.columns,mobile?2:5);
      assert.equal(new Set(report.cards).size,sizes[groups.indexOf(name)]);
    }
    assert.equal(await page.locator('.app-filters nav button').count(),9);
    assert.equal(await page.locator('.directory-footer').isVisible(),!mobile);
    if(mobile&&name!=='apps')assert.equal(await page.locator('.mobile-dock a').count(),5);
    await page.locator('.tool-card img').evaluateAll(async images=>{
      for(const img of images)img.loading='eager';
      await Promise.all(images.map(img=>img.decode()));
      if(images.some(img=>!img.naturalWidth||!img.naturalHeight))throw Error('Missing local card image');
    });
    await capture(name);
    await write(name,report);
  };
  await goto('#/apps');
  const nav=page.locator('.app-filters nav button');
  await nav.first().waitFor();
  if(!pageOnly||pageOnly==='apps'){
    await measure('apps');
    const items=page.locator('.tool-group header a');
    assert.deepEqual(await items.evaluateAll(links=>links.map(a=>a.hash)),groups.filter(s=>s!=='extras').map(s=>'#/apps/'+s));
    if(mobile){
      const rail=page.locator('.tool-cards').first();
      await rail.evaluate(r=>r.scrollBy(270,0));
      await page.waitForFunction(()=>document.querySelector('.tool-cards').scrollLeft>180);
      await capture('apps-scrolled');
      await rail.evaluate(r=>r.scrollTo(0,0));
    }
    await items.first().click();
    await route('#/apps/camera-motion');
    await page.goBack();
    await route('#/apps');
    await page.locator('.tool-group.strip').first().waitFor();
  }
  for(const [i,name] of groups.entries()){
    if(pageOnly&&pageOnly!==name)continue;
    await nav.nth(i+1).click();
    const hash='#/apps/'+name;
    await route(hash);
    await page.locator('.app-filters nav button[aria-pressed=true]').nth(0).waitFor();
    await page.waitForFunction(i=>document.querySelectorAll('.app-filters nav button')[i]?.getAttribute('aria-pressed')==='true',i+1);
    await measure(name);
    const first=page.locator('.tool-card').first();
    const href=await first.getAttribute('href');
    await first.click();
    await route(href);
    await page.locator('.app-page .generate').waitFor();
    await page.goBack();
    await route(hash);
    await first.waitFor();
    await page.reload();
    await first.waitFor();
    assert.equal(await first.getAttribute('href'),href);
    assert.equal(await nav.nth(i+1).getAttribute('aria-pressed'),'true');
  }
  if(!pageOnly)assert.equal(new Set(groups.flatMap(name=>reports[name].cards)).size,49);
});
