// 두 밭의 확대경과 음악을 왕복하고, 경고·피해·왕궁의 결말을 실제 조작한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin,proxy} = require('../game-server');
const {attachScoreMeter,waitForAudibleCue} = require('../scene-music');

async function play(browser,url,out,continuous){
  const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);await attachScoreMeter(p);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const playFilm=p.locator('.palace-film-play'), film=p.locator('.palace-picture video');
  const surface=p.locator('.hail-loupe'), next=p.locator('.palace-foot .onpaper');
  const quiet=()=>p.waitForFunction(()=>readScore().every(t=>t.ended||t.state!=='running'));
  const cue=seconds=>waitForAudibleCue(p,seconds);
  async function verse(label,ref){
    await btn(label).tap();await quiet();
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.verse),ref);
    await btn('닫기').tap();
  }
  async function snap(name){
    if(!out)return;
    await p.locator('.palace-scroll').evaluate(n=>n.scrollTop=0);
    await p.screenshot({path:path.join(out,name+'.png')});
  }
  try{
    await p.goto(url+'#palace-hail');
    assert.deepEqual(await p.evaluate(()=>readScore()),[]);
    const first=Date.now();await verse('문간의 가축 살펴보기','9:20');assert(Date.now()-first<30000);
    await verse('들에 남은 이들 · 출 9:21','9:21');await next.tap();await verse('처마 밖 우박 살펴보기','9:23');
    await p.locator('.palace-option').last().tap();await playFilm.tap();
    await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);await quiet();
    assert.equal(Math.round(await film.evaluate(v=>v.duration)),57);
    if(continuous){
      let frames=0;
      for(const t of [5,14,26,40,54]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>=t,t,{timeout:18000});
        const now=await film.evaluate(v=>v.getVideoPlaybackQuality().totalVideoFrames);
        assert(now>frames);frames=now;console.log('일곱째 영상',t,'초',frames,'프레임');
      }
    }else{
      await film.evaluate(v=>v.currentTime=17);
      await p.waitForFunction(()=>BO.app2d.state.palace.hailFilmAt>=15);
      await p.reload();await playFilm.tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>=15);
      await film.evaluate(v=>v.currentTime=v.duration-.35);
    }
    await surface.waitFor();await cue(20.48);
    const status=p.locator('.pf-feedback'), capture=btn('흔적 찍기');
    await capture.tap();assert.match(await status.innerText(),/다른 곳/);
    const r=await surface.boundingBox();
    await p.touchscreen.tap(r.x+.39*r.width,r.y+.17*r.height);await capture.tap();assert.match(await status.innerText(),/1\/3/);
    await p.reload();assert.equal(await p.evaluate(()=>BO.app2d.state.palace.hailFieldAim.x),39);
    const rect=await surface.boundingBox();
    await p.mouse.move(rect.x+.39*rect.width,rect.y+.17*rect.height);await p.mouse.down();
    await p.mouse.move(rect.x+.22*rect.width,rect.y+.78*rect.height,{steps:8});await p.mouse.up();
    await surface.focus();await surface.press('ArrowRight');await surface.press('Enter');
    assert.match(await status.innerText(),/2\/3/);
    const zoomed=await p.locator('.hail-glass img').boundingBox();assert(zoomed.width>rect.width*2);
    await snap('일곱째재앙_보리와우박');
    await btn('고센 밭으로').tap();await cue(26.88);await btn('단서 따라가기').tap();await capture.tap();assert.match(await status.innerText(),/3\/3/);
    await verse('고센의 기록 · 출 9:26','9:26');await btn('우박 맞은 밭').tap();await cue(20.48);
    await btn('고센 밭').tap();await cue(26.88);await btn('음악 끄기').tap();await quiet();await p.reload();
    assert(await p.locator('[data-hail-view=goshen]').isVisible());await btn('음악 켜기').tap();await cue(26.88);
    await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await quiet();
    await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await cue(26.88);
    await btn('바로의 부탁 듣기').tap();await cue(22.5);await verse('바로의 약속 · 출 9:28','9:28');
    await btn('읽어 줘').tap();await quiet();await btn('그만 듣기').tap();await cue(22.5);
    await next.tap();await verse('모세의 대답 · 출 9:29','9:29');await next.tap();await cue(24);
    await verse('그친 날씨 · 출 9:33','9:33');await btn('바로 보기').tap();await quiet();
    await verse('바로의 반응 · 출 9:34','9:34');await p.setViewportSize({width:740,height:360});await p.reload();
    await p.addStyleTag({content:'html{font-size:150%!important}'});assert(await p.locator('[data-hail-view=king]').isVisible());
    await btn('들판 보기').tap();await cue(24);await btn('바로 보기').tap();await quiet();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.setViewportSize({width:390,height:844});await snap('일곱째재앙_우박이그친뒤');
    await btn('탐험 일지').tap();await verse('말씀 인장 · 출 9:33–35','9:35');await btn('왕궁으로').tap();
    await btn('다음 재앙으로').tap();assert.equal(await p.locator('h1').innerText(),'해를 가린 메뚜기 떼');
    assert.equal(new URL(p.url()).hash,'#palace');await quiet();
    await p.goto(url+'#palace-hail');await btn('문간의 가축 살펴보기').waitFor();assert(await btn('이전').isDisabled());
    await next.tap();await p.route('**/07.mp4',route=>route.abort());await p.locator('.palace-option').first().tap();
    await playFilm.tap();await btn('들판과 고센 사진으로 확인하기').tap();await btn('고센 밭으로').tap();
    await p.reload();assert(await p.locator('[data-hail-view=goshen]').isVisible());
    await next.tap();await next.tap();await next.tap();await btn('하던 재앙으로 돌아가기').tap();
    assert.equal(await p.locator('h1').innerText(),'해를 가린 메뚜기 떼');assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const out=process.argv[2];if(out)await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    await play(browser,origin+'/index.html',out,process.argv.includes('--continuous'));
    await play(browser,origin+'/preview.html',null,false);
    console.log('일곱째 재앙 · 확대경·고센·왕궁 원문·음악·영상 복원 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
