// 보조 검사. 열째 이전의 조각 아홉 개와 무음·연령만 준비하고 방부터는 실제 화면 입력을 사용한다.
// node tools/test/third/midnight-pack-entry.js <새 결과 폴더> [--before] [--packed]
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const S = require('../campaign/scenes');

const before = process.argv.includes('--before');
const file = process.argv.includes('--packed') ? 'preview.html' : 'index.html';
const out = path.resolve(process.argv[2] || 'dist/check/midnight-pack-entry');

async function check(browser, origin, age, tour) {
  const width = [320,360,390][age], height = [568,740,844][age];
  const tag = (tour?'원정':'단독') + '-' + width;
  const context = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await context.addInitScript(({age,tour})=>{
    if(sessionStorage.getItem('seeded'))return;
    sessionStorage.setItem('seeded','1');
    localStorage.setItem('bo_scene_music_v1','off');
    localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier:'t'+(age+1),char:'choeon',done:{},cards:[],notes:{},routed:false}));
    const done={};
    if(tour) for(const key of ['blood','frogs','gnats','flies','livestock','boils','hail','locusts','darkness'])done[key]=true;
    localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:age,sound:false,slots:{[age]:{done,note:{},at:null,departed:false}}}));
  },{age,tour});
  const p=await context.newPage(), errors=[];
  p.setDefaultTimeout(14000);
  p.on('pageerror',e=>errors.push(e.message));
  const next=S.palaceNext(p), button=name=>S.button(p,name);
  const shot=async name=>p.screenshot({path:path.join(out,tag+'-'+name+'.jpg'),quality:87});
  async function visible(target,stage,should=true) {
    await target.waitFor();
    const bounds=await target.evaluate(el=>{
      const b=el.getBoundingClientRect(), foot=document.querySelector('.sheet-foot').getBoundingClientRect();
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return {top:b.top,bottom:b.bottom,footer:foot.top,focused:document.activeElement===el,
        hit:el.contains(hit),shown:b.left>=-1&&b.right<=innerWidth+1&&b.top>=0&&b.bottom<=foot.top+1};
    });
    console.log(tag,stage,JSON.stringify(bounds));await shot(stage);
    assert.equal(bounds.hit&&bounds.shown,should);
    return bounds;
  }
  try {
    await p.goto(origin+'/'+file+(tour?'#campaign':'#palace-midnight'));
    if(tour) {
      await p.locator('#campaign-continue,#campaign-open').first().tap();
      await S.passoverRoom(p);
    }
    await S.chapterTitle(p,'떠나라고 한 밤');
    for(const name of ['왼쪽 문설주의 표식','문 위의 표식','오른쪽 문설주의 표식'])await button(name).tap();
    await S.turn(p);
    const options=p.locator('.palace-panel .palace-option');
    await options.first().tap();
    if(tour)await next.tap();
    else await p.getByRole('button',{name:/마지막 밤 사진으로 살펴보기/}).tap();
    await p.locator('[data-midnight-view=mourn]').waitFor();
    const rest=button('친구들과 잠시 쉬기');
    if(age===0) {
      await rest.tap();
      await p.locator('.midnight-friends [data-friend]').first().tap();
      const slider=p.locator('.midnight-rest input');
      await slider.press('End');
      await p.keyboard.press('Escape');
      await rest.waitFor();
    }
    await next.tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
    if(age===0) {
      await p.reload();
      await p.locator('[data-midnight-view=sheltered]').waitFor();
      await p.evaluate(()=>document.fonts.ready);
      await visible(rest,'01-쉬기재개',!before);
      await rest.tap();assert.equal(await p.locator('.midnight-rest input').inputValue(),'100');
      await p.setViewportSize({width:568,height:320});await p.keyboard.press('Escape');
      // 창이 닫힌 뒤의 처리(창을 떼고 단추를 화면 안으로 옮김)는 Escape 다음 작업에서 돈다. 그 전에 재면 창이 아직 남아 있어
      // 옛 코드와 새 코드 모두 절반쯤 떨어졌다 (12-17 확인, 떨어질 때마다 창이 남아 있었음). 판정은 그대로, 창이 떨어지기만 기다린다.
      await p.locator('.midnight-rest').waitFor({state:'detached'});
      await visible(rest,'02-회전복귀');
      await p.setViewportSize({width,height});
    }
    await S.turn(p);await S.turn(p);
    await options.last().tap();assert(await next.isDisabled());
    await options.first().tap();await p.locator('[data-midnight-view=family]').waitFor();
    await shot('03-맞힌뒤');
    if(tour) {
      if(before) {
        assert.equal(await next.innerText(),'출발 행렬 살펴보기');
        await next.tap();await shot('04-안내뿐');
        assert.equal(await p.locator('.palace-tour-need').innerText(),'『탐험대 이야기』 세 친구의 짐을 꾸려요.');
        assert(await p.locator('[data-pack-start]').isHidden());
        if(age===2) {
          await button('이 답의 장면 다시 보기').tap();
          await p.locator('.palace-picture video').waitFor();await shot('05-영상중');
          await next.tap();await p.locator('[data-midnight-view=road]').waitFor();
          await shot('06-짐없이행렬');
          console.log(tag,'기존 영상 재생 중 짐을 꾸리지 않고 행렬에 도착');
        }
        return;
      }
      assert.equal(await next.innerText(),'짐 꾸리기 열기');
      if(age===2) {
        await button('이 답의 장면 다시 보기').tap();
        await p.locator('.palace-picture video').waitFor();
        await shot('03a-영상중');
      }
      if(age===1)await next.press('Enter');else await next.tap();
      const start=p.locator('[data-pack-start]'),tie=p.locator('[data-pack-tie]');
      assert((await visible(start,'04-짐끈')).focused);
      assert.equal(await p.locator('.palace-picture video').count(),0);
      assert.equal(await button('세 친구 짐 꾸리기').getAttribute('aria-expanded'),'true');
      assert.equal(await next.innerText(),'짐끈으로 이동');
      await next.tap();assert.equal(await start.count(),1);
      await start.press('Enter');
      if(age===1) {
        await p.reload();
        await p.locator('[data-midnight-view=family]').waitFor();
        assert.equal(await next.innerText(),'짐 꾸리기 열기');
        await next.tap();await start.tap();
      }
      assert((await visible(tie,'05-묶기')).focused);
      if(age!==2)await p.locator('[data-pack-window=open]').waitFor();
      await p.keyboard.press('Enter');
      await p.locator('[data-pack-route]').waitFor();
      const route=await p.locator('[data-pack-route]').getAttribute('data-pack-route');
      assert.equal(route,age===2?'long':'near');
      assert.equal(await next.innerText(),'출발 행렬 살펴보기');
      await shot('06-묶은뒤');
      await p.reload();await p.locator('[data-midnight-view=family]').waitFor();
      assert.equal(await next.innerText(),'출발 행렬 살펴보기');
      await button('세 친구 짐 꾸리기').tap();
      assert.equal(await p.locator('[data-pack-route]').getAttribute('data-pack-route'),route);
    } else {
      assert.equal(await next.innerText(),'출발 행렬 살펴보기');
      assert(await p.locator('[data-pack-start]').isHidden());
    }
    await next.tap();
    await p.locator('[data-midnight-view=road]').waitFor();await shot('07-행렬');
    if(tour) {
      await next.tap();assert.match(await p.locator('.palace-tour-need').innerText(),/아이들과 가축/);
      await button('사람들 곁의 가축').tap();
      const right=button('오른쪽 살피기');
      for(let i=0;i<6&&await right.isEnabled();i++)await right.tap();
      await button('어른과 함께 걷는 아이들').tap();await S.turn(p);
      assert.equal((await S.reward(p,'passover')).first,'true');
    }
    console.log(tag,'통과');
  } catch(e) {
    console.error(tag,p.url(),(await p.locator('body').innerText()).slice(-500));await shot('오류');throw e;
  } finally {await context.close();assert.deepEqual(errors,[]);}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try {
    const origin=await gameOrigin(browser);
    for(const age of [0,1,2])await check(browser,origin,age,true);
    if(!before)await check(browser,origin,0,false);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
