/* Reproduce the first mandatory field on a WebGL-disabled device from an empty profile. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const origin=process.argv[2] || 'http://127.0.0.1:3722';
const out=path.resolve(process.argv[3] || 'dist/river-fallback');
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({args:['--disable-webgl']});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    const button=name=>p.getByRole('button',{name,exact:true});
    const state=()=>p.evaluate(()=>{const s=OnyouCampaign.status(0);return {stage:s.firstStage,done:s.count};});
    await p.goto(origin+'/');
    await p.locator('#title-main').click();
    await p.locator('.tier').first().click();
    await p.locator('.char').first().click();
    await button('출발 준비 완료').click();
    await p.locator('.hub #campaign-open').click();
    await p.locator('#campaign-continue').click();
    await button('두 장소 사진 보기').waitFor();
    await p.screenshot({path:path.join(out,'first-nogl.jpg'),quality:84});
    await button('두 장소 사진 보기').click();
    await p.waitForURL(/#palace-first$/);
    const palace=await p.locator('body').innerText();
    assert.match(palace,/백성의 부르짖음/);
    assert.deepEqual(await state(),{stage:'riverbank',done:0});
    await p.screenshot({path:path.join(out,'first-nogl-next.jpg'),quality:84});
    // Follow the offered alternative all the way through its first chapter.
    // Leave the 76-second film running at its ordinary speed.
    const forward=()=>p.locator('.palace-foot .onpaper').click();
    await button('벽돌 바구니 살펴보기').click();
    for(let i=0;i<4;i++) await forward();
    await p.locator('.palace-option').first().click();
    await forward();
    await p.locator('[data-first-view="jar"]').waitFor({timeout:120000});
    await button('기울인 물항아리 살펴보기').click();
    await button('물을 찾으러 간 자리 보기').click();
    await button('강가에 쌓인 흙 살펴보기').click();
    await button('닫기').click();
    await button('바로의 반응 확인하기').click();
    await button('왕좌의 금빛 팔걸이 살펴보기').click();
    await button('닫기').click();
    await forward();
    await p.waitForFunction(()=>BO.app2d.state.palace.chapter===1);
    assert.deepEqual(await state(),{stage:'riverbank',done:0});
    const record=await p.evaluate(()=>({palace:BO.app2d.state.palace.chapter,
      places:BO.app2d.state.palace.firstMarks,river:OnyouCampaign.status(0).firstStage,
      completed:OnyouCampaign.status(0).count}));
    console.log('왕궁 첫 장의 두 사진·인장까지 모두 본 후',JSON.stringify(record));
    await p.screenshot({path:path.join(out,'first-nogl-after-chapter.jpg'),quality:84});
    await p.goto(origin+'/');
    if(!await p.locator('#campaign-open').isVisible())await p.locator('#title-more > summary').click();
    await p.locator('#campaign-open').click();
    await p.locator('#campaign-continue').click();
    await button('두 장소 사진 보기').waitFor();
    assert.deepEqual(await state(),{stage:'riverbank',done:0});
    console.log('재현 · 8~10세 새 프로필 → 첫째 강기슭 오류 → 사진 선택 → 왕궁 1/10 → 처음 화면 → 이어 하기 → 같은 오류 · 완료 0');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
