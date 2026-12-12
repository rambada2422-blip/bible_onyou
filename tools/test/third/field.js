// 사용법: node tools/test/third/field.js [사진 폴더] [녹화 폴더]
// 로컬 원본을 화면으로만 조작한다. 답·위치·저장값·시계는 주입하지 않는다.
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const check = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const layoutIssues = require('../layout-issues');
const out = process.argv[2] || 'dist/check/field';
const record = process.argv[3];
async function play(browser, origin, tier) {
  const viewport = [{width:320,height:568},{width:390,height:844},{width:1366,height:768}][tier];
  const recordVideo = record && tier===1 ? { dir:record, size:viewport } : undefined;
  const page = await browser.newPage({viewport,hasTouch:true,isMobile:tier!==2,recordVideo,
    reducedMotion:tier===1?'no-preference':'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const find = name => page.getByRole('button',{name,exact:true});
  const pause = ms => page.waitForTimeout(recordVideo ? ms+300 : ms);
  const shot = async name=>{
    await pause(370);
    await page.screenshot({path:path.join(out,'t'+(tier+1)+'-'+name+'.png')});
  };
  const tap = async name => find(name).tap();
  const session = await page.context().newCDPSession(page);
  async function drag(from,to,miss=false) {
    const b = await from.boundingBox(),d=await to.boundingBox();
    const x=b.x+b.width/2,y=b.y+b.height/2;
    for(let i=0;i<=10;i++){
      const ratio=i/10*(miss?.28:1);
      await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{
        x:x+ratio*(d.x+d.width/2-x),y:y+ratio*(d.y+d.height/2-y)}]});
      if(recordVideo)await page.waitForTimeout(28);
    }
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  try {
    await page.goto(origin+'/index.html');
    await tap('탐험 시작');await page.locator('.tier').nth(tier).tap();
    await tap('출발 준비 완료');await page.locator('.node.play').first().tap();
    await find('짓고 있는 성 살펴보기').waitFor();await pause(320);
    await page.locator('.by-picture img').tap({position:{x:5,y:10}});
    await page.locator('.by-lens-note:not(:empty)').waitFor();
    await shot('01-일터');
    await tap('짓고 있는 성 살펴보기');await pause(350);
    await tap('운반 중인 벽돌 바구니 살펴보기');await pause(350);
    await tap('성으로 오르는 운반길 살펴보기');
    if(tier===0){
      check(!(await page.locator('.by-work').isVisible()));
      await page.getByText('흙을 이기고',{exact:true}).tap();
      await page.getByText('벽돌을 굽는',{exact:true}).tap();
    }
    const source=page.locator('.by-table .by-take'),dest=page.locator('.by-put');
    const counter=page.locator('.by-work-head b');
    await source.waitFor();
    await page.locator('.by-table').scrollIntoViewIfNeeded();
    await shot('02-벽돌');
    await drag(source,dest,true);
    check.equal(await counter.innerText(),'1 / 6');
    await shot('03-다시');
    check.deepEqual(await page.evaluate(layoutIssues,'.by-screen'),[]);
    for(let i=0;i<6+tier;i++){
      await source.scrollIntoViewIfNeeded();
      if(await page.locator('.by-other').isVisible()){
        const before=await counter.innerText();
        await source.tap();await page.locator('.by-other').tap();
        check.equal(await counter.innerText(),before);
        if(i===0||tier===1)await shot('03-도구');
      }
      if(tier===1)await drag(source,dest);
      else if(tier===2){await source.press('Enter');await dest.press('Space');}
      else {await source.tap();await dest.tap();}
      await pause(100);
      console.log(tier+1,i+1,await counter.innerText());
      if(i===1){
        await page.reload();await tap('이어서 탐험하기');
        await source.waitFor();check.equal(await counter.innerText(),'3 / 6');
        if(tier===0){await page.setViewportSize({width:740,height:360});await shot('04-가로');await page.setViewportSize(viewport);}
      }
      if(i===2+tier)await shot('05-나무틀');
      if(i===4+tier)await shot('06-운반');
    }
    check.equal(await counter.innerText(),'함께 완성');
    check(await find('부르짖음의 기록으로').isDisabled());
    await tap('짚 섞인 흙과 나무틀 살펴보기');await tap('줄지어 놓인 흙벽돌 살펴보기');
    await shot('07-완성');await tap('부르짖음의 기록으로');
    await page.locator('.by-made').waitFor();await shot('08-기록');
    await tap('시간표로 돌아가기');
    for(const name of ['요셉','여호수아']){
      await tap('목적지 다시 고르기');await tap(name);
      await page.locator('.by-album-open').tap();
      const slip=page.locator('.by-slip'),slots=page.locator('.by-slide');
      await shot('09-'+name);
      if (name==='여호수아') {
        await tap('백성의 발자국 따라가기');
        const route=page.locator('.by-crossing input');
        if(tier===0)await route.press('End');
        else await page.locator('.by-ford').tap({position:{x:91,y:43}});
        check.equal(await route.inputValue(),'5');
        await tap('백성');
        await page.getByText(/백성은 건너고 있어요/).waitFor();
        await shot('09a-강가');await tap('제사장들');await route.press('End');
        await page.getByText(/건너편에 닿았어요/).waitFor();
        await shot('09b-강가');await tap('메모로 돌아가기');
      }
      await slip.tap();await slots.first().tap();
      check.equal(await page.locator('.hot:disabled').count(),0);
      for(const k of (name==='요셉'?[1,2,0]:[2,0,1])){
        await slip.scrollIntoViewIfNeeded();
        if(tier===1)await drag(slip,slots.nth(k));else {await slip.tap();await slots.nth(k).tap();}
        await pause(150);
      }
      check.equal(await page.locator('.hot:disabled').count(),3);
      await shot('10-'+name);
      await tap('수첩 닫기');await tap('시간표로 돌아가기');
    }
    await page.goto(origin+'/index.html#horeb');
    await tap('양 떼 살펴보기');await tap('떨기나무 살펴보기');
    await tap('관찰 그림 크게 보기');
    check.equal(await page.locator('.by-observe input').inputValue(),'80');
    await page.locator('.by-frames').tap({position:{x:Math.round((await page.locator('.by-frames').boundingBox()).width*.3),y:96}});
    await page.locator('.by-in-focus').waitFor();await shot('11-관찰');
    await page.keyboard.press('Escape');
    await page.reload();await tap('관찰 그림 크게 보기');
    check(Math.abs(Number(await page.locator('.by-observe input').inputValue())-30)<=1);
    await tap('그림 닫기');
    await tap('다음');await tap('다음');
    if(tier===0)await page.locator('.find-word').first().tap();
    await tap('다음');await tap('관찰 그림 크게 보기');
    await page.locator('.by-observe input').press('Home');
    await page.getByText(/같은 자리에 가지/).waitFor();
    await page.locator('.by-saved-leaf').waitFor();
    await shot('12-겹침');await page.keyboard.press('Escape');
    if(tier===0){
      for (const label of ['아브라함','이삭','야곱']) await page.getByText(label,{exact:true}).first().tap();
      await tap('다음');await tap('다음');
      await page.locator('.find-word').first().tap();
      await tap('다음으로 가는 관문');await tap('불이 붙었지만 타지 않았어요');
      await tap('다음 관문');await tap('찾아서 읽었어요');await tap('신');await tap('관문 통과');
      await page.locator('.by-return-leaf').waitFor();
      await shot('13-기록');await page.reload();
      await tap('두 그림을 견준 기록 다시 보기');
      await page.locator('.by-saved-leaf').waitFor();await shot('14-복귀');
      await tap('그림 닫기');
    }
    check.deepEqual(errors,[]);
    console.log(tier+1,viewport,'터치·재개·협력·우회 메모·호렙 관찰 통과');
  }catch(e){
    await shot('오류');console.error(errors);throw e;
  } finally{
    await page.close();
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(b);
    for(const tier of process.env.FIELD_SMALL?[0]:record?[1]:[1,0,2])await play(b,origin,tier);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
