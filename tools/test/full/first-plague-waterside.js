// 첫째 재앙의 두 입구 × 세 나이: 물가 끝에서 세 인물이 멈추고, 물가에서 손으로 하는 두 기록(출 7:21)이 남는지 확인한다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick}=require('../mobile-stick');
const out=path.resolve(process.argv[2] || 'dist/check/first-plague-waterside');
const tiers=[['young','8~10세'],['middle','11~13세'],['older','14~19세']];
const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1};
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));

// 꾹 누르기: 손가락을 0.9초 대고 뗀다.
async function hold(p,locator){
  const r=await locator.boundingBox();assert(r,'꾹 누르기 단추가 보여야 한다');
  const cdp=await p.context().newCDPSession(p);
  const at={x:r.x+r.width/2,y:r.y+r.height/2,id:7};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at]});
  await p.waitForTimeout(900);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await cdp.detach();
}
// 짧게 누르면 기록하지 않는다.
async function tapShort(p,locator){
  const r=await locator.boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const at={x:r.x+r.width/2,y:r.y+r.height/2,id:8};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at]});
  await p.waitForTimeout(120);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await cdp.detach();
}

// 나이별 뒷단계: 8~10세는 없음, 11~13세는 7:21 낱말 잇기, 14~19세는 장절 찾기.
async function finishStep(p,tier,kind,choose){
  if(tier==='middle'){
    const wrong=kind==='fish'?'그 물에서는 악취가 나니':'하수의 고기가 죽고';
    await choose(wrong);await choose('다시 고르기');
    await choose(kind==='fish'?'하수의 고기가 죽고':'그 물에서는 악취가 나니');
  }else if(tier==='older'){
    const wrong=kind==='fish'?'7:20':'7:24';
    await choose('출 '+wrong+' 펴기');await choose('이 절을 붙이기');await choose('다른 절 펴기');
    await choose('출 7:21 펴기');await choose('이 절을 붙이기');
  }
}

async function riverbank(browser,origin,[tier,label]){
  const p=await browser.newPage(phone);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  await p.addInitScript(()=>{
    window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(frame){borderProbe.frame=frame;options.onFrame(frame);}});
      }}});
    }});
  });
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')));
  const choose=name=>p.locator('#gs-panel').getByRole('button',{name,exact:true}).tap();
  await p.goto(origin+'/goshen.html?mission=riverbank');
  await button(p,label).tap();
  await p.waitForFunction(()=>window.borderProbe.frame);
  const stick=await joystick(p);
  // 강물 쪽으로 계속 민다. 물가 끝에서 멈추고 발밑 고리가 번져야 한다.
  await stick.steer(-1,-.15);await p.waitForTimeout(1300);
  await stick.steer(0,-1);
  let edgeSeen=false,last=null,still=0;
  for(let i=0;i<60 && still<6;i++){
    await p.waitForTimeout(120);
    const f=await p.evaluate(()=>borderProbe.frame);
    edgeSeen=edgeSeen||f.edge;
    if(last && Math.abs(f.z-last.z)<.002)still++;else still=0;
    last=f;
  }
  const pushing=await p.evaluate(()=>{
    const f=borderProbe.frame;
    return {f,shore:f.party.map(([x,z])=>z-RiverScenery.shore(x)),allowed:f.party.map(([x,z])=>RiverScenery.allows(x,z))};
  });
  if(tier==='older')await p.screenshot({path:path.join(out,'riverbank-edge-pushing.png')});
  await stick.release();await frames(p);await p.waitForTimeout(200);
  const f=await p.evaluate(()=>borderProbe.frame);
  assert(edgeSeen,'물가 끝에서 밀면 발밑 고리(edge)가 보여야 한다');
  for(const [i,gap] of pushing.shore.entries())assert(gap>.5,'인물 '+i+'이 강물 쪽 젖은 띠 안으로 들어감 · '+gap.toFixed(2));
  assert(pushing.allowed.every(Boolean),'세 인물 모두 걸을 수 있는 땅에 있어야 한다');
  assert.equal(f.near,'water','물가 끝에서 물가 관찰 자리여야 한다');
  const action=p.locator('#gs-action');
  assert.equal(await action.isDisabled(),false,'물가에서 행동 단추가 켜져야 한다');
  assert.equal(await action.innerText(),'물가 살피기');
  if(tier==='older')await p.screenshot({path:path.join(out,'riverbank-edge-action.png')});
  await action.tap();
  await p.getByRole('heading',{name:'붉은 물가에서'}).waitFor();
  const offered=await p.locator('#gs-panel .gs-choices button').allInnerTexts();
  assert(offered.includes('사진 찍어 물고기 짚기') && offered.includes('코 가까이 대 보기'),'물가에서 할 일이 두 가지 이상 · '+offered);
  // ① 사진에서 물고기 짚기
  await choose('사진 찍어 물고기 짚기');
  const shot=(await saved()).water.shot;
  assert(shot.image.startsWith('data:image/jpeg') && shot.outline.length>4);
  const pick=button(p,'내 사진에서 물 위의 물고기 짚기');
  const box=await pick.boundingBox();
  await pick.tap({position:{x:3,y:box.height-3}});
  await p.getByText('다시 살펴봐요. 물 위에 하얀 물고기가 떠 있어요.').waitFor();
  assert.equal((await saved()).water.fish,false,'빈 곳을 짚으면 기록하지 않는다');
  const cx=shot.outline.reduce((s,v)=>s+v[0],0)/shot.outline.length,cy=shot.outline.reduce((s,v)=>s+v[1],0)/shot.outline.length;
  const r=await pick.locator('img').boundingBox(),b=await pick.boundingBox();
  await pick.tap({position:{x:r.x-b.x+r.width*cx,y:r.y-b.y+r.height*cy}});
  await finishStep(p,tier,'fish',choose);
  await p.getByRole('heading',{name:'물 위의 물고기'}).waitFor();
  assert.match(await p.locator('#gs-panel').innerText(),/7:21/);
  if(tier==='young')await p.screenshot({path:path.join(out,'riverbank-fish-note-young.png')});
  let s=await saved();
  assert.equal(s.water.fish,true);assert(s.seen.includes('river'),'물고기 기록은 강물 관찰로도 남는다');
  await choose('물가 기록으로');
  // ② 꾹 눌러 냄새 맡기
  await choose('코 가까이 대 보기');
  const holdButton=button(p,'꾹 누르기 · 냄새 맡기');
  await tapShort(p,holdButton);
  await p.getByText('조금 더 길게 눌러요.').waitFor();
  assert.equal((await saved()).water.smell,false,'짧게 누르면 기록하지 않는다');
  await hold(p,holdButton);
  await p.waitForFunction(()=>borderProbe.frame.gesture);
  assert.match(await p.locator('#gs-feedback').innerText(),/최온이 코를 막고/);
  if(tier==='middle')await p.screenshot({path:path.join(out,'riverbank-smell-gesture.png')});
  await finishStep(p,tier,'smell',choose);
  await p.getByRole('heading',{name:'마실 수 없는 물'}).waitFor();
  s=await saved();assert.equal(s.water.smell,true);
  await choose('물가 기록으로');
  assert.match(await p.locator('#gs-panel').innerText(),/물가 기록 2\/2[\s\S]*출 7:24/);
  // 새로고침 뒤에도 수첩에 두 기록과 장절이 남는다.
  await p.reload();await p.waitForFunction(()=>window.borderProbe.frame);
  await p.locator('#gs-notes').tap();
  const notes=await p.locator('#gs-panel').innerText();
  assert.match(notes,/죽은 물고기 \(출 7:21\)/);assert.match(notes,/마실 수 없는 물 \(출 7:21\)/);
  assert.equal(await p.locator('#gs-panel .gs-photo').getAttribute('src'),shot.image);
  await choose('물가 기록 · 출 7:21');
  assert.match(await p.locator('#gs-panel').innerText(),/하수의 고기가 죽고/);
  if(tier==='older')await p.screenshot({path:path.join(out,'riverbank-notes-after-reload.png')});
  await stick.dispose();
  assert.deepEqual(errors,[]);
  await p.close();
}

async function quayWaterside(browser,origin,[tier,label]){
  const ctx=await browser.newContext(phone);
  const p=await ctx.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  const age=tiers.findIndex(t=>t[0]===tier);
  const state=()=>p.locator('#world').evaluate(el=>({...el.dataset}));
  const slot=()=>p.evaluate(a=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).slots[a],age);
  const choose=name=>p.locator('#panel').getByRole('button',{name,exact:true}).tap();
  await p.goto(origin+'/river-quay.html');
  await button(p,label).tap();await p.locator('#enter').tap();await choose('현장으로');
  const cdp=await ctx.newCDPSession(p);
  const r=await p.locator('#stick').boundingBox(),c={x:r.x+r.width/2,y:r.y+r.height/2},R=r.width*.38;
  const touch=(type,dx=0,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:c.x+dx*R,y:c.y+dy*R,id:1}]});
  // 부두와 왕궁 길 사이의 물가로: 오른쪽 위로 걸은 뒤 강물 쪽으로 계속 민다.
  await touch('touchStart');await touch('touchMove',1,-.5);
  for(let i=0;i<80;i++){await p.waitForTimeout(60);if(Number((await state()).x)>-4.6)break;}
  await touch('touchMove',0,-1);
  let edgeSeen=false;
  for(let i=0;i<30;i++){await p.waitForTimeout(80);const d=await state();edgeSeen=edgeSeen||d.edge==='true';}
  const pushing=await state();
  if(tier==='older')await p.screenshot({path:path.join(out,'quay-edge-pushing.png')});
  await touch('touchEnd');await p.waitForTimeout(250);
  assert(edgeSeen,'부두 물가 끝에서 밀면 발밑 고리가 보여야 한다');
  for(const [x,z] of JSON.parse(pushing.party))assert(z>-3.2,'인물이 돌 부두 끝(-3.53) 너머 강물 쪽에 섬 · '+x+','+z);
  const d=await state();
  assert.equal(d.near,'water','물가 끝에서 물가 자리여야 한다 · '+JSON.stringify(d));
  assert.equal(await p.locator('#act').innerText(),'물가');
  assert.equal(await p.locator('#act').isDisabled(),false);
  await p.locator('#act').tap();
  assert.equal(await p.locator('#panel-name').innerText(),'붉은 물가에서');
  const offered=await p.locator('#choices button').allInnerTexts();
  assert(offered.includes('물고기 짚기')&&offered.includes('코 가까이 대 보기'),'물가에서 할 일이 두 가지 이상 · '+offered);
  // ① 화면의 물 위에서 물고기 짚기
  await choose('물고기 짚기');
  await p.waitForFunction(()=>document.getElementById('world').dataset.fishing==='true');
  const canvas=await p.locator('#view').boundingBox();
  const empty=await p.evaluate(({w,h})=>{
    const all=window.__quayFish.all();
    return [[.5,.2],[.3,.25],[.75,.3],[.5,.33]].map(([a,b])=>[w*a,h*b]).find(([x,y])=>all.every(([fx,fy])=>Math.hypot(fx-x,fy-y)>90));
  },{w:canvas.width,h:canvas.height});
  await p.touchscreen.tap(canvas.x+empty[0],canvas.y+empty[1]);
  await p.getByText('다시 살펴봐요. 물 위에 하얀 물고기가 떠 있어요.').waitFor();
  assert.equal((await slot()).waterFish,false,'빈 물을 짚으면 기록하지 않는다');
  const fish=await p.evaluate(()=>{
    // 화면에 그려진 물고기 한 마리의 위치를 3D 좌표에서 구한다 (게임과 같은 카메라).
    return window.__quayFish?.();
  });
  assert(fish,'화면 안에 물고기가 보여야 한다');
  await p.touchscreen.tap(fish[0],fish[1]);
  await finishStep(p,tier,'fish',choose);
  await p.locator('#panel-name').getByText('물 위의 물고기').waitFor();
  assert.match(await p.locator('#panel').innerText(),/7:21/);
  assert.equal((await slot()).waterFish,true);
  await choose('물가 기록으로');
  // ② 꾹 눌러 냄새 맡기
  await choose('코 가까이 대 보기');
  const holdButton=p.locator('#content').getByRole('button',{name:'꾹 누르기 · 냄새 맡기'});
  await tapShort(p,holdButton);
  await p.getByText('조금 더 길게 눌러요.').waitFor();
  assert.equal((await slot()).waterSmell,false,'짧게 누르면 기록하지 않는다');
  await hold(p,holdButton);
  await p.waitForFunction(()=>document.getElementById('world').dataset.gesture==='true');
  assert.match(await p.locator('#message').innerText(),/최온이 코를 막고/);
  if(tier==='middle')await p.screenshot({path:path.join(out,'quay-smell-gesture.png')});
  await finishStep(p,tier,'smell',choose);
  await p.locator('#panel-name').getByText('마실 수 없는 물').waitFor();
  assert.equal((await slot()).waterSmell,true);
  await choose('물가 기록으로');
  assert.match(await p.locator('#panel').innerText(),/물가 기록 2\/2[\s\S]*출 7:24/);
  await choose('현장으로');
  // 새로고침 뒤 퀘스트 수첩에 두 기록이 남는다.
  await p.reload();await p.locator('#enter').tap();
  await p.locator('#quest').tap();
  const notes=await p.locator('#panel').innerText();
  assert.match(notes,/죽은 물고기 \(출 7:21\)/);assert.match(notes,/마실 수 없는 물 \(출 7:21\)/);
  if(tier==='older')await p.screenshot({path:path.join(out,'quay-notes-after-reload.png')});
  assert.deepEqual(errors,[]);
  await ctx.close();
}
globalThis.quayWaterside=quayWaterside;

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    if(!process.env.ONLY_QUAY)for(const tier of tiers){
      await riverbank(browser,origin,tier);
      console.log('강기슭 물가 '+tier[1]+' 통과');
    }
    if(globalThis.quayWaterside)for(const tier of tiers){
      await globalThis.quayWaterside(browser,origin,tier);
      console.log('부두 물가 '+tier[1]+' 통과');
    }
  }finally{await browser.close();}
  console.log('no errors');
})().catch(error=>{console.error(error);process.exit(1);});
