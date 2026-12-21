'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const {webkit, devices} = require('playwright');
const base = 'https://rambada2422-blip.github.io/bible_onyou/candidate/';
const out = 'webkit-results';

(async () => {
  await fs.mkdir(out,{recursive:true});
  const manifest = await fetch(base+'manifest.json');
  assert.equal(manifest.status,200);
  const digest = createHash('sha256').update(Buffer.from(await manifest.arrayBuffer())).digest('hex');
  assert.equal(digest,'7e697d4051e575cf81c1eb20c05ea11ba6d2b0e05bbf981336d2da63ccdb931c');
  const browser=await webkit.launch();
  const context=await browser.newContext({...devices['iPhone 13'],locale:'ko-KR',reducedMotion:'reduce'});
  const errors=[];
  context.on('weberror', e=>errors.push(e.error().message));
  context.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
  let page=await context.newPage();
  const tap=selector=>page.locator(selector).tap();
  const save=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const outcome={engine:'Playwright macOS WebKit, iPhone 13 viewport and touch emulation',browserVersion:browser.version(),digest};
  try {
    await page.goto(base);
    outcome.userAgent=await page.evaluate(()=>navigator.userAgent);
    await tap('#title-main');
    await page.locator('.tier').first().tap();
    await page.locator('.char').nth(1).tap();
    outcome.screens=[];
    for(const [width,height] of [[390,844],[844,390]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.screenshot({path:out+'/setup-'+width+'x'+height+'.jpg',quality:80});
      outcome.screens.push([width,height]);
    }
    await page.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
    await page.locator('#hub-goshen').waitFor();
    const profile=await save('bo_demo_v1');
    assert.equal(profile.tier,'t1');assert.equal(profile.char,'hyu');
    const road=base+'expedition.html?village=paper#road-goshen';
    await page.goto(road);
    await tap('[data-go=e]');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1'))?.s?.turn===1);
    const cart=(await save('onyou.exodus.road.v1')).s.cart;
    assert.deepEqual(cart,{x:4,y:4});
    await page.close();page=await context.newPage();
    await page.goto(base);
    await page.getByRole('button',{name:'이어서 탐험하기',exact:true}).tap();
    await page.locator('#hub-goshen').waitFor();assert.deepEqual(await save('bo_demo_v1'),profile);
    await page.goto(road);await page.locator('#rd-act').waitFor();assert.deepEqual((await save('onyou.exodus.road.v1')).s.cart,cart);
    await page.goto(base);
    const sound=page.locator('.entry-sound');
    const on=await page.evaluate(()=>OnyouCampaign.sound());await sound.tap();
    assert.equal(await page.evaluate(()=>OnyouCampaign.sound()),!on);
    if(!on)await sound.tap();
    assert.equal(await page.evaluate(()=>OnyouCampaign.sound()),false);
    await page.goto(base+'preview.html#palace');
    await tap('.watch-launch');await tap('.watch-film-control button');
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>.3);
    const video=await page.locator('video').evaluate(v=>({src:v.currentSrc,time:v.currentTime,muted:v.muted,width:v.videoWidth,height:v.videoHeight}));
    assert(video.width>0 && video.height>0 && video.muted && video.src.endsWith('.mp4'));
    await page.screenshot({path:out+'/film.jpg',quality:82});
    await tap('.watch-film-control button');await page.locator('video').waitFor({state:'detached'});
    await tap('.watch-close');await page.locator('.watch-launch').waitFor();
    assert.deepEqual(errors,[]);
    Object.assign(outcome,{profile:'8–10 Hyu',cart,video,errors,passed:true});
    console.log(JSON.stringify(outcome));
  }catch(e){
    outcome.error=e.message;outcome.errors=errors;
    await page.screenshot({path:out+'/stopped.jpg',quality:78}).catch(()=>{});
    throw e;
  }finally{
    await fs.writeFile(out+'/result.json',JSON.stringify(outcome,null,2));await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
