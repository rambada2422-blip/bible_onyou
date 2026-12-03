const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(process.argv[2]);
const {gameOrigin,proxy} = require(path.join(root,'tools/test/game-server.js'));

async function follow(browser,url,route) {
  const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:
    route==='near'?{width:360,height:740}:{width:740,height:360},reducedMotion:route==='near'?'no-preference':'reduce'});
  try {
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const button=name=>page.getByRole('button',{name,exact:true});
    const next=page.locator('.palace-foot .onpaper');
    const option=page.locator('.palace-panel .palace-option');
    const enter=button('세 친구 짐 꾸리기');
    const waitView=view=>page.locator('[data-midnight-view="'+view+'"]').waitFor();
    const locked=async()=>{
      assert.equal(await enter.isVisible(),false);
      assert.equal(await page.locator('[data-pack-start]:visible,[data-pack-tie]:visible').count(),0);
    };
    // Use the existing accessible picture fallback so this integration test also works offline.
    await page.route('**/10.mp4',request=>request.abort());
    await page.goto(url+'#palace-midnight');
    await waitView('door');await locked();
    await next.tap();await option.first().tap();
    await page.locator('.palace-film-play').tap();
    await button('마지막 밤 사진으로 확인하기').tap();
    await waitView('mourn');await locked();
    await button('이스라엘 집으로').tap();await waitView('sheltered');await locked();
    await next.tap();await waitView('command');await locked();
    await next.tap();await option.last().tap();await waitView('compare');await locked();
    await option.first().tap();await waitView('family');
    await enter.tap();await page.locator('[data-pack-start]').tap();
    await page.locator('[data-pack-tie][data-pack-window="'+(route==='near'?'open':'early')+'"]').tap();
    const result=page.locator('[data-pack-route="'+route+'"]');
    await result.waitFor();
    await page.reload();await waitView('family');
    if(!await result.isVisible())await enter.tap();
    await result.waitFor();
    assert.equal(await page.locator('[data-pack-start]:visible').count(),0);
    await button('행렬 관찰로').tap();await waitView('road');
    await button('사람들 곁의 가축').tap();
    assert.equal(await button('사람들 곁의 가축').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[data-pack-tie]:visible').count(),0);
    assert.deepEqual(errors,[]);
    console.log(url.split('/').at(-1),route,'유월절 본편 → 여행자 짐 → 복원 → 행렬 관찰 통과');
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({proxy});
  try {
    const origin=await gameOrigin(browser);
    await follow(browser,origin+'/index.html','near');
    await follow(browser,origin+'/preview.html','long');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
