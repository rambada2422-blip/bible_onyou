// 아홉째 재앙의 영상과 두 거처의 사진이 실제 왕궁 진행 및 저장과 함께 이어지는지 확인한다.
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
    await btn('닫기').tap();
  }
  async function shoot(name){
    await btn(name).tap();await btn('사진 남기기').tap();
    assert(await p.locator('.pf-tools .darkness-prints').getByAltText(name,{exact:true}).isVisible());
  }
  async function snap(name){
    if(!out)return;
    await p.locator('.palace-scroll').evaluate(n=>n.scrollTop=0);
    await p.screenshot({path:path.join(out,name+'.png')});
  }
  try{
    await p.goto(url+'#palace-darkness');assert.deepEqual(await p.evaluate(()=>readScore()),[]);
    const first=Date.now();await verse('웅크리고 앉은 아이','10:22');assert(Date.now()-first<30000);
    await cue(20.16);await verse('어둠이 임하기 전 · 출 10:21','10:21');
    await p.locator('.palace-option').last().tap();await p.locator('.palace-film-play').tap();
    await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.2);await quiet();
    assert.equal(Math.round(await film.evaluate(v=>v.duration)),58);
    if(continuous){
      let frames=0;
      for(const t of [5,16,24,40,54]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>=t,t,{timeout:21000});
        const now=await film.evaluate(v=>v.getVideoPlaybackQuality().totalVideoFrames);
        assert(now>frames);frames=now;console.log('아홉째 영상',t,'초',frames,'프레임');
      }
    }else{
      await film.evaluate(v=>v.currentTime=18);
      await p.waitForFunction(()=>BO.app2d.state.palace.darknessFilmAt>=15);
      await p.reload();await p.locator('.palace-film-play').tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>=15);
      await film.evaluate(v=>v.currentTime=v.duration-.3);
    }
    await btn('사진 남기기').waitFor();await cue(20.16);assert(await btn('사진 남기기').isDisabled());
    await shoot('웅크리고 앉은 아이');await p.reload();
    assert.equal(await btn('웅크리고 앉은 아이').getAttribute('aria-pressed'),'true');
    await shoot('벽에 기댄 사람');await shoot('벽에 기댄 사람');
    assert.match(await p.locator('.pf-feedback').innerText(),/2\/2/);await snap('아홉째재앙_어두운방');
    await verse('두 거처의 기록 · 출 10:23','10:23');
    await btn('빛이 있는 거처로').tap();await cue(18.36);await shoot('아이를 바라보는 여인');
    await btn('고개를 든 아이').focus();await btn('고개를 든 아이').press('Enter');await btn('사진 남기기').press('Enter');
    assert.equal(await p.locator('.pf-tools .darkness-prints img').count(),4);await snap('아홉째재앙_두거처사진첩');
    await btn('애굽의 어두운 방').tap();await cue(20.16);await btn('이스라엘 자손의 거처').tap();await cue(18.36);
    await btn('음악 끄기').tap();await quiet();await p.reload();assert(await p.locator('[data-darkness-view=light]').isVisible());
    await btn('음악 켜기').tap();await cue(18.36);
    await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await quiet();
    await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await cue(18.36);
    await btn('왕궁에서 조건 듣기').tap();await cue(22.5);await verse('바로가 남기라고 한 것 · 출 10:24','10:24');
    await btn('읽어 줘').tap();await quiet();await btn('그만 듣기').tap();await cue(22.5);
    await next.tap();await verse('가축에 대한 모세의 대답 · 출 10:26','10:26');
    await next.tap();await quiet();await verse('백성을 보내지 않은 바로 · 출 10:27','10:27');await verse('이어진 두 사람의 말 · 출 10:28–29','10:28');
    await p.setViewportSize({width:740,height:360});await p.reload();await p.addStyleTag({content:'html{font-size:150%!important}'});
    assert(await p.locator('[data-darkness-view=decision]').isVisible());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await btn('탐험 일지').tap();await verse('말씀 인장 · 출 10:23, 27','10:27');await btn('왕궁으로').tap();
    await btn('다음 재앙으로').tap();assert.equal(await p.locator('h1').innerText(),'떠나라고 한 밤');assert.equal(new URL(p.url()).hash,'#palace');
    await p.goto(url+'#palace-darkness');
    await p.locator('[data-darkness-view="sky"]').waitFor();
    assert(await btn('이전').isDisabled());
    await p.route('**/09.mp4',r=>r.abort());await p.locator('.palace-option').first().tap();await p.locator('.palace-film-play').tap();
    await btn('두 거처 사진으로 확인하기').tap();await btn('빛이 있는 거처로').tap();
    await p.reload();assert(await p.locator('[data-darkness-view=light]').isVisible());
    await next.tap();await next.tap();await next.tap();await btn('하던 재앙으로 돌아가기').tap();
    assert.equal(await p.locator('h1').innerText(),'떠나라고 한 밤');assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const out=process.argv[2];if(out)await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    await explore(browser,origin+'/index.html',out,process.argv.includes('--continuous'));
    await explore(browser,origin+'/preview.html',null,false);
    console.log('아홉째 재앙 · 두 거처 촬영·왕궁 원문·낭독·음악·복원 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
