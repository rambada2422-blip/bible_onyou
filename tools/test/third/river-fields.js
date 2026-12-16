// 사진을 찍고 전후를 견주는 실제 화면 입력 검사. 진행 정보를 쓰거나 정답·시계·좌표를 조작하지 않는다.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {watchGoshenFrames,walk,button}=require('../campaign/scenes');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/third-fields');
const record=process.argv[3]&&process.argv[3]!=='-'?path.resolve(process.argv[3]):null;
const tasks=process.argv.slice(4);
const errors=[];
const viewport={width:390,height:844};
const tap=(p,sel)=>p.locator(sel).tap();
const press=(p,name)=>button(p,name).tap();
const head=(p,prefix,stage)=>p.locator('#'+prefix+'Field[data-stage="'+stage+'"]').waitFor();
async function shot(p,name){
  await p.waitForTimeout(250);
  await p.screenshot({path:path.join(out,name+'.jpg'),quality:91});
  console.log(name);
}
async function start(p,o,hash,open,tag){
  await p.goto(o+'/river-quay.html?tier=young&sound=off#'+hash);
  await tap(p,'#'+open);
  await tap(p,'[data-'+tag+'-next]');
  console.log(hash,await p.locator('#'+tag+'Field').getAttribute('data-renderer'));
  await shot(p,hash);
  const cdp=await p.context().newCDPSession(p);
  return (x,z,site)=>walk(p,cdp,{field:'#'+tag+'Field',stick:'#'+tag+'Stick'},x,z,site);
}
async function frog(p,o){
  const move=await start(p,o,'frogs','frogsOpen','frog');
  const field=p.locator('#frogField'),next=()=>tap(p,'[data-frog-next]');
  const x=()=>field.getAttribute('data-x').then(Number);
  // 두 친구를 직접 짚어 가방과 수첩을 열고 각각 현장으로 복귀한다.
  await p.touchscreen.tap(161,451);
  await p.locator('#frogTitle').filter({hasText:'다음 단서'}).waitFor();
  await shot(p,'frog-companion');await next();
  await p.touchscreen.tap(127,449);
  await p.locator('#frogTag').filter({hasText:'휴의 수첩'}).waitFor();await next();
  // 운하 끝의 개구리 자리를 직접 누른다.
  await p.touchscreen.tap(260,217);
  await p.locator('#frogNote').filter({hasText:'운하'}).waitFor();
  await shot(p,'frog-canal');
  const from=await x();
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(4200);
  await p.keyboard.up('ArrowRight');
  const to=await x();
  console.log('→ 4.2초',from,'→',to);assert(to>from+.25);
  await shot(p,'frog-arrow');
  await move(5.4,-1.5,'bowl');
  await p.keyboard.press('e');await head(p,'frog','photo');
  await tap(p,'#frogShutter[data-window="closed"]');
  await p.locator('#frogPace[aria-pressed=true]').waitFor();
  await shot(p,'frog-lens');
  const shutter=p.locator('#frogShutter');
  for(let t=0;t<5&&await shutter.isVisible();t++){
    await p.locator('#frogShutter[data-window="open"]').waitFor();
    await p.keyboard.press('e');
  }
  await head(p,'frog','photoResult');
  const first=await p.locator('.frog-shot img').getAttribute('src');
  assert(first.startsWith('data:image/jpeg'));
  await press(p,'다시 보기');await press(p,'8:5–6 장면 보기');
  await shot(p,'frog-film');
  await p.waitForFunction(()=>document.querySelector('#frogPanel video')?.ended);
  await p.waitForTimeout(1000);
  assert(await p.locator('#frogPanel video').isVisible());
  assert(await p.locator('#frogPanel video').evaluate(v=>v.muted));
  assert.equal(await p.locator('#frogTitle').innerText(),'애굽 땅을 덮은 개구리');
  await shot(p,'frog-film-end');
  await tap(p,'[data-film-restart]');
  await p.waitForFunction(()=>{const v=document.querySelector('#frogPanel video');return v&&!v.paused&&v.currentTime>0;});
  await next();await next();await next();
  await head(p,'frog','quiet');
  await move(5.4,-1.5,'bowl');await tap(p,'#frogAct');
  const later=p.locator('img.frog-empty');
  const second=await later.getAttribute('src');assert.notEqual(first,second);
  await shot(p,'frog-after');
  await press(p,'처음 찍은 사진 보기');assert.equal(await later.getAttribute('src'),first);
  await shot(p,'frog-before');
  await press(p,'다시 찍은 사진 보기');assert.equal(await later.getAttribute('src'),second);
}
// 브라우저의 강제 초점 유지를 끈 뒤 같은 창의 다른 탭으로 옮겨 실제 초점 상실을 확인한다.
async function witness(p,id,buttonSelector){
  const act=p.locator('#'+id+'Act'),progress=p.locator('#'+id+'Hud progress');
  const elapsed=()=>progress.evaluate(el=>el.value);
  // 소프트웨어 3D에서는 화면 조회 한 번이 초 단위다. 먼저 전환을 준비한다.
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
  const begin=Date.now();
  await tap(p,buttonSelector);
  const other=await p.context().newPage();
  await other.bringToFront();
  await p.waitForFunction(()=>document.hidden||!document.hasFocus(),null,{timeout:3500,polling:80});
  const state=await p.evaluate(()=>({hidden:document.hidden,focused:document.hasFocus()}));
  console.log(id,'새 탭 전환',state);
  assert(state.hidden||!state.focused);
  await head(p,id,'witness');
  const paused=await elapsed();
  console.log(id,'정지 시각',paused);
  assert(paused<5.6,'다른 탭으로 옮기기 전에 관찰이 끝났음');
  assert(await act.isDisabled());
  await p.waitForTimeout(6200);
  assert.equal(await elapsed(),paused);
  await p.bringToFront();
  const blank=other.video();
  await other.close();
  if(blank)await fs.rename(await blank.path(),path.join(record,id+'-switched-tab.webm'));
  await cdp.detach();
  await button(p,'계속 탐험').waitFor();
  await shot(p,id+'-background');
  await press(p,'계속 탐험');assert(await act.isDisabled());
  console.log(id,'정지 전과 복귀 직후',paused,await elapsed());
  await shot(p,id+'-watch');
  await p.locator('#'+id+'Act:enabled').waitFor();
  console.log(id,'다른 탭과 일시정지 포함 ms',Date.now()-begin);
  await shot(p,id+'-ready');
  // Playwright 조작 대기와 실제 재생 경과를 구분하는 읽기 전용 진단.
  // 게임 시각·상태·이벤트를 바꾸지 않으며 기존 외부 측정의 상한도 유지한다.
  const timings=await act.evaluateHandle(el=>{
    const result={start:null,end:null,disabled:false};
    const watcher=new MutationObserver(()=>{
      if(el.disabled)result.disabled=true;
      else if(result.disabled){result.end=performance.now();watcher.disconnect();}
    });
    el.closest('[id$="Hud"]').querySelector('.field-observation button').addEventListener('click',e=>{
      if(!e.isTrusted)return;
      result.start=performance.now();
      watcher.observe(el,{attributes:true,attributeFilter:['disabled']});
    },{capture:true,once:true});
    return result;
  });
  const restart=Date.now();
  await press(p,'장면 다시 보기');assert(await act.isDisabled());
  await p.locator('#'+id+'Act:enabled').waitFor();
  const ms=Date.now()-restart;
  const inner=await timings.jsonValue();
  await timings.dispose();
  assert(inner.disabled&&Number.isFinite(inner.start)&&Number.isFinite(inner.end));
  const playback=inner.end-inner.start;
  console.log(id,'다시 보기에서 계속까지 ms',ms,'브라우저 클릭부터 활성 ms',playback);
  assert(playback>=5600&&playback<18000);
  assert(ms>=5600&&ms<18000);
  await act.tap();await head(p,id,'ending');
}
async function dust(p,o){
  const move=await start(p,o,'dust8','dustOpen','dust');
  await move(0,-.8,'soil');await tap(p,'#dustAct');
  await press(p,'가운데 짚기');
  assert(await p.locator('#dustShutter').isDisabled());
  for(const n of [6,4,2]){await press(p,n+'배');assert.equal(await button(p,n+'배').getAttribute('aria-pressed'),'true');}
  await shot(p,'dust-lens');
  for(let i=0;i<8;i++)await p.keyboard.press('ArrowRight');
  for(let i=0;i<6;i++)await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Shift+ArrowRight');
  await p.locator('#dustLoupe[data-target-visible=true]').waitFor();
  await shot(p,'dust-aim');
  for(let i=0;i<34&&await p.locator('#dustShutter').isDisabled();i++){
    await p.keyboard.press('e');await p.waitForTimeout(190);
  }
  assert(await p.locator('#dustShutter').isEnabled());
  await p.keyboard.press('e');await head(p,'dust','found');
  await press(p,'다시 보기');await press(p,'장면 글 읽기');await press(p,'돌아가기');
  await tap(p,'[data-dust-next]');
  const picks=p.locator('.dust-evidence button');
  assert.equal(await picks.count(),3);
  await picks.first().tap();assert.equal(await picks.first().getAttribute('aria-pressed'),'false');
  await picks.last().tap();assert.equal(await picks.last().getAttribute('aria-pressed'),'true');
  await shot(p,'dust-evidence');
  await tap(p,'[data-dust-next]');
  await move(2.8,1.5,'worker');await tap(p,'#dustAct');
  await tap(p,'[data-dust-next]');
  await move(5.2,-1.4,'stairs');
  await witness(p,'dust','#dustAct');
}
async function pasture(p,o){
  const move=await start(p,o,'pasture9','pastureOpen','pasture');
  const approach=async(x,z,id)=>{await move(x,z,id);await tap(p,'#pastureAct');};
  await approach(-4.5,2,'pulley');
  await press(p,'같이 천천히 당기기');
  const hoist=p.locator('[data-pasture-hoist]');
  const rect=await hoist.boundingBox();
  await p.waitForFunction(()=>{
    const value=parseFloat(document.querySelector('.pasture-clock span').style.left);
    return value<12||value>88;
  });
  await p.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*.5);
  await p.locator('#pastureBody').filter({hasText:'다시 싣기'}).waitFor();
  await shot(p,'pasture-hoist');
  for(let i=0;i<6&&await p.locator('[data-pasture-hoist]').isVisible();i++){
    await p.locator('[data-pasture-hoist][data-ready=true]').waitFor();
    await p.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*.5);
  }
  await head(p,'pasture','egypt');
  await approach(-6.6,-1.55,'egypt');await tap(p,'#pastureShutter');
  await approach(6.1,-1.55,'israel');await tap(p,'#pastureShutter');
  await press(p,'사진 포개기');
  const panel=p.locator('.pasture-compare'),slide=p.locator('.pasture-slide');
  await press(p,'왼쪽 사진만');assert.equal(await slide.inputValue(),'100');
  await press(p,'오른쪽 사진만');assert.equal(await slide.inputValue(),'0');
  const r=await panel.boundingBox();await panel.tap({position:{x:r.width*.42,y:r.height*.5}});
  assert(Math.abs(Number(await slide.inputValue())-42)<=1);
  await shot(p,'pasture-compare');
  await press(p,'지도로');
  await tap(p,'[data-pasture-pin=egypt]');await head(p,'pasture','map');
  await tap(p,'[data-pasture-pin=israel]');await head(p,'pasture','found');
  await shot(p,'pasture-found');
  await p.waitForTimeout(650);
  await witness(p,'pasture','[data-pasture-next]');
}
async function goshen(p,o){
  await watchGoshenFrames(p);
  await p.goto(o+'/goshen.html?tier=young&sound=off');
  await p.waitForFunction(()=>window.borderProbe.frame);
  await shot(p,'goshen');
  const stick=await joystick(p);
  const run=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_goshen_v1')).run);
  try{
    await p.touchscreen.tap(82,370);
    await shot(p,'goshen-house');
    if(!(await run()).seen.house){
      await walkTo(p,stick,-4.8,0,.55,'house');await tap(p,'#gs-action');
    }
    await walkTo(p,stick,4.5,0,.55,'field');await tap(p,'#gs-action');assert.equal((await run()).phase,'load');
    await walkTo(p,stick,0,1.4,.55,'pack');await shot(p,'goshen-bag');
    await tap(p,'#gs-action');
    const rect=await p.locator('#gs-action').boundingBox();
    for(let i=0;i<20&&await p.locator('#gs-timing').isVisible();i++){
      await p.waitForFunction(()=>{
        const n=document.querySelector('.gs-needle').getBoundingClientRect();
        const target=document.querySelector('.gs-target').getBoundingClientRect();
        return Math.abs(n.x+n.width/2-target.x-target.width/2)<target.width*.23;
      });
      await p.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
    }
    assert.equal((await run()).phase,'carry');await shot(p,'goshen-carry');
    await p.reload();await p.waitForFunction(()=>window.borderProbe.frame);
    assert.equal((await run()).phase,'carry');await shot(p,'goshen-resume');
    for(const [x,key] of [[-1.4,'packEgypt'],[1.5,'packGoshen']]){
      await walkTo(p,stick,x,1.35);await press(p,'가방 살피기');
      await p.waitForTimeout(900);assert.equal((await run())[key],true);
      await shot(p,'goshen-'+key);await press(p,'다시 들기');
    }
    await tap(p,'#gs-notes');
    assert.match(await p.locator('#gs-panel').innerText(),/애굽 마을 · 파리 떼[\s\S]*고센 밭길 · 조용한 길/);
    await press(p,'탐사로 돌아가기');
    await walkTo(p,stick,4.5,0,.55,'field');await tap(p,'#gs-action');
    assert.equal((await run()).phase,'album');await shot(p,'goshen-album');
  }finally{await stick.dispose();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH,args:process.env.LOW_POWER?['--disable-webgl']:['--enable-unsafe-swiftshader']});
  try{
    const o=await gameOrigin(browser);
    for(const mission of [frog,dust,pasture,goshen]){
      if(tasks.length&&!tasks.includes(mission.name))continue;
      const recordVideo=record?{dir:record,size:viewport}:undefined;
      const context=await browser.newContext({viewport,recordVideo,isMobile:true,hasTouch:true});
      const p=await context.newPage();
      p.on('pageerror',e=>errors.push(e.message));
      try{await mission(p,o);}
      catch(e){console.error(mission.name,e);errors.push(String(e));await shot(p,mission.name+'-error');}
      finally{const v=p.video();await context.close();if(v)await fs.rename(await v.path(),path.join(record,mission.name+'.webm'));}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
