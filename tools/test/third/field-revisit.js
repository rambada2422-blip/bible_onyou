// 호렙 재방문용 보조회귀. 첫 사진부터 실제 화면을 저장한다.
// 완주 후의 나침반 상태만 별도로 만들어, 좌표가 없는 이전 도감과 새 사진을 대조한다.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {photographFlock,passSharonIntro}=require('../photograph-flock');
const key='bo3d.save.v1';
const [out,...tiers]=process.argv.slice(2);
async function test(browser,origin,tier){
 const [width,height]=[[390,844],[568,320],[320,568]][tier];
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try {
  const get=name=>p.getByRole('button',{name,exact:true});
  const snap=async name=>{
   await p.screenshot({path:path.join(out,'t'+(tier+1)+'-'+name+'.jpg'),quality:90});
  };
  const saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  await p.goto(origin+'/preview3d.html?q=low');
  await p.locator('.tier').nth(tier).tap();
  await get('탐험 시작').tap();
  const choose=async()=>{
    await p.locator('.route-opts .btn').filter({hasText:'모세'}).tap();
    await get('어떻게 하나요?').waitFor();
  };
  await choose();await photographFlock(p);
  const prior=await saved();
  assert.ok(prior.dex.sheep.startsWith('data:image/jpeg')&&prior.flockMarks?.length);
  await snap('1-처음');
  const start={...prior,stage:'route',route:null,parts:0};
  delete start.flockMarks;delete start.signal;
  await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,start]);
  await p.reload();await get('이어서 탐험하기').tap();await choose();
  // 다른 쪽에서 같은 무리를 찍는다. 위치만 보조하며 촬영과 정답 처리는 게임이 한다.
  await p.evaluate(()=>{
    const [x,z]=BO3D.world.P.flock;
    BO3D.debug.goto(x-6,z+6);BO3D.debug.yaw(3*Math.PI/4);
  });
  await p.waitForTimeout(2700);await get('사진 찍기').tap();
  const feedback=await p.locator('.toast3').textContent();await snap('2-다시');
  console.log(tier,'두 번째 촬영',feedback);
  await passSharonIntro(p);
  const field=get('사진에서 동물 찾기');
  await p.locator('.field-observation img').evaluate(i=>i.decode());await snap('3-관찰');
  assert.doesNotMatch(feedback,/양 떼|이드로/);
  assert.equal(await field.count(),1);
  assert.equal(await p.locator('.field-observation b').innerText(),'방금 찍은 사진');
  assert.notEqual(await field.locator('img').getAttribute('src'),prior.dex.sheep);
  assert.equal((await saved()).dex.sheep,prior.dex.sheep);
  await field.scrollIntoViewIfNeeded();
  const rect=await field.boundingBox(),img=p.locator('.field-observation');
  await img.screenshot({path:path.join(out,'t'+(tier+1)+'-동물.png')});
  await field.tap({position:{x:rect.width*.05,y:rect.height*.05}});
  assert.match(await img.locator('[role=status]').innerText(),/다른 곳/);
  assert.equal((await saved()).signal.step,'question');
  await snap('4-오답');
  // 다시 찍은 사진에서 양 떼는 움직이고 모세가 가운데를 가릴 때가 있다 (12-17 진단: 가운데는 빈 곳, 옆 35%는 양).
  // 아이처럼 가운데부터 둘레로 짚는다. 빈 곳을 짚으면 '다른 곳' 안내만 하고 물음 단계는 그대로여야 한다.
  const spots=[[.5,.5],[.35,.5],[.65,.5],[.5,.35],[.5,.65],[.35,.35],[.65,.35],[.35,.65],[.65,.65],[.2,.5],[.8,.5],[.5,.2],[.5,.8]];
  let aimed=null;
  for(const [x,y] of spots){
    await field.tap({position:{x:rect.width*x,y:rect.height*y}});await p.waitForTimeout(400);
    if(!await img.count()||!/다른 곳/.test(await img.locator('[role=status]').innerText())){aimed=[x,y];break;}
    assert.equal((await saved()).signal.step,'question');
  }
  assert.ok(aimed,'사진 속 양을 짚지 못함');console.log(tier,'양을 짚은 자리',aimed.join(','));
  if(tier>0){
    const found=await img.locator('[role=status]').innerText();
    assert.match(found,/동물 무리를 찾았어요/);assert.doesNotMatch(found,/양 떼|이드로/);
    await get(tier===1?'장인 이드로의 양 떼':'장인 이드로').tap();
  }
  await get('다음').waitFor({timeout:5000});await snap('5-찾음');
  assert.equal((await saved()).signal.step,'reference');
  await p.reload();await get('이어서 탐험하기').tap();await get('다음').waitFor();
  assert.equal((await saved()).dex.sheep,prior.dex.sheep);
  assert.equal((await saved()).signal.step,'reference');
  assert.deepEqual(errors,[]);await snap('6-복원');
  console.log(tier,'재촬영 · 빈 곳 재시도 · 사진에서 찾기 · 원본 유지 · 새로고침 통과');
 }finally{await p.close()}
}
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({proxy,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
 try{
   const origin=await gameOrigin(browser);
   for(const tier of (tiers.length?tiers:['0','1','2']))await test(browser,origin,Number(tier));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
