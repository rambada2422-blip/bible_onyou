// 원정 7장 끝과 8장 처음의 대목 선택 보조 검사. 이전 조각 여섯 개·연령·소리만 준비한다.
// node tools/test/third/palace-tour-turns.js <새 결과 폴더> [--before] [--packed]
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const S=require('../campaign/scenes');
const out=path.resolve(process.argv[2]||'dist/check/palace-tour-turns');
const before=process.argv.includes('--before'), packed=process.argv.includes('--packed');

async function play(browser,base,age){
  const width=[320,360,390][age],height=[568,740,844][age];
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const p=await context.newPage(),errors=[],clips=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().includes('/audio/palace/'))clips.push(r.url().split('/').pop());});
  p.setDefaultTimeout(14000);
  const next=S.palaceNext(p), button=name=>S.button(p,name), tap=name=>button(name).tap();
  const mode=p.locator('.palace-mode'), choices=p.locator('.palace-turns button');
  const shot=step=>p.screenshot({path:path.join(out,width+'-'+step+'.jpg'),quality:88});
  const view=name=>p.locator('[data-hail-view="'+name+'"],[data-locust-view="'+name+'"]').waitFor();
  const boundary=async name=>{
    assert.equal(await mode.count(),0,name+' 대목 선택 영역 밖');
    assert.equal(await choices.count(),0);
  };
  const check=async (n,key)=>{
    await p.evaluate(()=>document.fonts.ready);
    const areas=await choices.evaluateAll(list=>list.map(b=>{
      const r=b.getBoundingClientRect();
      return {name:b.innerText.trim().replace(/\s+/g,' '),selected:b.getAttribute('aria-pressed')==='true',
        ok:r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth+1&&
          r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    }));
    const panel=await p.locator(age===0?'.young-line':'.palace-words').innerText();
    const limits=await p.evaluate(()=>{
      const footer=document.querySelector('.palace-foot').getBoundingClientRect().top;
      const words=document.querySelector('.young-line,.palace-words').getBoundingClientRect();
      const main=document.querySelector('.palace-scroll');
      const listen=main.querySelector('.palace-panel .readbtn').getBoundingClientRect().bottom;
      return {footer,bottom:words.bottom,listen,over:main.scrollWidth-main.clientWidth};
    });
    console.log(width,key,JSON.stringify(areas),panel.slice(0,18));
    console.log(width,key,JSON.stringify(limits));
    await shot(key);
    assert.equal(areas.length,3);assert(areas.every(r=>r.ok),'대목 세 개가 모두 보여야 함');
    assert(limits.over<=1,'가로 넘침');
    assert(limits.bottom<=limits.footer+1,'선택한 글이 하단 단추에 가려짐');
    assert(limits.listen<=limits.footer+1,'읽어 줘가 하단 단추에 가려짐');
    assert.deepEqual(areas.map(r=>r.selected),[0,1,2].map(i=>i===n));
    assert.match(panel,[/이번에는|천둥과 우박|가서 너희/,/성에서|어른과 아이/,/우박은 그쳤|모세가 기도하자|남자 어른들/][n]);
    assert.equal(await p.locator('.palace-lines').count(),0);
  };
  async function dialogue(part,views) {
    const first=part===7;
    const endpoint=first?'탐험 기록 받기':'현장으로';
    await view(views[0]);await shot(part+'-01기본');
    if(before) {
      await boundary(part+' 기존');
      for(const item of views.slice(1)) {await S.turn(p);await view(item);}
      return;
    }
    assert.equal(await mode.innerText(),'대목 고르기');
    const original=await next.innerText();
    if(first)await mode.press('Enter');else await mode.tap();
    assert.equal(await next.innerText(),original,'모드를 켜자마자 건너뛰지 않는다');
    await check(0,part+'-02선택열기');
    await choices.nth(1).tap();await view(views[1]);await check(1,part+'-03모세');
    const text=await p.locator('.palace-words').textContent();
    await p.reload();await view(views[1]);await check(1,part+'-04다시진입');
    assert.equal(await p.locator('.palace-words').textContent(),text);
    if(age===0) {
      await p.setViewportSize({width:568,height:320});await check(1,part+'-05가로');
      await p.setViewportSize({width,height});
      await p.locator('.young-full summary').tap();assert(await p.locator('.palace-words').isVisible());
    }
    await button('읽어 줘').tap();
    if(age===1) {
      await button('그만 듣기').waitFor();
      if(!packed)await p.waitForFunction(code=>performance.getEntriesByType('resource').some(r=>r.name.endsWith(code)),first?'07-04.mp3':'08-02.mp3');
      await button('그만 듣기').tap();
    } else assert(await p.locator('[data-read-muted=true]').isVisible());
    await mode.tap();assert.equal(await mode.innerText(),'대목 고르기');
    assert.equal(await choices.count(),0);
    assert.equal(await p.locator('.palace-words').textContent(),text);
    await tap('이전');await view(views[0]);await mode.tap();
    await choices.last().press('Enter');await view(views[2]);await check(2,part+'-06마지막');
    assert((await next.innerText()).includes(endpoint));
    await choices.first().tap();await view(views[0]);
    if(first) {
      await tap('이전');await view('goshen');await boundary('우박 관찰 재진입');
      await S.turn(p);await view(views[0]);
    } else {
      await button('왕 앞의 두 사람 살펴보기').tap();
      await button('닫기').tap();await view('question');
    }
    await choices.last().tap();await view(views[2]);
  }
  try {
    await context.addInitScript(age=>{
      if(sessionStorage.getItem('seeded'))return;
      sessionStorage.setItem('seeded','1');
      const done={blood:true,frogs:true,gnats:true,flies:true,livestock:true,boils:true};
      localStorage.setItem('bo_scene_music_v1',age===1?'on':'off');
      localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:age,sound:age===1,slots:{[age]:{done,note:{},at:'hail',departed:false}}}));
      localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier:'t'+(age+1),char:'choeon',done:{},cards:[],notes:{},routed:false}));
    },age);
    await p.goto(base+'#palace-hail');await view('shelter');await boundary('우박 경고');
    await S.turn(p);await boundary('우박 예상');
    await p.locator('.palace-option').first().tap();await next.tap();await view('field');
    await boundary('우박 밭');
    await next.tap();await view('field');assert(await p.locator('.palace-tour-need').isVisible());
    for (const place of ['field','goshen']){
      await view(place);await tap(age===0?'찾아 줘':'단서 따라가기');await tap('흔적 찍기');await next.tap();
    }
    await dialogue(7,['plea','moses','cleared']);
    await S.turn(p);assert.equal((await S.reward(p,'hail')).first,'true');
    await p.locator('#campaign-next').tap();
    await dialogue(8,['question','company','limit']);
    await S.turn(p);await boundary('메뚜기 예상');
    await p.locator('.palace-option').first().tap();await next.tap();
    if(age===0){
      await view('east');for(let n=0;n<4;n++)await tap('한 칸 따라가기');await next.tap();
    } else {
      await view('field');await tap('날아온 떼');await view('east');
      for(let n=0;n<4;n++)await tap('한 칸 따라가기');
      await tap('지나간 밭');
    }
    await view('field');await next.tap();await view('field');
    assert(await p.locator('.palace-tour-need').isVisible());
    await tap('잎이 사라진 줄기');await next.tap();await view('west');
    for(let n=0;n<4;n++)await tap('한 칸 따라가기');
    await S.turn(p);await view('shore');await boundary('메뚜기 이후');
    await S.turn(p);assert.equal((await S.reward(p,'locusts')).first,'true');
    await p.locator('#campaign-next').tap();await S.chapterTitle(p,'사흘 동안의 어둠');await boundary('흑암 예상');await shot('09-경계');
    if(!before) {
      await p.goto(base+'#palace');
      await button('묶어 읽기').waitFor();await tap('묶어 읽기');
      await button('하나씩 읽기').waitFor();
      await p.goto(base+'#palace-darkness');
      await S.chapterTitle(p,'사흘 동안의 어둠');
      await boundary('원정의 흑암');
      await S.darkness(p);
    }
    console.log(width,'통과',clips);
  }catch(e){
    console.error(p.url(),(await p.locator('body').innerText()).slice(-620));
    await shot('중단');throw e;
  }finally{await context.close();assert.deepEqual(errors,[]);}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const url=(await gameOrigin(browser))+(packed?'/preview.html':'/index.html');
    for(const age of [0,1,2])await play(browser,url,age);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
