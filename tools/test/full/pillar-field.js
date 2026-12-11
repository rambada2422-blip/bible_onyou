// 유월절에서 들어와 같은 길의 낮과 밤을 관찰하고, 본편 말씀 카드와 홍해까지 간다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin,proxy} = require('../game-server');
const {attachScoreMeter,waitForAudibleCue} = require('../scene-music');

async function walk(browser,url,output,fromRoom) {
  const page = await browser.newPage({viewport:{width:360,height:740},hasTouch:true,reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await attachScoreMeter(page);
  page.setDefaultTimeout(10000);
  const btn = name => page.getByRole('button',{name,exact:true});
  const tap = name => btn(name).tap();
  const hear = duration => waitForAudibleCue(page,duration);
  const quiet = () => page.waitForFunction(()=>readScore().every(s=>s.ended || s.state!=='running'));
  async function read(name,ref) {
    await tap(name);await quiet();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.verse),ref);
    assert.equal(await page.locator('.wf-verse').count(),6);
    await tap('닫기');
  }
  try {
    await page.goto(url+(fromRoom ? '#passover-room' : '#pillar'));
    if (fromRoom) {
      // 문·식탁도 핀을 누르면 관찰경이 열리고, 그림 속 자리를 짚어야 기록된다 (동시10-09). 키보드 자리 단추로 짚는다.
      for (const [dir,spot] of [['왼쪽','문 위쪽 살펴보기'],['가운데','뒤쪽 접시 살펴보기']]) {
        await tap(dir+' 단서 살펴보기'); await btn(spot).press('Enter'); await tap('방 전체 보기');
        await page.locator('dialog.po-lens').waitFor({state:'detached'});
      }
      await tap('오른쪽 단서 살펴보기');
      // 오른쪽(떠날 차림)은 그림이 크게 열린다 (대표 승인 2026-12-08). 그림 속 신 한 짝을 짚고 방으로 돌아온다.
      const attire = page.locator('dialog.po-lens[open] .po-attire img');
      await page.waitForFunction(() => { const i = document.querySelector('dialog.po-lens[open] .po-attire img'); return i && i.complete && i.naturalWidth > 0; });
      const box = await attire.boundingBox();
      await page.touchscreen.tap(box.x+box.width*.32, box.y+box.height*.87);
      await page.locator('dialog.po-lens[open] .po-mark[data-part="foot"]').waitFor();
      await tap('방 전체 보기');
      for (const step of ['그 밤의 기록으로','바로의 소식 읽기','떠나는 길 살펴보기','구름 기둥과 불 기둥 따라가기']) await tap(step);
    }
    await page.locator('.tier').first().tap();await tap('출발 준비 완료');
    await btn('휴의 관찰경 열기').waitFor();
    const start = Date.now();
    await tap('휴의 관찰경 열기');await hear(20);
    await tap('사진 찍기');assert(await btn('낮 · 구름 기둥 빈 사진칸').isDisabled());
    const lens = page.locator('.pillar-frame');
    await lens.scrollIntoViewIfNeeded();
    const r = await lens.boundingBox(), x=r.x+r.width/2;
    const touch = await page.context().newCDPSession(page);
    for (const [type,y] of [['touchStart',.9],['touchMove',.65],['touchMove',.4],['touchMove',.1],['touchEnd',0]]) {
      await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:r.y+r.height*y}]});
    }
    await touch.detach();await tap('사진 찍기');
    assert(await btn('낮 · 구름 기둥 사진 다시 보기').isEnabled());assert(Date.now()-start<30000);
    if (output) await page.screenshot({path:path.join(output,'day.png')});
    await tap('같은 길 밤에 보기');await hear(19.46);
    const position=await page.getByRole('slider').inputValue();
    await page.reload();await btn('같은 길 낮에 보기').waitFor();
    assert.equal(await page.getByRole('slider').inputValue(),position);
    assert.deepEqual(await page.evaluate(()=>readScore()),[]);
    await tap('사진 찍기');await hear(19.46);
    await tap('낮 · 구름 기둥 사진 다시 보기');await hear(20);
    await tap('밤 · 불 기둥 사진 다시 보기');await hear(19.46);
    await read('두 사진의 말씀 인장 · 출 13:22','13:22');await hear(19.46);
    if (output) await page.screenshot({path:path.join(output,'night.png')});
    await page.setViewportSize({width:360,height:640});
    const large = await page.addStyleTag({content:'html { font-size:150% !important; }'});
    const shutter = btn('사진 찍기');
    await shutter.scrollIntoViewIfNeeded();
    assert(await shutter.evaluate(b => {
      const r=b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }), '글자를 키워도 관찰경 그림이 셔터를 덮지 않는다');
    await large.evaluate(n=>n.remove());
    await page.setViewportSize({width:360,height:740});
    await tap('광야로 돌아가기');await tap('음악 끄기');await quiet();
    await page.reload();await tap('낮 풍경 보기');
    assert(await btn('음악 켜기').isVisible());assert.deepEqual(await page.evaluate(()=>readScore()),[]);
    await tap('음악 켜기');await hear(20);
    await tap('광야 길 따라가기');await read('두루마리 · 출 13:17','13:17');
    await tap('다음');await tap('다음');await hear(20);await tap('다음');await hear(19.46);
    await tap('이전');await hear(20);await tap('다음');await hear(19.46);
    await tap('다음');await read('두루마리 · 출 13:22','13:22');await tap('다음으로 가는 관문');await quiet();
    await tap('홍해 쪽 광야 길');await tap('다음 관문');await tap('백성 앞을 떠나지 않았어요');await tap('관문 통과');
    await read('말씀 인장 열기 · 출 13:21-22','13:21');await tap('다음');
    await tap('홍해 본편으로');await page.waitForURL('**#redsea');
    assert(await page.evaluate(()=>BO.app2d.state.done['EX-09']));await quiet();
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({proxy});
  try {
    const origin=await gameOrigin(browser),output=path.resolve(process.argv[2]||'dist/pillar-field');
    await fs.mkdir(output,{recursive:true});
    await walk(browser,origin+'/index.html',output,true);
    await walk(browser,origin+'/preview.html',null,false);
    console.log('구름 기둥과 불 기둥 · 두 사진과 새로고침 · 시점별 음악과 정적 · 원문 6절 · 홍해 연결 · no errors');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
