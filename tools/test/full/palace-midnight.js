// 열째 재앙을 본 뒤 두 집, 바로의 명령, 떠나는 행렬, 유월절 방을 실제로 오간다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin,proxy} = require('../game-server');
const {attachScoreMeter,waitForAudibleCue} = require('../scene-music');

async function explore(browser,url,out,continuous){
  const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await attachScoreMeter(p);p.setDefaultTimeout(12000);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const next=p.locator('.palace-foot .onpaper'),film=p.locator('.palace-picture video');
  const quiet=()=>p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
  const cue=seconds=>waitForAudibleCue(p,seconds);
  async function verse(name,id){
    await btn(name).tap();await quiet();
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.verse),id);
    // '설주·인방' 낱말 풀이 (대표 결정 2026-12-10): 두 낱말이 있는 창에만 한 줄. 연 절에 있으면 그 절 아래, 아니면 처음 나오는 절(12:7) 아래.
    const [words,gloss]=await p.evaluate(open=>{
      const scroll=document.querySelector('dialog.by-scroll[open]'),gloss=scroll.querySelectorAll('.wf-gloss'),has=v=>/설주|인방/.test(v.textContent);
      const opened=scroll.querySelector('[data-verse="'+open+'"]'),at=has(opened)?opened:[...scroll.querySelectorAll('.wf-verse')].find(has);
      return [Boolean(at),[gloss.length,at?at.nextElementSibling===gloss[0]:true,gloss[0]?.innerText.replace(/\s+/g,' ')]];
    },id);
    assert.deepEqual(gloss,words?[1,true,'낱말 풀이 설주는 문 양옆 기둥이고, 인방은 문 위쪽 가로대예요.']:[0,true,undefined]);
    await btn('닫기').tap();
  }
  async function snap(name){
    if(!out)return;
    await p.locator('.palace-scroll').evaluate(n=>n.scrollTop=0);
    await p.screenshot({path:path.join(out,name+'.png')});
  }
  try{
    await p.goto(url+'#palace-midnight');
    assert.deepEqual(await p.evaluate(()=>readScore()),[]);
    const first=Date.now();
    for(const name of ['왼쪽 문설주의 표식','오른쪽 문설주의 표식','문 위의 표식'])await btn(name).tap();
    assert(Date.now()-first<30000);assert.match(await p.locator('.pf-feedback').innerText(),/3\/3/);
    await cue(21.12);await verse('표식이 있는 자리 · 출 12:7','12:7');
    // '그 밤의 집 · 출 12:23'처럼 창을 12:23에서 열어도 풀이가 그 절 바로 아래에 보인다 (별도 검증 지적 8). 그 단추가 여는 창을 직접 연다.
    await p.evaluate(()=>BO.app2d.palaceMidnight.page('12:23'));
    assert.deepEqual(await p.evaluate(()=>{
      const scroll=document.querySelector('dialog.by-scroll[open]'),gloss=scroll.querySelectorAll('.wf-gloss');
      return [document.activeElement.dataset.verse,gloss.length,scroll.querySelector('[data-verse="12:23"]').nextElementSibling===gloss[0]];
    }),['12:23',1,true]);
    if(out)await p.screenshot({path:path.join(out,'말씀창_12-23_낱말풀이.png')});
    await btn('닫기').tap();
    await p.reload();assert.equal(await btn('문 위의 표식').getAttribute('aria-pressed'),'true');
    await next.tap();await p.locator('.palace-option').last().tap();await p.locator('.palace-film-play').tap();
    await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);await quiet();
    assert.equal(Math.round(await film.evaluate(v=>v.duration)),49);
    if(continuous){
      let frames=0;
      for(const t of [6,14,21,29,41,47]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>=t,t,{timeout:17000});
        const now=await film.evaluate(v=>v.getVideoPlaybackQuality().totalVideoFrames);
        assert(now>frames);frames=now;console.log('열째 영상',t,'초',frames,'프레임');
      }
    }else{
      await film.evaluate(v=>v.currentTime=18);
      await p.waitForFunction(()=>BO.app2d.state.palace.midnightFilmAt>=15);
      await p.reload();await p.locator('.palace-film-play').tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>=15);await film.evaluate(v=>v.currentTime=v.duration-.3);
    }
    await btn('큰 부르짖음 · 출 12:29–30').waitFor();await quiet();await snap('열째재앙_애굽의밤');
    await verse('큰 부르짖음 · 출 12:29–30','12:29');await btn('이스라엘 집으로').tap();await cue(21.12);
    await verse('넘어가신 집 · 출 12:27','12:27');await btn('애굽의 가족').tap();await quiet();await btn('표식이 있는 집').tap();await cue(21.12);
    await btn('음악 끄기').tap();await quiet();await p.reload();assert(await p.locator('[data-midnight-view=sheltered]').isVisible());
    await btn('음악 켜기').tap();await cue(21.12);
    await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await quiet();
    await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await cue(21.12);
    await btn('바로의 명령 듣기').tap();await quiet();await verse('마지막 밤의 명령 · 출 12:31–32','12:31');
    await next.tap();await verse('처음에 한 말 · 출 5:2','5:2');
    const options=p.locator('.palace-panel .palace-option');await options.last().tap();assert(await next.isDisabled());
    await options.first().tap();await cue(18.88);await verse('짐을 꾸린 백성 · 출 12:34','12:34');
    await btn('읽어 줘').tap();await quiet();await btn('그만 듣기').tap();await cue(18.88);
    await btn('이 답의 장면 다시 보기').tap();await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);await quiet();
    await film.evaluate(v=>v.currentTime=v.duration-.3);await btn('짐을 꾸린 백성 · 출 12:34').waitFor();await cue(18.88);
    await next.tap();await cue(18.88);await btn('사람들 곁의 가축').tap();
    const surface=p.locator('.midnight-pan');await surface.scrollIntoViewIfNeeded();const rect=await surface.boundingBox();
    const touch=await p.context().newCDPSession(p);
    for(const [type,fraction] of [['touchStart',.9],['touchMove',.65],['touchMove',.4],['touchMove',.15],['touchEnd',0]]){
      const point={x:rect.x+rect.width*fraction,y:rect.y+rect.height*.21};
      await touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[point]});
    }
    await touch.detach();assert(await btn('오른쪽 살피기').isDisabled());
    await btn('어른과 함께 걷는 아이들').tap();assert.match(await p.locator('.pf-feedback').innerText(),/2\/2/);
    await p.reload();assert(await btn('오른쪽 살피기').isDisabled());
    assert.equal(await btn('어른과 함께 걷는 아이들').getAttribute('aria-pressed'),'true');
    await snap('열째재앙_출발행렬');await surface.focus();await surface.press('ArrowLeft');assert(await btn('오른쪽 살피기').isEnabled());
    await verse('아이들과 가축의 기록 · 출 12:37–38','12:37');
    await p.setViewportSize({width:740,height:360});await p.reload();await p.addStyleTag({content:'html{font-size:150%!important}'});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await btn('탐험 일지').tap();await verse('말씀 인장 · 출 12:31–32, 37–38','12:37');await btn('왕궁으로').tap();
    await btn('유월절을 준비한 집 살펴보기').tap();assert.equal(new URL(p.url()).hash,'#passover');assert(await p.locator('.po-picture').isVisible());await quiet();
    // 종전 저장의 왕궁 도중에 열째 편을 둘러본 뒤 원래 대목으로 돌아온다.
    await p.goto(url+'#palace');await next.tap();await next.tap();assert.equal(await p.locator('h1').innerText(),'바로의 첫 대답');
    await p.goto(url+'#palace-midnight');
    // 해시 이동 직후에는 직전 왕궁의 ‘이전’ 단추가 아직 화면에 있다.
    await btn('왼쪽 문설주의 표식').waitFor();
    assert(await btn('이전').isDisabled());await next.tap();
    await p.route('**/10.mp4',r=>r.abort());await p.locator('.palace-option').first().tap();await p.locator('.palace-film-play').tap();
    await btn('마지막 밤 사진으로 확인하기').tap();await btn('이스라엘 집으로').tap();await next.tap();await next.tap();
    await options.first().tap();await next.tap();await btn('하던 재앙으로 돌아가기').tap();
    assert.equal(await p.locator('h1').innerText(),'바로의 첫 대답');assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const out=process.argv[2];if(out)await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    await explore(browser,origin+'/index.html',out,process.argv.includes('--continuous'));
    await explore(browser,origin+'/preview.html',null,false);
    console.log('열째 재앙 · 두 집·왕궁·행렬 관찰경·인장·기존 진도 및 유월절 복귀 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
