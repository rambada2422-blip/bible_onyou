// 왕궁의 물음부터, 두 바람의 방향·수확물의 피해와 바로의 결말까지 직접 조작한다.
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
  const next=p.locator('.palace-foot .onpaper');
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
    await p.goto(url+'#palace-locust');assert.deepEqual(await p.evaluate(()=>readScore()),[]);
    const first=Date.now();await verse('왕 앞의 두 사람 살펴보기','10:8');assert(Date.now()-first<30000);
    await next.tap();await cue(22.5);await verse('함께 갈 사람과 가축 · 출 10:9','10:9');
    await btn('읽어 줘').tap();await quiet();await btn('그만 듣기').tap();await cue(22.5);
    await next.tap();await verse('바로가 내건 조건 · 출 10:11','10:11');await next.tap();await cue(17.6);
    const east=p.getByRole('slider',{name:'동풍 관측 손잡이'}), west=p.getByRole('slider',{name:'서풍 관측 손잡이'});
    assert.equal(await east.inputValue(),'4');await btn('한 칸 따라가기').tap();assert.equal(await east.inputValue(),'3');
    await p.reload();assert.equal(await east.inputValue(),'3');await east.focus();await east.press('Home');
    assert(await p.evaluate(()=>BO.app2d.state.palace.locustMarks.east));await verse('동풍의 기록 · 출 10:13','10:13');
    await p.locator('.palace-option').last().tap();await playFilm.tap();
    await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);await quiet();
    assert.equal(Math.round(await film.evaluate(v=>v.duration)),48);
    if(continuous){
      let frames=0;
      for(const t of [5,14,25,34,45]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>=t,t,{timeout:18000});
        const now=await film.evaluate(v=>v.getVideoPlaybackQuality().totalVideoFrames);
        assert(now>frames);frames=now;console.log('여덟째 영상',t,'초',frames,'프레임');
      }
    }else{
      await film.evaluate(v=>v.currentTime=17);
      await p.waitForFunction(()=>BO.app2d.state.palace.locustFilmAt>=15);
      await p.reload();await playFilm.tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>=15);
      await film.evaluate(v=>v.currentTime=v.duration-.35);
    }
    await btn('잎이 사라진 줄기').waitFor();await quiet();await btn('잎이 사라진 줄기').tap();
    await p.reload();assert.equal(await btn('잎이 사라진 줄기').getAttribute('aria-pressed'),'true');await btn('빈 수확 바구니').tap();
    assert.match(await p.locator('.pf-feedback').innerText(),/2\/2/);await snap('여덟째재앙_줄기와바구니');
    await verse('들판의 기록 · 출 10:15','10:15');await btn('서풍 기록으로').tap();await cue(22.56);
    assert.equal(await west.inputValue(),'0');await btn('한 칸 따라가기').tap();await p.reload();assert.equal(await west.inputValue(),'1');
    await west.press('ArrowRight');assert.equal(await west.inputValue(),'2');await west.scrollIntoViewIfNeeded();
    const track=await west.boundingBox();await p.touchscreen.tap(track.x+track.width-3,track.y+track.height/2);
    assert.equal(await west.inputValue(),'4');
    assert(await p.evaluate(()=>BO.app2d.state.palace.locustMarks.west));await verse('서풍의 기록 · 출 10:19','10:19');
    await btn('날아온 떼').tap();await cue(17.6);assert.equal(await east.inputValue(),'0');await btn('떠난 떼').tap();await cue(22.56);
    await btn('음악 끄기').tap();await quiet();await p.reload();assert(await p.locator('[data-locust-view=west]').isVisible());
    await btn('음악 켜기').tap();await cue(22.56);
    await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await quiet();
    await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await cue(22.56);
    await snap('여덟째재앙_서풍기록계');await btn('왕궁 기록 열기').tap();await cue(22.56);
    await verse('메뚜기가 떠난 뒤 · 출 10:19','10:19');await btn('바로 보기').tap();await quiet();await verse('백성을 보내지 않은 바로 · 출 10:20','10:20');
    await p.setViewportSize({width:740,height:360});await p.reload();await p.addStyleTag({content:'html{font-size:150%!important}'});
    assert(await p.locator('[data-locust-view=king]').isVisible());await btn('바닷가 보기').tap();await cue(22.56);await btn('바로 보기').tap();await quiet();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await btn('탐험 일지').tap();await verse('말씀 인장 · 출 10:19–20','10:20');await btn('왕궁으로').tap();
    await btn('다음 재앙으로').tap();assert.equal(await p.locator('h1').innerText(),'사흘 동안의 어둠');assert.equal(new URL(p.url()).hash,'#palace');await quiet();
    await p.goto(url+'#palace-locust');await btn('왕 앞의 두 사람 살펴보기').waitFor();assert(await btn('이전').isDisabled());
    await next.tap();await next.tap();await next.tap();await p.route('**/08.mp4',r=>r.abort());await p.locator('.palace-option').first().tap();
    await playFilm.tap();await btn('메뚜기 들판 사진으로 확인하기').tap();await btn('서풍 기록으로').tap();await p.reload();
    assert(await p.locator('[data-locust-view=west]').isVisible());await next.tap();await btn('하던 재앙으로 돌아가기').tap();
    assert.equal(await p.locator('h1').innerText(),'사흘 동안의 어둠');assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const out=process.argv[2];if(out)await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    await play(browser,origin+'/index.html',out,process.argv.includes('--continuous'));
    await play(browser,origin+'/preview.html',null,false);
    console.log('여덟째 재앙 · 동풍·들판·서풍·왕궁 원문·음악·영상 복원 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
