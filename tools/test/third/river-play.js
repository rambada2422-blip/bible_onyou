// 과거 PC 두 번째 위치와 단계 동기화·상세 사진 왕복. 좌표는 읽기 전용, 진행은 화면 입력으로만 한다.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {watchGoshenFrames,riverbank,button}=require('../campaign/scenes');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/third-river-play');
const errors=[];
const shot=(p,name)=>p.screenshot({path:path.join(out,name+'.jpg'),quality:92});
async function open(browser,origin,viewport){
  const p=await browser.newPage({viewport,hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  await watchGoshenFrames(p);
  await p.goto(origin+'/goshen.html?mission=riverbank&tier=young&sound=off');
  await p.waitForFunction(()=>window.borderProbe.frame);
  return p;
}
async function pc(browser,origin){
  const p=await open(browser,origin,{width:1366,height:768});
  const stick=await joystick(p);
  await p.mouse.click(663,211);
  await p.mouse.click(727,216);
  await shot(p,'08-jars');
  await walkTo(p,stick,0,-1.3,.35,'potter');
  await button(p,'토기장이의 손짓 보기').click();
  await button(p,'손짓을 따라가기').click();
  // 저속 렌더러에서는 조이스틱에 짧은 반대 입력을 연달아 보내면 이동이 흔들린다.
  // 목표에 가까워질수록 천천히 밀고, 같은 물가에 멈출 때까지 화면의 행보를 읽는다.
  const deadline=Date.now()+80000;
  for(;;){
    const {x,z,near}=await p.evaluate(()=>borderProbe.frame);
    const dx=.63-x,dz=-2.85-z;
    if(near==='water'&&Math.abs(dx)<.19&&z<-2.5)break;
    assert(Date.now()<deadline,'계단 뒤에 도착하지 못함 '+JSON.stringify({x,z,near}));
    const scale=Math.max(1.8,Math.hypot(dx,dz));
    await stick.steer((dx*.981-dz*.194)/scale,(dz*.981+dx*.194)/scale);
    await p.waitForTimeout(100);
  }
  await stick.dispose();
  await p.waitForTimeout(750);
  const where=await p.evaluate(()=>[borderProbe.frame.x,borderProbe.frame.z]);
  console.log('두 번째 촬영 위치',where);
  await button(p,'물가 살피기').click();
  const choose=()=>p.getByRole('button',{name:/사진 찍어 물고기 짚기/}).click();
  await choose();
  await shot(p,'13-pc-fish');
  const rect=await p.locator('.gs-pick-photo img').boundingBox();
  const subjects=await p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')).water.shot.subjects);
  const centers=subjects.map(poly=>[0,1].map(i=>poly.reduce((s,a)=>s+a[i],0)/poly.length));
  console.log('투영점',centers.map(([x,y])=>[Math.round(rect.x+x*rect.width),Math.round(rect.y+y*rect.height)]));
  for(const [x,y] of [[512,413],[776,428],[694,405]]){
    await p.mouse.click(x,y);
    await shot(p,'14-pc-'+x+'-'+y);
    assert.equal(await p.locator('#gs-title').innerText(),'물 위의 물고기');
    console.log('1366×768 물고기 인정',x,y);
    await button(p,'물가 기록으로').click();
    await choose();
  }
  await p.goto(origin+'/river-quay.html?tier=young&sound=off#frogs');
  await p.locator('#frogsOpen').click();
  await p.locator('[data-frog-next]').click();
  const field=p.locator('#frogField');
  await p.locator('#frogField[data-stage=search][data-x]').waitFor();
  await shot(p,'17-frog-before');
  const from=Number(await field.getAttribute('data-x'));
  await p.keyboard.down('ArrowRight');await p.waitForTimeout(4200);
  await p.keyboard.up('ArrowRight');await p.waitForTimeout(300);
  const to=Number(await field.getAttribute('data-x'));
  await shot(p,'18-frog-right');
  console.log('1366×768 개구리 마당 → 4.2초',from,to);
  assert(to>from+.25);
  await p.close();
}
async function guide(browser,origin){
  const p=await open(browser,origin,{width:390,height:844});
  const edge=p.locator('.gs-edge:visible').first();
  await edge.waitFor();
  await button(p,'어디로?').tap();
  await p.waitForFunction(()=>borderProbe.frame.pointing);
  assert(!await edge.isVisible(),'바닥 화살표를 보일 때 다른 목적지의 화살표를 가린다');
  await shot(p,'19-guide');
  await p.waitForFunction(()=>!borderProbe.frame.pointing);
  await edge.waitFor();
  await shot(p,'20-other-goal');
  console.log('390×844 바닥 화살표와 화면 가장자리 화살표 순서 확인');
  await p.close();
}
async function pit(browser,origin){
  const p=await open(browser,origin,{width:390,height:844});
  await riverbank(p,0);
  const image=p.locator('#gs-panel img').first();
  const original=await image.getAttribute('src');
  await button(p,'구덩이 상세 사진 보기').tap();
  await image.evaluate(el=>el.decode());
  assert.deepEqual(await image.evaluate(el=>[el.naturalWidth,el.naturalHeight]),[342,228]);
  await shot(p,'15-pit');
  await button(p,'내 가족 카드로 돌아가기').tap();
  assert.equal(await image.getAttribute('src'),original);
  await shot(p,'16-family');
  await button(p,'그 뒤 바로의 반응').tap();
  await button(p,'나일강 부두로').tap();
  await p.waitForURL(/river-quay.html/);
  console.log('390×844 단계, 구덩이 상세 사진과 내 가족 카드 복귀, 다음 장소 도착');
  await p.close();
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try{
    const origin=await gameOrigin(browser);
    for(const run of [pc,guide,pit])if(!process.argv[3]||process.argv[3]===run.name)await run(browser,origin);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
