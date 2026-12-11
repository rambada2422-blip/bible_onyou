// 2차-01: 첫째 재앙 강기슭(원정 경로)을 세 나이로 끝까지 돈다.
// ① 바닥 금빛 고리와 '어디로?' 화살표 ② 강물·파낸 땅의 관측틀 기록(손 조작) ③ 꿀밤 직전 붉은 시야와 '숨기' 빛내기
// ④ 토기장이 '손짓을 따라가기' 화살표 3초 ⑤ 구덩이 옆 어디서나 사진 단추 ⑥ 가족 카드까지.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');
const {recordFocus}=require('../goshen-focus');
const out=path.resolve(process.argv[2] || 'dist/check/riverbank-guide');
const tiers=[['young','8~10세'],['middle','11~13세'],['older','14~19세']];
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const frame=p=>p.evaluate(()=>borderProbe.frame);
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')));

// 아이처럼: 바닥의 가장 가까운 금빛 고리로 걷는다 (좌표는 화면 그림과 같은 RiverScenery 값만 읽는다).
async function followRing(p,stick,place){
  const spot=await p.evaluate(id=>RiverScenery.goalSpots[id],place);
  return walkTo(p,stick,spot.x,spot.z,.4,place);
}

// 정확한 자리로: 먼저 크게 걷고, 가까워지면 짧게 밀었다 놓기를 되풀이한다 (넘어가지 않게).
async function stepTo(p,stick,x,z,tolerance=.3){
  await walkTo(p,stick,x,z,.7);
  for(let i=0;i<60;i++){
    const f=await frame(p),dx=x-f.x,dz=z-f.z,len=Math.hypot(dx,dz);
    if(len<=tolerance)return f;
    await stick.steer(dx/len,dz/len);await p.waitForTimeout(Math.max(25,Math.min(120,len/2.7*600)));await stick.release();
    await p.waitForTimeout(60);
  }
  throw new Error('자리에 닿지 못함 '+JSON.stringify({x,z,at:await frame(p)}));
}
async function play(browser,origin,[tier,label]){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(22000);
  await p.addInitScript(()=>{
    window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(f){borderProbe.frame=f;options.onFrame(f);}});
      }}});
    }});
  });
  const report={tier};
  let stick;
  try{
    await p.goto(origin+'/goshen.html?mission=riverbank');
    await button(p,label).tap();
    await p.waitForFunction(()=>window.borderProbe.frame);
    const start=Date.now();
    stick=await joystick(p);
    const action=p.locator('#gs-action');

    // ① 처음 자리: 두 장소에 금빛 고리, 단추는 꺼지지 않은 '어디로?'
    await p.waitForFunction(()=>borderProbe.frame.goals===2);
    assert.equal(await action.innerText(),'어디로?');
    assert.equal(await action.isDisabled(),false,"'어디로?'는 눌러지는 단추여야 한다");
    if(tier==='young')await p.screenshot({path:path.join(out,'start-rings-young.png')});
    await action.tap();
    await p.waitForFunction(()=>borderProbe.frame.pointing);
    assert.match(await p.locator('#gs-feedback').innerText(),/화살표/);
    if(tier==='young')await p.screenshot({path:path.join(out,'where-arrow-young.png')});

    // ② 강물: 고리 안에서 관측틀 기록 (8~10세는 한 번 놓쳐 본다)
    await followRing(p,stick,'river');
    assert.equal(await action.innerText(),'강물 바라보기');
    await action.tap();
    await p.getByRole('heading',{name:'관측틀로 강물 보기'}).waitFor();
    if(tier==='older')await p.screenshot({path:path.join(out,'focus-river-older.png')});
    const riverTries=await recordFocus(p,{miss:tier==='young'});
    await p.getByRole('heading',{name:'피로 변한 나일강'}).waitFor();
    assert.match(await p.locator('#gs-panel').innerText(),/관측틀 기록 · (?:한 번에|\d+번 만에)/);
    report.firstRecord=Math.round((Date.now()-start)/1000);
    await button(p,'다시 걷기').tap();
    await p.waitForFunction(()=>borderProbe.frame.goals===1);

    // ⑤ 구덩이 왼쪽 뒤 (검증2에서 단추가 꺼졌던 자리)에서 파낸 땅 살피기 + 관측틀 기록
    await stepTo(p,stick,2.5,-1.4);
    await p.waitForTimeout(200);
    assert.equal((await frame(p)).near,'bank','구덩이 왼쪽 뒤에서도 파낸 땅 자리여야 한다 · '+JSON.stringify(await frame(p)));
    assert.equal(await action.innerText(),'파낸 땅 살피기');
    await action.tap();
    await p.getByRole('heading',{name:'관측틀로 파낸 땅 보기'}).waitFor();
    const bankTries=await recordFocus(p);
    await p.getByRole('heading',{name:'물을 구하는 강기슭'}).waitFor();
    await button(p,'다시 걷기').tap();
    const s=await saved(p);
    assert.deepEqual(s.seen,['river','bank']);
    assert(s.focus.river>=1 && s.focus.bank>=1,'관측틀 기록 횟수가 저장돼야 한다');
    report.hands=(riverTries+bankTries);

    // ③ 지켜보는 사람 쪽으로 걸어간다: 걸리기 전에 붉은 시야(danger)가 먼저 켜지고, 되돌린 뒤 '숨기'가 빛난다.
    const guardStart=Date.now();
    await walkTo(p,stick,2.6,.3,.45); // 구덩이 둘레를 돌아 길로 나온다 (곧장 가면 구덩이 가장자리에 걸린다)
    // 지키는 사람이 오가는 줄 위 (6.25, 2.95)에 멈춰 서서 기다린다. 사람 한가운데로 파고들면 시야를 들락날락해
    // 0.55초를 채우지 못하므로 (일부러 그렇게 만들었다: 재빨리 스쳐 가면 걸리지 않는다) 멈춰 서 있어야 걸린다.
    let dangerAt=0,caughtAt=0,lastPos=null,still=0;
    const limit=Date.now()+45000,spot={x:6.25,z:2.95};
    while(!caughtAt){
      assert(Date.now()<limit,'지켜보는 사람의 시야에 들어가지 못했다 · '+JSON.stringify(await frame(p)));
      const f=await frame(p);
      if(f.danger&&!dangerAt){dangerAt=Date.now();if(tier==='older')await p.screenshot({path:path.join(out,'guard-danger-older.png')});}
      if(/들킬 뻔/.test(await p.locator('#gs-feedback').innerText())){caughtAt=Date.now();break;}
      const dx=spot.x-f.x,dz=spot.z-f.z,len=Math.hypot(dx,dz)||1;
      if(len<=.3){await stick.release();still=0;}
      else{
        // 손가락이 미끄러져 조이스틱이 먹지 않으면 떼었다가 다시 누른다.
        still=lastPos&&Math.hypot(f.x-lastPos.x,f.z-lastPos.z)<.005?still+1:0;
        if(still>12){await stick.release();still=0;}
        await stick.steer(dx/len,dz/len);
      }
      lastPos=f;await p.waitForTimeout(70);
    }
    await stick.release();
    assert(dangerAt&&caughtAt-dangerAt>=300,'걸리기 0.3초 넘게 전에 시야가 붉게 깜빡여야 한다 · '+(caughtAt-dangerAt)+'ms');
    assert.equal(await p.locator('#gs-hide').getAttribute('data-glow'),'true',"되돌린 뒤 '숨기'가 빛나야 한다");
    if(tier==='older')await p.screenshot({path:path.join(out,'guard-hide-glow-older.png')});
    await p.waitForFunction(()=>document.querySelector('#gs-hide').dataset.glow==='false',null,{timeout:3000});
    report.warnBeforeCatch=Math.round((caughtAt-dangerAt))+'ms';
    const guardMs=Date.now()-guardStart;

    // ④ 11~13세: 토기장이의 손짓을 따라가면 화살표가 3초 보인다.
    if(tier==='middle'){
      await followRing(p,stick,'potter');
      await action.tap();await button(p,'손짓을 따라가기').tap();
      const shown=Date.now();
      await p.waitForFunction(()=>borderProbe.frame.pointing);
      await p.screenshot({path:path.join(out,'potter-arrow-middle.png')});
      await p.waitForTimeout(1800);assert((await frame(p)).pointing,'2초 뒤에도 화살표가 보여야 한다');
      await p.waitForFunction(()=>!borderProbe.frame.pointing,null,{timeout:4000});
      const lasted=(Date.now()-shown)/1000;
      assert(lasted>=2.5&&lasted<=4.5,'화살표는 약 3초 · '+lasted);
      report.potterArrow=lasted.toFixed(1)+'s';
    }

    // ⑤ 구덩이 오른쪽 (검증2에서 6분 넘게 못 찍은 자리)에서 사진 찍기
    await walkTo(p,stick,2.6,.3,.6);await walkTo(p,stick,4.35,.45,.6);await walkTo(p,stick,6.2,.1,.6);
    await stepTo(p,stick,6.3,-1.1);
    await p.waitForTimeout(200);
    assert.equal(await action.innerText(),'강기슭 사진 찍기','구덩이 오른쪽에서 사진 단추가 떠야 한다 · '+JSON.stringify(await frame(p)));
    await action.tap();
    // 첫 사진까지의 시간에서 일부러 지켜보는 사람에게 걸어간 시간은 뺀다.
    report.photo=Math.round((Date.now()-start-guardMs)/1000);
    const shot=(await saved(p)).photo;
    if(tier==='young'){
      const pick=button(p,'내 사진에서 사람들이 판 땅 짚기');
      const x=shot.outline.reduce((a,v)=>a+v[0],0)/shot.outline.length,y=shot.outline.reduce((a,v)=>a+v[1],0)/shot.outline.length;
      const r=await pick.boundingBox();await pick.tap({position:{x:r.width*x,y:r.height*y}});
    }else{
      for(const ref of tier==='middle'?['7:24','7:21']:['7:17']){
        await button(p,'출 '+ref+' 읽기').tap();await button(p,'이 말씀을 사진에 연결').tap();
      }
    }
    await p.getByRole('heading',{name:'강기슭에 남긴 한 장'}).waitFor();
    report.family=Math.round((Date.now()-start)/1000);
    // 수첩에 관측틀 기록이 남는다 (새로고침 뒤에도).
    await p.reload();await p.getByRole('heading',{name:'강기슭에 남긴 한 장'}).waitFor();
    await button(p,'그 뒤 바로의 반응').tap();await button(p,'두 장소 다시 걷기').tap();
    await p.waitForFunction(()=>borderProbe.frame&&borderProbe.frame.goals===2);
    await p.locator('#gs-notes').tap();
    assert.match(await p.locator('#gs-panel').innerText(),/관측틀 기록 · (?:한 번에|\d+번 만에)[\s\S]*관측틀 기록 · (?:한 번에|\d+번 만에)/);
    await button(p,'탐사 계속').tap();
    if(tier==='young')assert(report.photo<60,'8~10세 첫 사진까지 1분 안 · '+report.photo+'초');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(report));
  }catch(error){
    await p.screenshot({path:path.join(out,'fail-'+tier+'.png')}).catch(()=>{});
    console.error('마지막 화면',await p.locator('body').innerText().catch(()=>''),'프레임',JSON.stringify(await frame(p).catch(()=>null)),'런타임 오류',errors);throw error;
  }finally{if(stick)await stick.dispose();await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{const origin=await gameOrigin(b);
    for(const t of tiers)await play(b,origin,t);
    console.log('강기슭 길잡이·관측틀 기록·꿀밤 경고·손짓 화살표 세 나이 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
