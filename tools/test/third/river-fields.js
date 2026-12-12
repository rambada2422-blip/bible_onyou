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
  await shot(p,hash);
  const cdp=await p.context().newCDPSession(p);
  return (x,z,site)=>walk(p,cdp,{field:'#'+tag+'Field',stick:'#'+tag+'Stick'},x,z,site);
}
async function frog(p,o){
  const move=await start(p,o,'frogs','frogsOpen','frog');
  const field=p.locator('#frogField'),next=()=>tap(p,'[data-frog-next]');
  const x=()=>field.getAttribute('data-x').then(Number);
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
// 탭 비활성은 Chromium의 페이지 생명주기 명령으로만 보낸다. 게임 시계는 수정하지 않는다.
async function witness(p,id){
  const act=p.locator('#'+id+'Act'),progress=p.locator('#'+id+'Hud progress');
  const elapsed=()=>progress.evaluate(el=>el.value);
  const begin=Date.now();
  await head(p,id,'witness');assert(await act.isDisabled());
  await p.waitForTimeout(800);
  const cdp=await p.context().newCDPSession(p);
  const before=await elapsed();
  await cdp.send('Page.setWebLifecycleState',{state:'frozen'});
  await p.waitForTimeout(6200);
  await cdp.send('Page.setWebLifecycleState',{state:'active'});
  await cdp.detach();
  await button(p,'계속 탐험').waitFor();
  await shot(p,id+'-background');
  await press(p,'계속 탐험');assert(await act.isDisabled());
  console.log(id,'정지 전과 복귀 직후',before,await elapsed());
  await shot(p,id+'-watch');
  await p.locator('#'+id+'Act:enabled').waitFor();
  console.log(id,'숨김과 일시정지 포함 ms',Date.now()-begin);
  await shot(p,id+'-ready');
  const restart=Date.now();
  await press(p,'장면 다시 보기');assert(await act.isDisabled());
  await p.locator('#'+id+'Act:enabled').waitFor();
  const ms=Date.now()-restart;
  console.log(id,'다시 보기에서 계속까지 ms',ms);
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
  await move(5.2,-1.4,'stairs');await tap(p,'#dustAct');
  await witness(p,'dust');
}
async function pasture(p,o){
  const move=await start(p,o,'pasture9','pastureOpen','pasture');
  const approach=async(x,z,id)=>{await move(x,z,id);await tap(p,'#pastureAct');};
  await approach(-4.5,2,'pulley');
  await tap(p,'[data-pasture-hoist][data-ready=false]');
  await press(p,'같이 천천히 당기기');await shot(p,'pasture-hoist');
  for(let i=0;i<6&&await p.locator('[data-pasture-hoist]').isVisible();i++){
    await tap(p,'[data-pasture-hoist][data-ready=true]');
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
  await p.waitForTimeout(650);await tap(p,'[data-pasture-next]');
  await witness(p,'pasture');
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
      await walkTo(p,stick,-4.8,0);await tap(p,'#gs-action');
    }
    await walkTo(p,stick,4.5,0);await tap(p,'#gs-action');assert.equal((await run()).phase,'load');
    await walkTo(p,stick,0,1.4);await shot(p,'goshen-bag');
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
    await walkTo(p,stick,4.5,0);await tap(p,'#gs-action');
    assert.equal((await run()).phase,'album');await shot(p,'goshen-album');
  }finally{await stick.dispose();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try{
    const o=await gameOrigin(browser);
    for(const mission of [frog,dust,pasture,goshen]){
      if(tasks.length&&!tasks.includes(mission.name))continue;
      const recordVideo=record?{dir:record,size:viewport}:undefined;
      const p=await browser.newPage({viewport,recordVideo,isMobile:true,hasTouch:true});
      p.on('pageerror',e=>errors.push(e.message));
      try{await mission(p,o);}
      catch(e){console.error(mission.name,e);errors.push(String(e));await shot(p,mission.name+'-error');}
      finally{const v=p.video();await p.close();if(v)await fs.rename(await v.path(),path.join(record,mission.name+'.webm'));}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
