// Auxiliary checkpoint tests for the optional scenes in the two actual standalone games.
// The preceding photos and camp are seeded. Nothing sets or skips a sketch observation.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests}=require('../game-server');

const output=path.resolve(process.argv[2]||'dist/check/field-observations');
const clips=[
  ['02','frog-court.v2','frogsOpen','8:5–6 장면 보기',4,.59,.73],
  ['03','dust-yard.v1','dustOpen',null,3,.50,.70],
  ['05','two-pastures.v1','pastureOpen','9:6 장면 보기',5,.80,.26],
  ['06','kiln-lookout.v1','kilnStart',null,4,.75,.18]
];

async function play(browser,[id,save,start,step,seconds,x,y],reduce){
  const age=reduce?2:id==='02'||id==='06'?0:1;
  const viewport=reduce?{width:740,height:360}:{width:360,height:640};
  const video=process.env.SKETCH_RECORD;
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,
    reducedMotion:reduce?'reduce':'no-preference',
    ...(video&&!reduce?{recordVideo:{dir:video,size:viewport}}:{})});
  const remote=watchOfflineRequests(context);
  const venue=id==='06'?'kiln-lookout':'river-quay';
  const key='onyou.'+save+'.'+age;
  const art=id==='02'?'kitchen':id==='03'?'dust-ground':'halter';
  const jpeg='data:image/jpeg;base64,'+(await fs.readFile(path.resolve('web/assets/palace-watch',art+'.jpg'))).toString('base64');
  const checkpoint={started:true,step:id==='02'?'photoResult':id==='06'?'film':'found',
    camp:true,photos:{bowl:jpeg,egypt:jpeg,israel:jpeg},photo:jpeg};
  await context.addInitScript(({key,checkpoint})=>localStorage.setItem(key,JSON.stringify(checkpoint)),{key,checkpoint});
  const p=await openOfflineBundle(context,'dist/'+venue+'.html');
  const errors=[];
  p.setDefaultTimeout(24000);
  p.on('pageerror',e=>errors.push(e.message));
  const prefix=id+(reduce?'-가로-':'-세로-');
  const shot=name=>p.screenshot({path:path.join(output,prefix+name+'.jpg'),quality:90});
  const button=name=>p.getByRole('button',{name,exact:true});
  const dialog=p.locator('dialog.field-sketch'),canvas=dialog.locator('canvas'),status=dialog.getByRole('status');
  const picker=name=>dialog.getByRole('button',{name,exact:true});
  const open=p.locator('[data-observation="'+id+'"]');
  try{
    await p.locator(id==='06'?'[data-age="'+age+'"]':'#age'+age).tap();
    await p.locator('#'+start).tap();
    if(id!=='06')await button('다시 보기').tap();
    if(step)await button(step).tap();
    await open.waitFor();
    const film=p.locator('video:visible');
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).some(v=>v.duration===6&&v.muted&&v.offsetWidth));
    if(reduce){
      assert(await film.evaluate(v=>v.paused&&v.currentTime===0));
    }else{
      await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).some(v=>v.ended));
      assert(await film.isVisible());
      await shot('원본끝');
    }
    if(!reduce)await p.evaluate(()=>{
      // A touch round trip can take hundreds of ms while drawing the first frame.
      // Measure the transition on the same browser clock as the animation.
      let start;
      const observer=new MutationObserver(()=>{
        const play=document.querySelector('.field-sketch[open] footer button');
        if(!play)return;
        if(play.textContent==='멈춤'&&start===undefined)start=performance.now();
        if(play.textContent==='다시 보기'&&start!==undefined){
          window.sketchMillis=performance.now()-start;
          observer.disconnect();
        }
      });
      observer.observe(document.body,{subtree:true,childList:true});
    });
    await open.tap();
    await dialog.waitFor();
    if(reduce){
      assert(await picker('다시 보기').isVisible());
      await canvas.press('ArrowLeft');await canvas.press('Enter');
      await picker('위치 힌트').press('Enter');await canvas.press('Enter');
    }else{
      await p.waitForTimeout(seconds*375);await shot('진행');
      await picker('다시 보기').waitFor();
      const elapsed=await p.evaluate(()=>Math.round(window.sketchMillis));
      console.log(id,'실제 관찰 재생 '+elapsed+'ms / '+seconds+'초');
      assert(elapsed>=seconds*1000-50);
      await shot('끝');
      const box=await canvas.boundingBox();
      const tap=(x,y)=>p.touchscreen.tap(box.x+x*box.width,box.y+y*box.height);
      await tap(.03,.03);assert.doesNotMatch(await status.innerText(),/기록 ·/);
      await tap(x,y);
    }
    assert.match(await status.innerText(),/기록 ·/);
    assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1),
      '그림과 조작 단추가 한 화면에 보여야 한다');
    if(id==='05'){
      const range=dialog.locator('input');
      await range.press('End');assert.match(await status.innerText(),/송아지/);
      await shot('이전');await range.press('Home');assert.match(await status.innerText(),/비어/);
    }
    await shot('발견');
    await picker('다시 보기').tap();
    await p.waitForTimeout(390);
    await picker('멈춤').tap();
    await picker('이어 보기').waitFor();
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    assert(await film.isVisible());assert(await film.evaluate(v=>v.paused));
    await open.tap();await dialog.waitFor();
    assert.match(await status.innerText(),/기록 ·/);
    await picker('돌아가기').tap();await dialog.waitFor({state:'detached'});
    await button(reduce?'장면 건너뛰기':id==='06'?'전망으로':id==='03'?'장면 글 읽기':'돌아가기').tap();
    await open.waitFor({state:'hidden'});
    await shot('이어서');
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
    console.log(prefix,'저장 보조 → 실제 장면 · 원본 유지 · 관찰 · 기록 복구 · 돌아가기 통과');
  }catch(e){
    console.log((await p.locator('body').innerText()).slice(-500));
    await shot('실패');throw e;
  }finally{
    await context.close();
    if(video&&!reduce)console.log(id,'녹화',await p.video().path());
  }
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    for(const reduce of [false,true])for(const clip of clips){
      if(process.env.SKETCH_ONLY&&!process.env.SKETCH_ONLY.includes(clip[0]))continue;
      if(process.env.SKETCH_MODE&&process.env.SKETCH_MODE!==(reduce?'reduced':'normal'))continue;
      await play(browser,clip,reduce);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
