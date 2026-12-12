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
async function play(browser, url, tier) {
  const viewport = [{width:320,height:568},{width:390,height:844},{width:1366,height:768}][tier];
  const recordVideo = record && tier===1 ? { dir:record, size:viewport } : undefined;
  const page = await browser.newPage({viewport,hasTouch:true,isMobile:tier!==2,recordVideo,
    reducedMotion:tier===1?'no-preference':'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15500);
  const find = name => page.getByRole('button',{name,exact:true});
  const pause = ms => page.waitForTimeout(recordVideo ? ms+300 : ms);
  const shot = async name=>{
    await pause(370);
    await page.screenshot({path:path.join(out,'t'+(tier+1)+'-'+name+'.png')});
  };
  const tap = async name => find(name).tap();
  const turn = async name => {
    if(tier!==0)return;
    await page.setViewportSize({width:568,height:320});
    await shot(name+'-가로');
    console.log(name,'가로·세로 초과(px)',await page.locator('dialog[open]:visible').last().evaluateAll(els=>els.map(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight])));
    await page.setViewportSize(viewport);
    await pause(180);
  };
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
    await page.goto(url);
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
      if(i===5+tier){
        const level=page.getByRole('slider',{name:'내 손 높이'});
        await tap('함께 들기');await page.getByText(/짐이 기울었어요/).waitFor();
        await shot('05a-기울기');
        for(let n=0;n<(tier===0?2:3);n++)await level.press('ArrowRight');
        await page.getByText(/두 손이 나란해요/).waitFor();await shot('05b-기울기');
        await tap('함께 들기');
      }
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
        if(tier===2){
          await tap('짚 섞인 흙과 나무틀 살펴보기');await tap('줄지어 놓인 흙벽돌 살펴보기');
          await tap('부르짖음의 기록으로');await shot('04-이어가기');
          await tap('모형 만들기 이어가기 · 3 / 6');await source.waitFor();
        }
        if(tier===0){await page.setViewportSize({width:740,height:360});await shot('04-가로');await page.setViewportSize(viewport);}
      }
      if(i===2+tier)await shot('05-나무틀');
      if(i===4+tier)await shot('06-운반');
    }
    check.equal(await counter.innerText(),'함께 완성');
    check.equal(await find('부르짖음의 기록으로').isDisabled(),tier!==2);
    await tap('짚 섞인 흙과 나무틀 살펴보기');await tap('줄지어 놓인 흙벽돌 살펴보기');
    await shot('07-완성');await tap('부르짖음의 기록으로');
    await page.locator('.by-made').tap();await page.locator('.by-recap').waitFor();
    await shot('08-기록');
    await tap('시간표로 돌아가기');
    for(const name of ['요셉','여호수아']){
      await tap('목적지 다시 고르기');await tap(name);
      await page.locator('.by-menu').waitFor();
      await shot('08a-'+name);await turn('08a-'+name);
      if(name==='여호수아'){
        await tap('발자국 따라가기');await shot('08b-직접');await tap('닫기');
      }
      await page.locator('.by-menu .by-album-open').tap();
      const slip=page.locator('.by-slip').first(),slots=page.locator('.by-slide');
      await shot('09-'+name);
      await turn('09-'+name);
      if (name==='여호수아') {
        await tap('백성의 발자국 따라가기');
        const route=page.locator('.by-crossing input');
        if(tier===0)await route.press('End');
        else await page.locator('.by-ford').tap({position:{x:91,y:43}});
        check.equal(await route.inputValue(),'5');
        await tap('백성');
        await page.getByText(/백성은 건너고 있어요/).waitFor();
        await turn('09a-강가');
        await shot('09a-강가');await tap('제사장들');await route.press('End');
        await page.getByText(/건너편에 닿았어요/).waitFor();
        await shot('09b-강가');await tap('글과 사진 견주기');await tap('먼 성읍');
        await page.getByText(/성읍은 멀리/).waitFor();await shot('09c-젖은강가');
        await turn('09c-젖은강가');
        await tap('강바닥');await page.getByText(/강물이 멈추어서/).waitFor();
        await shot('09d-마른땅');await tap('메모로 돌아가기');
      }
      await slip.tap();await slots.first().tap();
      check.equal(await page.locator('.hot:disabled').count(),0);
      const free=name==='요셉'&&tier>0;
      if(free){
        await tap('왕');await slots.first().tap();
        await tap('금 사슬');await slots.nth(2).tap();await shot('09a-왕궁');
      }
      for(const k of (name==='요셉'?(free?[1]:[1,2,0]):[2,0,1])){
        await slip.scrollIntoViewIfNeeded();
        if(tier===1)await drag(slip,slots.nth(k));else {await slip.tap();await slots.nth(k).tap();}
        await pause(150);
      }
      check.equal(await page.locator('.hot:disabled').count(),3);
      if(name==='요셉'){
        await tap('왕');await tap('금 사슬');
        await page.getByText(/두 기록의 절 번호/).waitFor();await shot('09b-왕궁');
        await tap('인장 반지');await tap('금 사슬');
        await page.getByText(/같은 절에서/).waitFor();
        await turn('09c-왕궁');
        await tap('그림에 두 물건 표시하기');
        const slipFor = name=>page.locator('.by-marks').getByRole('button',{name,exact:true});
        await slipFor('인장 반지').tap();await tap('왕의 머리에 표시하기');
        await page.getByText(/바로의 머리예요/).waitFor();
        await shot('09d-왕궁');await turn('09d-왕궁');
        if(tier===1)await drag(slipFor('금 사슬'),find('목에 표시하기'));
        else {await slipFor('금 사슬').tap();await tap('목에 표시하기');}
        await tap('사진으로');await tap('남은 한 곳 표시하기');
        await slipFor('인장 반지').tap();await tap('손에 표시하기');
        await page.getByText(/두 곳을 표시했어요/).waitFor();
        await shot('09e-왕궁');await turn('09e-왕궁');await tap('사진으로');
      }
      await shot('10-'+name);
      await tap('수첩 닫기');await shot('10a-'+name);
      if(name==='여호수아'){
        await tap('건넌 자리 다시 보기');await page.getByText(/견주었어요/).waitFor();await tap('닫기');
      } else {
        await tap('견준 두 사진 다시 보기 비교함');await tap('두 물건의 자리 다시 보기');
        await tap('다시 표시하기');await tap('사진으로');await tap('수첩 닫기');
      }
      await tap('시간표로 돌아가기');
    }
    await page.goto(url+'#horeb');
    await find('양 떼 살펴보기').waitFor();await turn('10b-호렙');
    await tap('양 떼 살펴보기');await tap('떨기나무 살펴보기');
    await shot('10c-호렙');await turn('10c-호렙');
    await tap('관찰 그림 크게 보기');
    check.equal(await page.locator('.by-observe input').inputValue(),'80');
    await page.locator('.by-frames').tap({position:{x:Math.round((await page.locator('.by-frames').boundingBox()).width*.3),y:96}});
    await page.locator('.by-in-focus').waitFor();await shot('11-관찰');
    await turn('11-관찰');
    await page.keyboard.press('Escape');
    await page.reload();await tap('관찰 그림 크게 보기');
    check(Math.abs(Number(await page.locator('.by-observe input').inputValue())-30)<=1);
    await tap('그림 닫기');
    await tap('다음');await tap('관찰 그림 크게 보기');
    await page.getByRole('slider',{name:'모세가 선 곳 표시하기'}).press('End');
    await page.locator('.by-frames').tap({position:{x:Math.round((await page.locator('.by-frames').boundingBox()).width*.84),y:90}});
    await page.getByText(/모세가 서 있는 모습을 표시/).waitFor();
    await shot('11a-자세');await tap('그림 닫기');await tap('다음');
    if(tier===0)await page.locator('.find-word').first().tap();
    await tap('다음');await tap('관찰 그림 크게 보기');
    await page.locator('.by-frames').tap({position:{x:Math.round((await page.locator('.by-frames').boundingBox()).width*.20),y:74}});
    await page.getByText(/같은 자리에 가지/).waitFor();
    await page.locator('.by-saved-leaf').waitFor();
    await shot('12-겹침');await turn('12-겹침');
    await tap('표시한 잎 나란히 보기');await shot('12a-잎견주기');await turn('12a-잎견주기');
    await tap('표시한 자세 나란히 보기');
    await shot('12a-자세견주기');await page.keyboard.press('Escape');
    if(tier===0){
      for (const label of ['아브라함','이삭','야곱']) await page.getByText(label,{exact:true}).first().tap();
      await tap('다음');await tap('다음');
      await page.locator('.find-word').first().tap();
      await tap('다음으로 가는 관문');await tap('불이 붙었지만 타지 않았어요');
      await tap('다음 관문');await tap('찾아서 읽었어요');await tap('신');await tap('관문 통과');
      await page.locator('.by-return-leaf').waitFor();
      await shot('13-기록');await page.reload();
      await tap('두 그림을 견준 기록 다시 보기');
      await page.locator('.by-saved-leaf').waitFor();await tap('표시한 자세 나란히 보기');await shot('14-복귀');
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
  const site=process.env.FIELD_SITE && await require('./site-server').serve(process.env.FIELD_SITE);
  const b=await chromium.launch(site?{}:{proxy});
  try{
    const url=site?site.url+'preview.html':(await gameOrigin(b))+'/index.html';
    for(const tier of process.env.FIELD_SMALL?[0]:record?[1]:[0,2,1])await play(b,url,tier);
  }finally{await b.close();site?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
