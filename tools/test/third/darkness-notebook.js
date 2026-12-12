// node tools/test/third/darkness-notebook.js 증거폴더 [http://127.0.0.1:포트/bible_onyou/preview.html]
// 원래 사진, 추가 관찰, 나중에 채우는 말 조각을 각각 확인한다. 저장이나 해답 주입은 없다.
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter,waitForAudibleCue}=require('../scene-music');
const {darknessSort}=require('../campaign/scenes');
const [out,source]=process.argv.slice(2);
const by=(root,name)=>root.getByRole('button',{name,exact:typeof name==='string'});
const log=[],errors=[];
const phone={width:390,height:844},mobile={width:320,height:568},wide={width:568,height:320};
async function run(browser,url,age){
  const ctx=await browser.newContext({viewport:phone,isMobile:true,hasTouch:true,locale:'ko-KR',reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));await attachScoreMeter(p);
  const dialog=p.locator('.dn-desk[open]');
  const frame=s=>dialog.locator('.dn-photo').nth(s);
  const tap=name=>by(p,name).tap();
  const hit=name=>by(dialog,name).tap();
  const wait=ms=>p.waitForTimeout(ms);
  const silent=()=>p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
  const took=()=>p.locator('.pf-tools .darkness-prints img').count();
  const next=()=>p.locator('.palace-foot .onpaper').tap();
  async function shot(name,verify=true){
    const id=age+'-'+name;await p.evaluate(()=>document.fonts.ready);await wait(100);
    if(out)await p.screenshot({path:path.join(out,id+'.jpg'),quality:90});
    const fit=await dialog.count()?await dialog.evaluate(d=>{
      const controls=[...d.querySelectorAll('button')].map(b=>{
        const a=b.getBoundingClientRect();
        const x=a.x+a.width/2,y=a.y+a.height/2;
        return {name:b.getAttribute('aria-label')||b.innerText,w:a.width,h:a.height,
          visible:a.top>=0&&a.left>=0&&a.right<=innerWidth&&a.bottom<=innerHeight&&b.contains(document.elementFromPoint(x,y))};
      });
      return {text:d.innerText,bad:controls.filter(k=>k.w<43.99||k.h<43.99||!k.visible),
        top:d.scrollTop,overflow:d.scrollHeight-d.clientHeight,width:d.scrollWidth-d.clientWidth};
    }):null;
    log.push({id,viewport:p.viewportSize(),fit});
    if(fit&&verify){
      assert.deepEqual(fit.bad,[],id+' 44px와 가림');
      assert(fit.width<=1&&fit.overflow<=1,id+' 너비·높이 넘침 '+fit.width+' '+fit.overflow);
    }
  }
  async function glide(side,rx,ry){
    const a=await frame(side).boundingBox(),session=await ctx.newCDPSession(p);
    const pt=t=>({x:a.x+a.width*(.49*(1-t)+rx*t),y:a.y+a.height*(.5*(1-t)+ry*t)});
    const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',[pt(0)]);
    for(let i=1;i<=9;i++)await send('touchMove',[pt(i/9)]);
    await send('touchEnd',[]);await session.detach();
  }
  async function locate(side,rx,ry){
    const r=await frame(side).boundingBox();
    await p.touchscreen.tap(r.x+r.width*rx,r.y+r.height*ry);
  }
  async function read(){
    await hit('출 10:23 읽기');
    const scroll=p.locator('.by-scroll[open]');
    await scroll.waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.verse),'10:23');
    await shot('11-본문',false);
    await p.keyboard.press('Escape');await scroll.waitFor({state:'detached'});
    assert.equal(await p.locator(':focus').last().innerText(),'출 10:23 읽기');
  }
  try{
    await p.goto(url);
    if(await by(p,'소리 끄기').isVisible())await tap('소리 끄기');
    await tap(['최온','휴','온우'][age]+' 선택 화면 열기');
    await p.locator('.tier').nth(age).tap();await tap('출발 준비 완료');
    await wait(410);await p.goto(url+'#palace-darkness');
    await p.locator('.palace-option').first().tap();
    await tap(age?'두 거처 사진으로 살펴보기':'사진으로 살펴보기');
    await tap('웅크리고 앉은 아이');await tap('사진 남기기');
    assert(!await by(p,'시선 수첩').isVisible());await shot('01-첫집');
    await next();
    await tap(age?'고개를 든 아이':'아이를 바라보는 여인');await tap('사진 남기기');
    await shot('02-다른집');
    if(age!==2){
      assert.equal(await p.locator('.dn-trigger').count(),0);
      await p.locator('[data-mark-bright-home]').tap();
      assert.equal(await p.locator('[data-mark-bright-home]').getAttribute('aria-pressed'),'true');
      await shot('03-표식');return;
    }
    assert.equal(await took(),2);
    await tap('음악 켜기');await waitForAudibleCue(p,18.36);
    await tap('시선 수첩');await silent();await shot('03-입구');
    await hit('눈높이 맞추기');await shot('04-헛짚음');
    assert.equal(await dialog.locator('[data-hit=false]').count(),2);
    await glide(0,.33,.47);await hit('눈높이 맞추기');
    assert.equal(await frame(0).getAttribute('data-hit'),'true');await shot('05-한곳');
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    assert.equal(await p.locator(':focus').last().innerText(),'시선 수첩');
    await waitForAudibleCue(p,18.36);
    log.push({resume:await p.evaluate(()=>readScore().at(-1))});
    await tap('음악 끄기');await silent();
    await p.reload();await p.setViewportSize(mobile);
    await tap('시선 수첩');await hit('실마리');await shot('06-복원');
    await locate(1,.62,.42);await hit('눈높이 맞추기');await shot('07-두눈');
    await hit('사진 가');await shot('08-시선오답');await hit('사진 나');
    await hit('본문에서도');await shot('09-구별오답');await read();await shot('12-책복귀');
    await hit('그림에서만');await shot('13-아이기록');await hit('다음 관찰');
    await p.setViewportSize(wide);await shot('14-여인');
    // 방향키로 렌즈를 이동하고, 둘째 사진은 화살표 단추로도 미세하게 조정한다.
    for(let i=0;i<6;i++)await frame(0).press('ArrowRight');
    await frame(0).press('ArrowDown');await frame(0).press('ArrowDown');
    await frame(1).press('ArrowLeft');
    for(let i=0;i<5;i++)await hit('렌즈 왼쪽으로');
    for(let i=0;i<5;i++)await hit('렌즈 위쪽으로');
    await shot('15-키보드');await hit('눈높이 맞추기');await shot('16-두사람');
    await hit('사진 가');await hit('그림에서만');await shot('17-본문근거');
    await hit('본문에서도');await shot('18-정리');await hit('닫기');
    assert.equal(await took(),2);
    await tap('탐험 일지');await p.setViewportSize(phone);await shot('19-일지');
    assert.equal(await p.locator('.dn-pocket .dn-print').count(),4);
    await p.locator('.dn-pocket .dn-trigger').tap();
    // 일지 인화지는 4장 그대로이고 비교하는 두 장은 수첩에만 있어야 한다.
    assert.equal(await p.locator('.dn-pocket .dn-print').count(),4);
    assert.equal(await dialog.locator('.dn-print').count(),2);
    assert.equal(await took(),2);
    await hit('다시 맞추기');
    await shot('20-반대로');
    await locate(0,.403,.257);await glide(1,.887,.304);
    await hit('눈높이 맞추기');await hit('사진 나');await hit('본문에서도');
    await shot('21-두번째');
    await hit('아이 ✓');await hit('다시 맞추기');
    await p.setViewportSize({width:1280,height:800});await shot('22-큰화면');
    await locate(0,.622,.411);await locate(1,.63,.51);
    await hit('눈높이 맞추기');await hit('사진 가');await hit('그림에서만');
    await shot('23-다른아이');await hit('닫기');
    assert.equal(await p.locator('.dn-pocket .dn-print').count(),4);
    assert.equal(await p.locator('.dn-desk').count(),0);
    assert.equal(await took(),2);
    await tap('왕궁으로');await p.reload();await p.setViewportSize(phone);
    await tap('탐험 일지');await p.locator('.dn-pocket .dn-trigger').tap();
    await shot('24-기록복구');
    assert.match(await dialog.innerText(),/일지에 남겼어요/);await hit('닫기');
    await tap('왕궁으로');assert.equal(await took(),2);
    await tap('견주기');await tap('사진으로 돌아가기');
    await tap('밝은 집에 표식 놓기');await next();await next();
    await darknessSort(p);await shot('25-말조각');await next();
    assert.deepEqual(errors,[]);
  }catch(e){
    await shot('실패',false).catch(()=>{});
    console.log((await p.locator('body').innerText()).slice(-460));throw e;
  }finally{await ctx.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--disable-webgl']});
  try{
    const base=source||await gameOrigin(browser)+'/index.html';
    assert.equal(new URL(base).hostname,'127.0.0.1');
    for(const age of [2,1,0]){
      await run(browser,base,age);console.log('아홉째 시선 · 연령',age,'통과');
    }
    assert.deepEqual(errors,[]);
  }finally{
    if(out)fs.writeFileSync(path.join(out,'결과.json'),JSON.stringify({log,errors},null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
