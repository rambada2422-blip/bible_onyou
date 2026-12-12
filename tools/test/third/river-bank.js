// PC에서 과거 조사와 같은 다섯 점과 사진 속 개별 물고기를 누른다. 보조 검사만 구버전 나이를 심는다.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {watchGoshenFrames}=require('../campaign/scenes');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/third-river');
const errors=[];
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')));
async function river(browser,origin) {
  const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true});
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:92});
  await watchGoshenFrames(p);
  await p.goto(origin+'/goshen.html?mission=riverbank');
  await button('8~10세').click();
  await p.waitForFunction(()=>window.borderProbe.frame);
  await p.mouse.click(629,199);
  await p.locator('#gs-feedback').filter({hasText:'토기장이'}).waitFor();
  await p.waitForFunction(()=>borderProbe.frame.pointing);
  await shot('02-potter');
  const stick=await joystick(p);
  await walkTo(p,stick,-4,.15,.45,'river');
  await walkTo(p,stick,-3.8,-2.2,.55,'water');
  await stick.dispose();
  await p.waitForTimeout(700);
  await button('물가 살피기').click();
  const choose=()=>p.getByRole('button',{name:/사진 찍어 물고기 짚기/}).click();
  await choose();await shot('03-fish');
  const photo=p.locator('.gs-pick-photo');
  const title=()=>p.locator('#gs-title').innerText();
  for(const [x,y] of [[540,512],[751,460],[561,418],[685,446],[665,437]]){
    await p.mouse.click(x,y);
    const found=await title()==='물 위의 물고기';
    console.log('과거 지점',x,y,found);
    await shot('04-'+x+'-'+y);
    if(y===512)assert(!found,'모래에서는 재시도');
    if(found){await button('물가 기록으로').click();await choose();}
  }
  const subjects=(await state(p)).water.shot.subjects;
  const rect=await photo.locator('img').boundingBox();
  let count=0;
  for(const poly of subjects){
    const [x,y]=[0,1].map(i=>poly.reduce((s,a)=>s+a[i],0)/poly.length);
    if(x<=0||x>=1||y<=0||y>=1)continue;
    await p.mouse.click(rect.x+rect.width*x,rect.y+rect.height*y);
    assert.equal(await title(),'물 위의 물고기');
    count++;
    await button('물가 기록으로').click();await choose();
  }
  console.log('사진에 중심이 들어온 물고기',count,'마리 전부 판정');
  assert(count>=3);
  await button('물가로 돌아가기').click();
  await button('다시 걷기').click();
  await p.goto(origin+'/goshen.html?mission=riverbank&tier=older&sound=off');
  await p.locator('#gs-field[data-tier="older"]').waitFor();
  assert.equal((await state(p)).water.fish,false);
  assert.equal(await p.locator('#gs-sound').getAttribute('aria-pressed'),'true');
  await p.goto(origin+'/goshen.html?mission=riverbank&tier=young&sound=off');
  await p.locator('#gs-field[data-tier="young"]').waitFor();
  assert.equal((await state(p)).water.fish,true);
  console.log('연령 전환 후 수첩 복귀, 무음 유지');
  await p.close();
}
async function legacy(browser,origin){
  for(const age of [10,11,13,14,17,18,19]){
    const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(n=>localStorage.setItem('bo_demo_v1',JSON.stringify({profile:{age:n%2?n:String(n)}})),age);
    await p.goto(origin+'/goshen.html');
    await p.locator('#gs-field').waitFor();
    assert.equal(await p.locator('#gs-field').getAttribute('data-tier'),age<=10?'young':age<=13?'middle':'older');
    console.log('구버전 저장 보조 확인',age);
    await p.close();
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
  try{
    const origin=await gameOrigin(browser);
    await river(browser,origin);await legacy(browser,origin);assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
