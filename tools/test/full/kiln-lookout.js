// Mission 10, preview through §5.1. Record only observations a mobile player can actually make.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests} = require('../game-server');
const output=path.resolve(process.argv[2] || 'dist/check/kiln-lookout');
const file=path.resolve(process.argv[3] || 'dist/kiln-lookout.html');
const ages=['8~10세','11~14세','15~17세'];
const sites={camp:[-1,2.2],bench:[-4.6,.1],high:[-3.3,-3],lookout:[3.9,-1.9]};
const exactQuestion='모세가 하늘 높이 날려 보낸 것은 무엇일까요? 그림에서 찾아봐요.';
const expectedFilm='81bcf42c43625e34a967d77d181d3ce05c8de00f51c9a55692ba0686753008b3';

async function walk(page, cdp, site, point = null) {
  const [x,z]=point || sites[site];
  const field = page.locator('#kilnField');
  const box = await page.locator('#kilnStick').boundingBox();
  assert(box, '이동 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [center]);
  let state;
  try {
    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (point ? distance<0.25 : state.near===site && distance<0.65) {
        await send('touchMove',[center]);
        return;
      }
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + site + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

async function crossPath(page,cdp){
  const x=Number(await page.locator('#kilnField').getAttribute('data-x'));
  if(x<-2.65)await walk(page,cdp,'천막 바깥길',[-3.7,2.2]);
  await walk(page,cdp,'camp');
  for(const point of [[1.2,1.71],[2.53,.76],[3.36,-.83]]){
    await walk(page,cdp,'좁은 길',point);
  }
}

async function useObservation(page, cdp, drag=false){
  const panel=page.locator('#kilnPanel');
  await panel.locator('.kiln-lens-frame').waitFor();
  const frame=await panel.locator('.kiln-lens-frame').boundingBox();
  const xy=(u,v)=>({x:frame.x+frame.width*u,y:frame.y+frame.height*v});
  const wrong=xy(.18,.21),ash=xy(.73,.83);
  await page.touchscreen.tap(wrong.x,wrong.y);
  assert(await panel.locator('.kiln-lens-frame').isVisible());
  assert.equal(await panel.locator('[data-kiln-photo]:visible').count(),0);
  if(!drag){await page.touchscreen.tap(ash.x,ash.y);return;}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[wrong]});
  try{
    for(let i=1;i<=14;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:wrong.x+(ash.x-wrong.x)*i/14,y:wrong.y+(ash.y-wrong.y)*i/14}]});
    }
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  // The drop itself must work on touch screens which suppress click after dragging.
  await panel.locator('[data-kiln-photo]').first().waitFor({timeout:3000});
}

async function dragBuckle(cdp,buckle,strap){
  const b=await buckle.boundingBox(),track=await strap.boundingBox();
  const from={x:b.x+b.width/2,y:b.y+b.height/2};
  const endX=track.x+track.width-b.width/2-1;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  try{
    for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
      x:from.x+(endX-from.x)*i/12,y:from.y}]});
  }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
}

async function verifyFilm(page){
  const v=page.locator('#kilnField video:visible');
  await v.waitFor();
  await page.waitForFunction(()=>document.querySelector('#kilnField video')?.readyState>=2);
  const info=await v.evaluate(async el=>{
    const bytes=await (await fetch(el.currentSrc)).arrayBuffer();
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return {sha:Array.from(digest,n=>n.toString(16).padStart(2,'0')).join(''),duration:el.duration,
      muted:el.muted,subtitles:el.textTracks.length};
  });
  // The original has only one H.264 video stream. Its binary digest also covers the encoded frames.
  assert.deepEqual(info,{sha:expectedFilm,duration:6,muted:true,subtitles:0});
}

async function play(browser,age,viewport){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,offline:true});
  const otherRequests=watchOfflineRequests(context),errors=[];
  context.on('weberror',e=>errors.push(e.error().message));
  const p=await openOfflineBundle(context,file),cdp=await context.newCDPSession(p);
  p.setDefaultTimeout(30000);
  const field=p.locator('#kilnField'),panel=p.locator('#kilnPanel');
  const tap=id=>p.locator('#'+id).tap(),next=()=>panel.locator('[data-kiln-next]').tap();
  const goal=s=>p.waitForFunction(v=>document.querySelector('#kilnField').dataset.step===v,s);
  const save=()=>p.evaluate(i=>JSON.parse(localStorage.getItem('onyou.kiln-lookout.v1.'+i)),age);
  const shot=name=>p.screenshot({path:path.join(output,name+'.jpg'),quality:88});
  const approach=async site=>{await walk(p,cdp,site);await tap('kilnAct');};
  const restore=async step=>{await p.reload();await tap('kilnStart');await goal(step);};
  const oldKey='onyou.two-pastures.v1.'+age;
  const oldValue=JSON.stringify({step:'family',completed:true,started:true,bonus:age===2,photos:{}});
  const hiddenAnswer=async()=>{
    assert.doesNotMatch(await field.innerText(),/모세가 날린 것은 화덕의 재였어요|여호와께서 명령하신 대로 모세가|두 손에 채워 가지고/);
    assert.equal(await field.locator('[data-kiln-photo]:visible').count(),0);
  };
  try{
    await p.locator('[data-age="'+age+'"]').tap();
    await p.evaluate(([k,v])=>localStorage.setItem(k,v),[oldKey,oldValue]);
    await tap('kilnStart');await goal('intro');await hiddenAnswer();
    assert.match(await panel.innerText(),age===0?/경계 쪽 거점에서 애굽 작업장이 내려다보여요/ : /경계 쪽 거점에서 애굽 작업장 바깥을 살펴봐요/);
    await next();await goal('camp');
    await tap('kilnBag');await hiddenAnswer();await p.keyboard.press('Escape');
    await approach('camp');await next();await goal('lookout');
    assert((await save()).camp);
    if(age!==2){
      await walk(p,cdp,'천막 바깥길',[-3.7,2.2]);
      await approach('bench');
      if(age===0)await dragBuckle(cdp,panel.locator('.kiln-buckle'),panel.locator('.kiln-strap'));
      else await panel.locator('[data-kiln-tighten]').tap();
      assert.equal((await save()).strapped,true);
      await next();
    }
    if(age===0){
      await approach('high');await next();
      assert.equal((await save()).high,true);
      await restore('lookout');
      assert.equal((await save()).strapped,true);
      // Return around the camp's rock, which sits on the direct line from the high overlook.
      for(const point of [[-3.65,-1.45],[-3.58,.65]])await walk(p,cdp,'거점 샛길',point);
    }
    await hiddenAnswer();
    if(age===1)await p.setViewportSize({width:viewport.height,height:viewport.width});
    const observedNote=await p.locator('#kilnNote').evaluateHandle(el=>{
      const sample={wobbled:false};
      const observer=new MutationObserver(()=>{if(el.textContent.includes('가방이 흔들려요'))sample.wobbled=true;});
      observer.observe(el,{childList:true,subtree:true,characterData:true});
      return {sample,observer};
    });
    await crossPath(p,cdp);await approach('lookout');await goal('film');
    const wobbled=await observedNote.evaluate(({sample,observer})=>{observer.disconnect();return sample.wobbled;});
    assert.equal(wobbled,age===2,'바위 사이에서 고정띠를 매지 않은 탐험대만 가방 흔들림을 경험');
    await verifyFilm(p);
    if(age===1)await p.setViewportSize(viewport);
    // One full natural ending, others exercise the accessible skip control.
    if(age!==0)await next();
    await goal('after');
    assert.doesNotMatch(await field.innerText(),/모세가 날린 것은 화덕의 재였어요/);
    if(age===2)await shot('01-작업장전망');
    await p.waitForFunction(()=>!document.querySelector('#kilnAct').disabled,null,{timeout:60000});
    await tap('kilnAct');
    await panel.locator('.kiln-lens-frame').waitFor();
    if(age===2)await shot('02-재더미관측틀');
    if(age===1){
      await panel.getByRole('button',{name:'바닥으로 조준'}).tap();
      assert.equal(await panel.locator('[data-kiln-photo]').count(),0);
      await panel.getByRole('button',{name:'이 자리 기록'}).tap();
    }else await useObservation(p,cdp,age===2);
    await goal('photos');
    const initialPrompt = await panel.innerText();
    assert(initialPrompt.includes(exactQuestion));
    assert.doesNotMatch(initialPrompt,/개구리는 둘째 재앙|지팡이는 첫째 재앙/);
    assert(!(await save()).answer, '관측틀에서 놓은 손이 사진을 고르면 안 됨');
    const cards=panel.locator('[data-kiln-photo]');
    assert.equal(await cards.count(),3);
    const originalOrder=await cards.evaluateAll(els=>els.map(b=>b.dataset.kilnPhoto));
    const choices=[...originalOrder].sort();
    assert.deepEqual(choices,['ash','frog','staff']);
    const seenPictures=[];
    for(const name of choices){
      const graphic=panel.locator('[data-kiln-photo="'+name+'"] img');
      seenPictures.push(await graphic.evaluate(async im=>{
        await im.decode();
        if(im.naturalWidth<64||im.naturalHeight<40)throw Error('그림 해상도가 부족합니다.');
        const c=document.createElement('canvas');c.width=16;c.height=10;
        const g=c.getContext('2d');g.drawImage(im,0,0,16,10);
        return Array.from(g.getImageData(0,0,16,10).data).join(',');
      }));
    }
    assert.equal(new Set(seenPictures).size,3);
    if (age === 0 || age === 2) {
      await shot('02-그림고르기-' + age);
      const compact = age === 0 ? {width:320,height:568} : {width:480,height:265};
      await p.setViewportSize(compact);
      const visibleControls = panel.locator('button:visible');
      for (const control of await visibleControls.all()) {
        const bounds = await control.boundingBox();
        assert(bounds && bounds.x >= 0 && bounds.y >= 0 &&
          bounds.x + bounds.width <= compact.width + 1 &&
          bounds.y + bounds.height <= compact.height + 1,
        '작은 화면에서도 세 사진과 단서·재생 단추가 모두 보여야 함');
      }
      await shot('03-작은화면-' + compact.width);
      await p.setViewportSize(viewport);
    }
    for(const [id,re] of [['frog',/개구리는 둘째 재앙 때 물에서 올라왔어요/],
      ['staff',/지팡이는 첫째 재앙 때 강을 칠 때 들었어요/]]){
      await panel.locator('[data-kiln-photo="'+id+'"]').tap();
      assert.match(await panel.innerText(),re);
      assert(!(await save()).answer);
    }
    await restore('photos');
    assert.deepEqual(await cards.evaluateAll(els=>els.map(b=>b.dataset.kilnPhoto)),originalOrder);
    await panel.locator('[data-kiln-photo="ash"]').tap();await goal('found');
    assert.match(await panel.innerText(),age===0?/모세가 날린 것은 화덕의 재였어요/ : /풀무의 재/);
    if(age===0)assert.match(await panel.innerText(),/사람과 짐승에게 아픈 종기가 생겼어요/);
    assert((await save()).answer);
    await restore('found');await next();await goal('end');
    assert.match(await panel.innerText(),/탐사 구간 마침/);
    await restore('end');
    assert.equal((await save()).strapped,age!==2);
    assert.equal(await p.evaluate(k=>localStorage.getItem(k),oldKey),oldValue,'09 기록과 보상이 그대로여야 함');
    assert.deepEqual(errors,[]);assert.deepEqual(otherRequests,[]);
    console.log(ages[age],viewport.width+'×'+viewport.height,'거점·영상·그림·복원 통과');
  }catch(e){await shot('실패-'+age).catch(()=>{});throw e;}finally{await context.close();}
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    for(const [i,viewport] of [{width:360,height:640},{width:390,height:844},{width:844,height:390}].entries())
      await play(browser,i,viewport);
    console.log('10 작업장 바깥 · 5.1 시연 구간 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
