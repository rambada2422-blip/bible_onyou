// EX-09 본문. 그림 좌표와 화면에 뜬 단추만 사용한다. 도장·사진·정답이나 진행을 주입하지 않는다.
// node tools/test/third/pillar-reading.js <사진 폴더> [360x740 320x568 568x320 390x844 1366x768]
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter,waitForAudibleCue}=require('../scene-music');
const layoutIssues=require('../layout-issues');

const cases={
  '360x740':[1,'/index.html','touch'],
  '320x568':[1,'/preview.html','touch'],
  '568x320':[2,'/index.html','touch'],
  '390x844':[3,'/preview.html','touch'],
  '1366x768':[3,'/index.html','keys']
};
const folder=path.resolve(process.argv[2]||'dist/check/pillar-reading');
async function play(browser,origin,size) {
  const [width,height]=size.split('x').map(Number);
  const [age,page,input]=cases[size],keys=input==='keys',small=width===320,story=width===360;
  const p=await browser.newPage({viewport:{width,height},isMobile:!keys,hasTouch:!keys,
    reducedMotion:story||small?'reduce':'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(16000);
  if(story||small)await attachScoreMeter(p);
  const at=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
  const hit=node=>keys?node.press('Enter'):node.tap(),tap=name=>hit(btn(name));
  const art=at('.stage .art>svg'),ring=at('.pr-ring');
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1));
  const snap=label=>p.screenshot({path:path.join(folder,size+'-'+label+'.png')});
  const quiet=()=>p.waitForFunction(()=>readScore().every(v=>v.ended||v.state!=='running'));
  async function phase(n,mask) {
    await ring.waitFor();
    // 원래 확대가 끝난 뒤에도 그림의 대목과 손가락의 위치가 일치해야 한다.
    await art.evaluate(node=>Promise.all(node.getAnimations().map(a=>a.finished.catch(()=>{}))));
    const r=await saved();
    assert.equal(r.journey.step,'beat-'+n);assert.equal(r.journey.pillarPath||0,mask);
    assert(!r.done['EX-09']);
    assert.equal(await at('.sheet .narr').innerText(),await p.evaluate(i=>BO.content.scenes['EX-09'].beats[i].text[BO.app2d.state.tier],n));
    assert.equal(await btn('이전').count(),n?1:0);
    assert(await btn(n===4?'다음으로 가는 관문':'다음').isEnabled());
    assert.deepEqual(await p.evaluate(layoutIssues,'#app > .screen'),[]);
    assert.equal(await ring.count(),1);assert.equal(await at('.pr-panel').count(),1);
    const area=await ring.evaluate(g=>{
      const r=g.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const parent=g.ownerSVGElement;
      return {x,y,visible:parent.contains(document.elementFromPoint(x,y))};
    });
    assert(area.visible,JSON.stringify(area));
    console.log(size,n,mask,Math.round(area.x),Math.round(area.y),await at('.pr-note').textContent());
  }
  const point=(x,y)=>art.evaluate((s,xy)=>{
    const p=new DOMPoint(...xy).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};
  },[x,y]);
  async function touch(x,y) {
    const a=await point(x,y);
    if(keys)await p.mouse.click(a.x,a.y);else await p.touchscreen.tap(a.x,a.y);
  }
  async function aimLens(compare) {
    // 320에서는 글, 관찰경, 비교선, 밤길 모두 손만 쓴다. 다른 한 번은 자판으로 조절한다.
    const ruler=compare||p.getByRole('slider');
    if(!small) {
      if(compare){await ruler.press('ArrowRight');await ruler.press('ArrowRight');}
      else await ruler.press('End');
    }else{
      const frame=await at('.pillar-frame').evaluate(el=>{
        const {x,y}=el.getBoundingClientRect();
        return {x,y,w:el.clientWidth,h:el.clientHeight};
      });
      const c=await p.context().newCDPSession(p);
      try {
        for(const t of [0,.25,.5,.75,1]){
          const x=frame.x+frame.w*(compare ? .1+.42*t : .5);
          const y=frame.y+frame.h*(compare ? .5 : .92-.82*t);
          await c.send('Input.dispatchTouchEvent',{type:t?'touchMove':'touchStart',touchPoints:[{x,y}]});
        }
        await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }finally{await c.detach();}
    }
    assert.equal(await ruler.inputValue(),compare?'52':'100');
  }
  async function slide(cancel) {
    const c=await p.context().newCDPSession(p);
    const dispatch=async(type,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:y?[await point(540,y)]:[]});
    try {
      await dispatch('touchStart',432);
      await at('.pr-zoom').waitFor();
      assert.match(await at('.pr-zoom span').innerText(),/불 기둥/);
      for(const y of [481,527,568,617])await dispatch('touchMove',y);
      await p.waitForFunction(()=>document.querySelector('.pr-line').hasAttribute('d'));
      if(!cancel)await snap('06-불빛긋기');
      await dispatch(cancel?'touchCancel':'touchEnd');
    } finally {await c.detach();}
  }
  try {
    await p.goto(origin+page+'#pillar');
    await hit(at('.tier').nth(age-1));await tap('출발 준비 완료');
    if(small) {await tap('음악 듣기');await waitForAudibleCue(p,20);await tap('음악 끄기');await quiet();}
    await tap('광야 길 따라가기');await phase(0,0);
    if(story) {
      await waitForAudibleCue(p,20);
      await tap('두루마리 · 출 13:17');await quiet();await tap('닫기');
    }
    if(small) {
      await tap('읽어 줘');assert.match(await at('.read-status').innerText(),/소리가 꺼져/);await quiet();
    }
    await snap('01-굽은길');
    if(!keys) {
      if(age===2) {
        assert(!await ring.evaluate(g=>g.classList.contains('pr-show')));
        await at('.pr-note').tap();
        assert(await ring.evaluate(g=>g.classList.contains('pr-show')));
        assert.equal((await saved()).journey.step,'beat-0');
      }
      await touch(395,923);
      await at('.pr-zoom').waitFor();assert.match(await at('.pr-zoom span').innerText(),/양 떼/);
      assert.equal((await saved()).journey.step,'beat-0');
      await snap('02-양');
      await touch(378,712);
    }else {
      await touch(395,923);await at('.pr-zoom').waitFor();
      await p.keyboard.press('Tab');
      for(let i=0;i<9&&!await ring.evaluate(s=>s===document.activeElement);i++)await p.keyboard.press('Tab');
      assert(await ring.evaluate(s=>s===document.activeElement));
      await p.keyboard.press('ArrowDown');await at('.pr-zoom').waitFor();await snap('02-키보드확대');
      await p.keyboard.press('Escape');await at('.pr-zoom').waitFor({state:'hidden'});
      await p.keyboard.press('Enter');
    }
    await phase(1,1);assert.equal(await at('.pr-step').count()>0,true);
    await snap('03-행렬');
    if(story) {
      await p.reload();await phase(1,1);
      await tap('이전');await phase(0,1);await tap('다음');await phase(1,1);
      await touch(640,864);
      await at('.pr-zoom').waitFor();await snap('03b-짐');
    }
    if(keys)await p.keyboard.press('Space');else await touch(563,837);
    await phase(2,3);await snap('04-구름');
    assert.equal((await saved()).pillarPhotos,undefined);assert.equal((await saved()).pillarStamps,undefined);
    if(story||small) {
      await tap('휴의 관찰경 열기');await aimLens();
      await tap('사진 찍기');await tap('같은 길 밤에 보기');
      if(story)await waitForAudibleCue(p,19.46);else await quiet();
      await tap('광야로 돌아가기');await at('.pillar-lens').waitFor({state:'detached'});
      if(story)await waitForAudibleCue(p,20);
      await phase(2,3);assert.deepEqual((await saved()).pillarPhotos,[100,null]);
      assert.equal(await at('.pr-print').count(),1);
    }
    if(keys)await p.keyboard.press('Enter');else await touch(540,432);
    await phase(3,7);
    if(story)await waitForAudibleCue(p,19.46);
    await touch(540,432);await at('.pr-zoom').waitFor();
    assert.equal((await saved()).journey.step,'beat-3');
    assert.match(await at('.pr-note').textContent(),/내려/);
    await snap('05-밤');
    if(story||small){
      await slide(true);await phase(3,7);
      await slide(false);
    }else if(keys)await ring.press('Space');else await touch(540,617);
    await phase(4,15);
    if(story) {
      await p.setViewportSize({width:740,height:360});await phase(4,15);
      await snap('07-회전');await p.setViewportSize({width,height});await phase(4,15);
    }
    await snap('08-장막');
    if(keys)await p.keyboard.press('Enter');else await touch(365,802);
    const lens=at('.pillar-lens[open]');
    await lens.waitFor();
    if(story||small) {
      await aimLens();
      await tap('사진 찍기');
      assert.deepEqual((await saved()).pillarPhotos,[100,100]);
      assert.deepEqual((await saved()).pillarStamps,[true,true]);
      await tap('광야로 돌아가기');await lens.waitFor({state:'detached'});
      await phase(4,31);assert.equal(await at('.pr-print').count(),2);await snap('09-두사진');
      await touch(365,802);await btn('세 친구의 밤길').waitFor();
      const scale=p.getByRole('slider',{name:'낮밤 비교선'});
      await aimLens(scale);
      await p.reload();await btn('세 친구의 밤길').waitFor();
      assert.equal(await scale.inputValue(),'52');
      assert.deepEqual((await saved()).journey.pillarView,{at:100,night:true,pair:true,split:52});
      await tap('세 친구의 밤길');await tap('아래로');await tap('포개기');
      await tap('가까운 발자국');await tap('불빛 아래');
      await at('.pt-together').waitFor();await snap('10-밤길');
      assert((await saved()).pillarTrail[0].done);
      await tap('비교선으로');
      if(small)await quiet();
    }else{
      assert.equal((await saved()).pillarStamps,undefined);
      assert.equal((await saved()).pillarPhotos,undefined);
      await tap('같은 길 낮에 보기');
    }
    await tap('광야로 돌아가기');await lens.waitFor({state:'detached'});
    await phase(4,31);assert.equal((await saved()).journey.pillarView,undefined);
    assert(await at('#ex09-fire').isVisible());
    await tap('다음으로 가는 관문');assert.equal(await ring.count(),0);
    assert.equal((await saved()).journey.step,'gate-0');
    if(age===1) {
      await tap('애굽으로 돌아가는 길');assert(await btn('다음 관문').isDisabled());
      await tap('홍해 쪽 광야 길');await tap('다음 관문');await tap('백성 앞을 떠나지 않았어요');await tap('관문 통과');
      await btn('말씀 인장 열기 · 출 13:21-22').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log('통과',size,page,'t'+age,input,story?'음악 신호와 관찰경·두 사진·밤길·카드':small?'무음·사진·밤길·카드':'촬영 생략과 관문');
  } catch(error) {
    console.error(size,errors,(await at('body').innerText()).slice(-450));
    await snap('오류');throw error;
  } finally {await p.close();}
}
(async()=>{
  await fs.mkdir(folder,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    for(const size of process.argv.length>3?process.argv.slice(3):Object.keys(cases)) await play(browser,origin,size);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
