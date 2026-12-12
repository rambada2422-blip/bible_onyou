// 시내산의 원래 렌즈에서 8초 관찰로 들어간다. 시작 저장, 사진 좌표, 시계는 주입하지 않는다.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter}=require('../scene-music');
const out=process.argv[2],record=process.env.SINAI_RECORD;
async function exercise(b,home,[tier,width,height]){
  const full=width===390,keyboard=width===1024,reduced=width===320,viewport={width,height};
  const ctx=await b.newContext({viewport,hasTouch:true,isMobile:!keyboard,reducedMotion:reduced?'reduce':'no-preference',
    ...(full&&record?{recordVideo:{dir:record,size:viewport}}:{})});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(24000);p.setDefaultNavigationTimeout(60000);p.on('pageerror',e=>errors.push(e.message));
  await attachScoreMeter(p);
  const q=s=>p.locator(s),by=name=>p.getByRole('button',{name,exact:true});
  const press=n=>keyboard?n.press('Enter'):n.tap(),tap=name=>press(by(name));
  const board=q('.sf-board'),dialog=q('.sf-story-window'),art=q('.sf-film-art canvas'),open=q('.sf-story-open');
  const thumb=q('.sf-film-return .sf-crop'),seek=dialog.getByRole('slider');
  const ready=()=>art.waitFor(),closed=()=>dialog.waitFor({state:'detached'});
  const wait=()=>q('.sf-silent-story[data-playing=false]').waitFor();
  const quiet=()=>p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
  const audible=()=>p.waitForFunction(()=>readScore().some(s=>!s.ended&&s.state==='running'&&s.peak>.001));
  const remember=()=>p.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('bo_demo_v1')).wilderness;
    const {ridgeStory,...stable}=s.stops[s.stageIds.indexOf('sinai')];
    return {stable,story:ridgeStory,earned:s.earned};
  });
  const finder=()=>q('.sf-reticle').evaluate(n=>[n.style.left,n.style.top]);
  async function focusAt(x,y){
    await board.scrollIntoViewIfNeeded();
    const r=await board.boundingBox();
    await p.touchscreen.tap(r.x+x*r.width,r.y+y*r.height);
  }
  async function shot(name){
    const data=await p.evaluate(()=>{
      const modal=document.querySelector('.sf-story-window');
      const target=modal||document.querySelector('.sf-scroll');
      const cut=modal?[...modal.querySelectorAll('button,input,p')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.y<0||r.x<0||r.bottom>innerHeight+.5||r.right>innerWidth+.5||
          b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||
          b.tagName==='BUTTON'&&(r.width<43||r.height<43||
            document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==b);
      }).map(n=>n.innerText):[];
      return {cut,x:target.scrollWidth-target.clientWidth,y:target.scrollHeight-target.clientHeight,
        time:modal?.querySelector('input').value,music:readScore().filter(s=>!s.ended&&s.state==='running').length};
    });
    console.log(width,name,JSON.stringify(data));
    if(out)await p.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:94});
    assert.equal(data.x,0);assert.deepEqual(data.cut,[]);
    if(data.time!==undefined){assert.equal(data.y,0);assert.equal(data.music,0);}
  }
  async function expectBack(before,position){
    await closed();
    assert.deepEqual(await finder(),position);
    const after=await remember();
    assert.deepEqual(after.stable,before.stable);assert.deepEqual(after.earned,before.earned);
    const visible=await board.evaluate(n=>{
      const area=n.closest('.sf-scroll').getBoundingClientRect(),r=n.getBoundingClientRect();
      return {focused:document.activeElement===n,visible:r.top>=area.top-1&&r.bottom<=area.bottom+1};
    });
    assert(visible.focused&&visible.visible,'직전 촬영 화면과 초점으로 복귀');
    return after;
  }
  try{
    await p.goto(home+'#pillar');await q('.tier').nth(tier).tap();await tap('출발 준비 완료');
    await p.goto(home+'#sinai');await board.waitFor();assert.equal(await open.count(),0);
    await focusAt(.14,.61);await tap('사진 찍기');
    for(let i=0;i<7;i++)await tap('필름 왼쪽');
    await tap('관측창 고정');await board.waitFor();await open.waitFor();
    if(full)await audible();
    else if(await by('음악 끄기').isVisible())await tap('음악 끄기');
    await tap('장막을 친 때');assert.equal(await open.count(),0);
    await tap('구름이 덮인 때');await focusAt(.49,.19);
    if(full){await audible();await p.waitForFunction(()=>readScore().filter(s=>!s.ended&&s.state==='running').length===1);}
    const before=await remember(),position=await finder();
    const crop=await q('.sf-lens-preview .sf-crop').evaluate(n=>n.style.backgroundPosition);
    await shot('01-산마루');
    if(full){
      await p.evaluate(()=>{
        const m=window.filmMeasure={frames:0,maxGap:0,previous:-1};
        const trace=new MutationObserver(()=>{
          const n=document.querySelector('.sf-silent-story');
          if(!n)return;
          m.opened??=performance.now();
          if(n.dataset.playing!=='true')return;
          trace.disconnect();
          m.start=m.last=performance.now();
          const v=n.querySelector('input'),board=document.querySelector('.sf-board');
          function poll(){
            const t=performance.now();
            if(+v.value!==m.previous){
              m.maxGap=Math.max(m.maxGap,t-m.last);m.last=t;m.previous=+v.value;m.frames++;
            }
            if(n.isConnected)requestAnimationFrame(poll);
            else{
              m.startup=m.start-m.opened;m.played=m.last-m.start;m.returned=t-m.start;
              m.focused=board===document.activeElement;
            }
          }
          poll();
        });
        trace.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-playing']});
      });
      await press(open);await ready();await quiet();
      assert.equal(await thumb.evaluate(n=>n.style.backgroundPosition),crop);
      await p.waitForFunction(()=>filmMeasure.returned>0);
      const m=await p.evaluate(()=>filmMeasure);
      console.log('원속 8초',JSON.stringify(m));
      assert(m.played>=7950&&m.returned<11000&&m.frames>25&&m.focused);
      assert((await expectBack(before,position)).story.ended);await audible();await shot('02-촬영복귀');
    }else{
      await press(open);await dialog.waitFor();await p.keyboard.press('Escape');
      await expectBack(before,position);
    }
    await press(open);await ready();await quiet();
    if(reduced){
      await wait();const t=await seek.inputValue();
      await p.waitForTimeout(320);assert.equal(await seek.inputValue(),t);await shot('03-동작줄이기');
    }
    await tap('구름 장면에서 멈추기');await wait();await shot('04-구름');
    await tap('백성 장면에서 멈추기');await shot('05-백성');
    await tap('이어 보기');await p.waitForTimeout(530);await tap('잠깐 멈춤');
    const t=+await seek.inputValue();assert(t>310&&t<800);
    await p.waitForTimeout(240);assert.equal(+await seek.inputValue(),t);
    await seek.press('Home');await seek.press('ArrowRight');assert.equal(await seek.inputValue(),'1');
    const r=await seek.boundingBox();await p.touchscreen.tap(r.x+r.width*.60,r.y+r.height*.5);
    assert(+await seek.inputValue()>440&&+await seek.inputValue()<515);
    await shot('06-걸음');
    await tap('이어 보기');await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await wait();
    await tap('발자국 장면에서 멈추기');await shot('07-발자국');
    await tap('촬영으로');
    const saved=await expectBack(before,position);
    assert.deepEqual(saved.story.looked,[true,true,true]);
    await p.reload();await open.waitFor();assert.deepEqual(await finder(),position);
    await press(open);await ready();await wait();assert.equal(await seek.inputValue(),'648');
    await shot('08-복원');
    await tap('이어 보기');await tap('건너뛰기');await expectBack(before,position);
    for(let i=0;i<2;i++){
      await press(open);await dialog.waitFor();await p.keyboard.press('Escape');await expectBack(before,position);
    }
    await tap('사진 찍기');assert.equal((await remember()).stable.crowdPhoto,undefined);
    await focusAt(tier===0 ? .54 : .84,.68);
    const selected=(await remember()).stable.finder;
    await press(open);await ready();await tap('구름 장면에서 멈추기');await tap('촬영으로');await closed();
    await board.press('Enter');await by('멀리 선 백성 사진 붙이기').waitFor();
    assert.deepEqual((await remember()).stable.crowdPhoto,selected);
    await shot('09-촬영후');
    await press(open);await ready();await tap('두 사진으로');await closed();
    const within=await q('.sf-pick').evaluateAll(picks=>picks.map(b=>{
      const r=b.getBoundingClientRect(),area=b.closest('.sf-scroll').getBoundingClientRect();
      return {focused:b===document.activeElement,visible:r.top>=area.top-1&&r.bottom<=area.bottom+1,
        center:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.sf-pick')===b};
    }));
    console.log(width,'두 사진 복귀',JSON.stringify(within));await shot('09b-두사진복귀');
    assert.deepEqual(within,[{focused:true,visible:true,center:true},{focused:false,visible:true,center:true}]);
    await p.keyboard.press('Tab');assert(await q('.sf-pick').last().evaluate(n=>n===document.activeElement));
    await p.keyboard.press('Enter');
    await q('.sf-pairs').waitFor({state:'attached'});
    await press(open);await ready();await tap('관찰 기록으로');await closed();
    assert(await q('.sf-panel .sf-task-title').evaluate(n=>n===document.activeElement));
    await shot('09c-기록복귀');
    await q('.sf-pairs summary').tap();await q('.sf-pair-overlay').waitFor();
    await focusAt(.56,.65);await tap('이 자리 사진 남기기');
    const paired=await remember();
    await press(open);await ready();await tap('사진 겹치기로');await closed();
    assert.deepEqual((await remember()).stable,paired.stable);
    await q('.sf-pair-overlay').waitFor();await shot('10-겹치기복귀');
    assert.deepEqual(errors,[]);console.log(width,'완료');
  }catch(e){
    console.error(errors,(await p.locator('body').innerText()).slice(-370));
    if(out)await p.screenshot({path:path.join(out,width+'-중단.jpg')});throw e;
  }finally{
    await ctx.close();
    if(p.video())console.log('원속 녹화',await p.video().path());
  }
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const home=process.env.SINAI_ORIGIN?process.env.SINAI_ORIGIN.replace(/\/$/,'')+'/preview.html':(await gameOrigin(b))+(process.env.BUNDLE?'/preview.html':'/index.html');
    for(const row of [[0,390,844],[1,320,568],[2,568,320],[2,1024,720]]){
      if(!process.env.SINAI_WIDTH||row[1]===+process.env.SINAI_WIDTH)await exercise(b,home,row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
