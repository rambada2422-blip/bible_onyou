// 수르 광야 직행과 일곱 길. 저장과 좌표·정답 자료를 주입하지 않고 한 창에서 직접 조작한다.
// node tools/test/third/desert-choice.js [사진 폴더] [웹 배포본 루트 주소]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/desert-choice');
const packed = process.argv[3]?.replace(/\/$/,'');
const normal = {width:390,height:844};
const small = {width:320,height:568};
const wide = {width:568,height:320};
async function run(browser, origin) {
  const p = await browser.newPage({viewport:normal,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const q = sel=>p.locator(sel);
  const button = name=>p.getByRole('button',{name,exact:true});
  const tap = async name=>button(name).tap();
  const press = key=>p.keyboard.press(key);
  const canvas = q('#rd-world');
  const dialog = q('#rd-dialog');
  const act = q('#rd-act');
  const position = ()=>canvas.getAttribute('aria-label');
  const text = sel=>q(sel).innerText();
  const arrive = async()=> {
    await button('길 살피기').waitFor();
    await p.waitForTimeout(220);
    assert.match(await position(),/까지 여기/);
    await act.tap();
    await dialog.waitFor();
  };
  const direct = async()=> {
    await p.goto(origin+'/expedition.html#desert-campaign');
    await act.waitFor();
    await p.evaluate(()=>document.fonts.ready);
  };
  const status = ()=>p.evaluate(()=>{
    const c=window.OnyouCampaign,a=c.status(),r=c.roadStatus();
    return {tier:a.tier,first:a.count,blood:a.firstStage,at:a.current?.id,open:r.open,done:r.done,
      current:r.current?.id,count:r.count,marks:r.marks,note:r.note,started:r.started,walk:c.desertWalk()};
  });
  async function shot(name) {
    await p.waitForTimeout(170);
    await p.screenshot({path:path.join(out,name+'.jpg'),quality:88});
    console.log(name,await p.evaluate(()=>[
      document.querySelector('#rd-env')?.innerText,document.querySelector('#rd-task')?.innerText,
      document.querySelector('dialog[open]')?.innerText || document.querySelector('h1')?.innerText
    ].filter(Boolean).join(' · ').replace(/\n/g,' ')));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const bad=await p.evaluate(()=>[...document.querySelectorAll('.rd-plan button,.rd-plan-button,.rd-break button,.rd-result button')]
      .filter(b=>b.getClientRects().length && (b.offsetWidth<44||b.offsetHeight<44||b.scrollWidth>b.clientWidth+2))
      .map(b=>b.textContent.trim()));
    assert.deepEqual(bad,[]);
  }
  const cdp = await p.context().newCDPSession(p);
  const touch = (type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  async function give(good) {
    const start=await q('.rd-bottle').boundingBox(), to=await q('.rd-flask').boundingBox();
    const a={x:start.x+start.width*.5,y:start.y+start.height*.5};
    const b={x:to.x+to.width*(good ? .83 : .50),y:to.y+to.height*.53};
    await touch('touchStart',a);
    for(const f of [.25,.5,.75,1]) await touch('touchMove',{x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y)});
    await touch('touchEnd');
    await p.waitForTimeout(210);
  }
  // 전체 지도의 오른쪽 끝 물가를 짚는다. 화면 좌표는 390×844에서 관찰했다.
  async function goal(){
    await tap('지도 크기 바꾸기');
    await p.waitForTimeout(110);
    const box=await canvas.boundingBox();
    return {x:box.x+box.width*.87,y:box.y+box.height*.59};
  }
  async function firstFour() {
    const next = ()=>tap('다음 현장으로');
    const walk = async route=>{for(const d of route)await q('[data-go="'+d+'"]').tap();};
    await p.goto(origin+'/expedition.html#road');
    await walk('e');await act.tap();await tap('손으로 고르게 누르기');
    for(let i=0;i<3;i++)await tap('흙을 한 겹 누르기');
    await walk('eesenwnee');await act.tap();await tap('여분 물병');await next();
    await walk('nnnne');await act.tap();await walk('eeeees');await act.tap();await next();
    for(const [count,route] of [[1,'nnnnen'],[2,'eeeesess']]){
      await walk(route);
      for(let i=0;i<15;i++){
        await tap('한 동작');await p.waitForTimeout(65);await act.tap();
        if ((await text('#rd-env')).includes(count+'/2')) break;
      }
    }
    await next();
    for(const route of ['ennenn','eesees','nnenne']) { await walk(route); await act.tap(); }
    for(let i=0;i<3;i++)await dialog.locator('.rd-opts button').first().tap();
    await next();
    assert.equal(await text('#rd-title'),'그늘이 사라지기 전에');
  }
  try {
    await direct();
    const initial=await status();
    assert.equal(initial.open,false);
    let at=await goal();
    await p.touchscreen.tap(at.x,at.y);
    await button('걷기 멈춤').waitFor();
    await shot('01-물가로');
    await tap('걷기 멈춤');
    const stopped=await position();
    await p.waitForTimeout(530);
    assert.equal(await position(),stopped);
    await shot('02-길바꾸기');
    await p.reload();await act.waitFor();
    assert.equal(await position(),stopped);
    await press('g');await tap('이어 걷기');await arrive();
    assert.match(await dialog.innerText(),/13걸음 · 기다림 0번 · 물 0모금/);
    assert.equal(await button('마라의 물가로').count(),0);
    await shot('03-별도기록');
    await tap('마라 따로 살펴보기');
    await p.getByRole('heading',{name:'마라의 물가',level:1}).waitFor();
    await shot('04-마라관찰');
    const guest=await status();
    assert.equal(guest.count,initial.count);assert.equal(guest.open,false);
    assert.deepEqual(guest.marks,initial.marks);
    await p.goBack();await dialog.waitFor();
    assert.match(await dialog.innerText(),/물 0모금/);

    // 연령을 고르고 시작한 뒤에도 원정 기록은 광야 따로 걷기와 분리한다.
    await p.goto(origin+(packed?'/preview.html':'/index.html'));
    await tap('탐험 시작');await q('.tier').nth(0).tap();await tap('출발 준비 완료');
    await q('#campaign-open').tap();await q('#campaign-continue').waitFor();
    const locked = await status();
    assert.equal(locked.tier,0);assert.equal(locked.open,false);
    await direct();
    at=await goal();
    const start=await position();
    await touch('touchStart',at);
    await button('이어 걷기').waitFor();
    assert.equal(await position(),start);
    await shot('05-길게짚기');
    await touch('touchEnd');
    await p.waitForTimeout(500);
    assert.match(await position(),/2열 6행/);
    await press('z');
    assert.equal(await position(),start);
    await press('g');
    assert.match(await text('#rd-task'),/3 → 0/);
    await tap('한 번 기다림');
    assert.match(await text('#rd-env'),/볕 1\/3/);
    await press('z');
    assert.equal(await position(),start);
    await press('g');
    await p.setViewportSize(small);await shot('06-마라길');
    await tap('차양 쪽');
    assert.match(await text('#rd-task'),/3 → 2/);
    await tap('북쪽 한 걸음');
    await p.setViewportSize(wide);await shot('07-차양길');
    await tap('차양까지');await dialog.waitFor();
    await give(false);
    assert.match(await dialog.innerText(),/오른쪽 컵/);
    await shot('08-물병빗나감');
    await p.setViewportSize(small);await give(true);
    await button('마라 길 보기').waitFor();
    await shot('09-물나눔');
    await press('Escape');await press('z');
    assert.match(await text('#rd-env'),/^물 2/);
    await p.reload();await button('함께 쉬기').waitFor();
    await button('함께 쉬기').press('Enter');await press('Enter');
    await button('마라 길 보기').waitFor();
    await p.reload();await act.waitFor();
    assert.match(await text('#rd-env'),/^물 3/);
    await press('g');await shot('10-쉬고재개');
    assert.match(await text('#rd-task'),/3 → 2/);
    await press('Tab');await press('Enter');
    await arrive();
    assert.match(await dialog.innerText(),/13걸음 · 기다림 4번 · 물 2모금/);
    await shot('11-기다린길');
    await tap('마라 따로 살펴보기');
    await p.getByRole('heading',{name:'마라의 물가',level:1}).waitFor();
    await q('.wf-pin').tap();await tap('접사 렌즈로 살펴보기');
    await q('.wf-relay').waitFor();await shot('12-관찰카드');
    assert.deepEqual(await status(),locked);
    await p.goBack();await dialog.waitFor();
    await tap('원정 화면으로');await q('#campaign-continue').waitFor();
    await shot('13-원정잠금유지');assert.deepEqual(await status(),locked);
    console.log('잠금 보전',locked);

    await p.setViewportSize(normal);
    await firstFour();
    at=await goal();await p.touchscreen.tap(at.x,at.y);
    await arrive();await shot('14-다섯째볕길');
    assert.match(await dialog.innerText(),/13걸음 · 기다림 0번 · 물 2모금/);
    await tap('다른 길로 다시 걷기');await p.reload();await act.waitFor();
    assert.match(await text('#rd-inventory'),/점선.*2모금/);
    await tap('길 살피기');await tap('차양 쪽');
    await shot('15-기록과새길');
    await tap('차양까지');await dialog.waitFor();
    await p.setViewportSize(wide);
    await tap('나중에');await button('함께 쉬기').waitFor();
    await tap('함께 쉬기');
    await tap('물만 챙기기 · 물 3모금');
    await tap('샘 길 보기');await shot('16-샘으로예상');
    assert.match(await text('#rd-task'),/5 → 3/);
    await press('z');await tap('함께 쉬기');await give(true);
    await tap('샘 길 보기');
    assert.match(await text('#rd-task'),/5 → 4/);
    await tap('이어 걷기');await arrive();await shot('17-다섯째비교');
    assert.match(await dialog.innerText(),/이번에 물을 2모금 더 남겼어요/);
    await tap('다음 현장으로');
    await p.setViewportSize(normal);
    await tap('기록');
    await dialog.locator('summary').filter({hasText:'그늘이 사라지기 전에'}).tap();
    const record = dialog.locator('details[open]');
    assert.match(await record.innerText(),/13걸음 · 기다림 4번 · 물 4모금/);
    assert.match(await record.innerText(),/최온과 물을 나눈 차양 1곳/);
    await record.locator('.rd-walk').scrollIntoViewIfNeeded();
    await shot('18-다음길기록');
    await tap('지도 돌아가기');await press('ArrowRight');
    const saved=await position();
    await tap('원정 메뉴');await tap('탐험 입구');await p.waitForURL(/#home$/);
    await q('#app').waitFor();await shot('19-탐험입구');
    await p.goto(origin+'/expedition.html#road');await act.waitFor();
    assert.equal(await position(),saved);
    await shot('20-단독복귀');
    assert.deepEqual(errors,[]);
    console.log('직행과 도중 중지, 차양, 마라 관찰·잠금, 일곱 길 재도전과 기록 통과');
  } catch (error) {
    console.error(errors, (await text('body')).slice(-590));
    await p.screenshot({path:path.join(out,'실패.jpg'),quality:90});
    throw error;
  } finally { await p.close(); }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--disable-webgl']});
  try {await run(browser,packed||await gameOrigin(browser));}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
