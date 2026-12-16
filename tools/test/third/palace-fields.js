// 3차 · 실제 화면에서 6~10장과 유월절을 직접 조작한다.
// 원정 잠금 검증에만 기존 시험의 6장 완료 저장을 사용한다. 나머지 입구는 빈 저장으로 연다.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {seed}=require('../full/palace-young-screens');
const S=require('../campaign/scenes');

const output=process.argv[2];
const video=process.env.PALACE_RECORD;
const sizes={phone:{width:360,height:740},desktop:{width:1280,height:800}};
async function exercise(browser,origin,hash,device,run){
  const viewport=sizes[device];
  const context=await browser.newContext({viewport,isMobile:device==='phone',hasTouch:true,
    ...(video?{recordVideo:{dir:video,size:viewport}}:{})});
  const p=await context.newPage(),errors=[];
  p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true});
  const tap=name=>button(name).tap();
  const next=()=>S.palaceNext(p).tap();
  const shot=async name=>{
    if(output)await p.screenshot({path:path.join(output,name+'.jpg'),quality:90});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' 가로 넘침');
  };
  const point=async (locator,x,y)=>{
    await locator.scrollIntoViewIfNeeded();
    const box=await locator.boundingBox();
    await p.touchscreen.tap(box.x+box.width*x,box.y+box.height*y);
  };
  const scene=async label=>{
    await p.locator('.palace-panel .palace-option').first().tap();
    await tap(label+' 사진으로 살펴보기');
  };
  try{
    if(hash)await p.goto(origin+'/index.html#'+hash);
    else await seed(p,origin,0);
    await run({p,button,tap,next,shot,scene,point});
    assert.deepEqual(errors,[]);
    console.log(hash||'저장 보조 1~6 → 원정 7~9',viewport.width+'×'+viewport.height,'통과');
  }catch(e){
    if(output)await p.screenshot({path:path.join(output,'중단-'+(hash||'원정')+'.jpg')});
    throw e;
  }finally{
    await context.close();
    if(video)console.log('녹화',await p.video().path());
  }
}

async function campaign({p,button,tap,next,shot,point}){
  await tap('문간의 가축 살펴보기');await tap('닫기');await tap('작업대 살피기');
  const bench=p.locator('.hail-bench-svg');
  await point(bench,.70,.44);
  assert.match(await p.locator('.pf-feedback').innerText(),/왼쪽/);
  const r=await bench.boundingBox();
  await p.mouse.move(r.x+r.width*.26,r.y+r.height*.45);await p.mouse.down();
  await p.mouse.move(r.x+r.width*.68,r.y+r.height*.45,{steps:10});await p.mouse.up();
  await p.locator('[data-shade-stage=crafted]').waitFor();
  await shot('07-천끌기');await tap('문간으로');await S.turn(p);
  await p.locator('.palace-option').first().tap();await next();
  await tap('관측창 물방울 닦기');assert.equal(await p.locator('.hail-droplet').count(),0);
  await point(p.locator('.hail-loupe'),.39,.17);await tap('흔적 찍기');
  await tap('읽어 줘');
  const voice=p.locator('.young-bar .palace-status');
  await voice.waitFor();
  assert.match(await voice.innerText(),/소리가 꺼져/);
  const line=await p.locator('.young-line').boundingBox(),note=await voice.boundingBox();
  assert(line.width>165&&note.y>=line.y+line.height-1,'무음 안내는 대사 아래에 별도 표시');
  await shot('07-무음안내');
  await tap('6초 영상');
  const film=p.locator('.hail-replay video');
  await p.waitForFunction(()=>document.querySelector('.hail-replay video')?.currentTime>.2);
  await tap('잠깐 멈춤');assert(await film.evaluate(v=>v.paused&&v.muted&&v.duration===6));await shot('07-무음멈춤');
  await tap('이어 보기');await p.waitForFunction(()=>document.querySelector('.hail-replay video')?.ended);
  assert(await film.isVisible());await shot('07-마지막프레임');
  assert(await p.locator('.hail-replay [data-film-toggle]').isHidden());
  await tap('다시 보기');
  await p.waitForFunction(()=>{
    const video=document.querySelector('.hail-replay video');
    return video&&!video.paused&&video.currentTime>0&&video.currentTime<5;
  });
  assert(await button('처음부터').isVisible());
  await tap('장면 건너뛰기');await p.locator('.hail-replay').waitFor({state:'detached'});
  await next();await point(p.locator('.hail-loupe'),.35,.54);await tap('흔적 찍기');
  for(let i=0;i<4;i++)await S.turn(p);
  await S.reward(p,'hail');await p.locator('#campaign-next').tap();
  for(let i=0;i<3;i++)await S.turn(p);
  await p.locator('.palace-option').first().tap();await next();
  await tap('동쪽으로 기록');await next();
  assert(await p.locator('[data-locust-view=east]').isVisible());
  await button('서쪽으로 기록').press('Enter');await next();
  await p.locator('[data-locust-view=field]').waitFor();
  assert.match(await p.locator('.pf-feedback').innerText(),/하나.*선택/);
  await next();assert(await p.locator('[data-locust-view=field]').isVisible());
  await tap('잎이 사라진 줄기');await shot('08-기본기록');
  await next();
  const section=p.locator('.palace-panel');
  assert.match(await section.innerText(),/서풍으로/);
  assert(!await section.locator('.young-line').isVisible());
  const reading=section.locator('.palace-reading');
  await reading.locator('summary').tap();
  assert.match(await reading.innerText(),/여호와께서 동풍/);
  assert(await button('읽어 줘').isVisible());
  await reading.locator('summary').tap();
  await tap('동쪽으로 기록');await tap('동쪽으로 기록');
  await shot('08-서풍');
  await tap('바람 견주기');
  const cards=p.locator('.wind-card'),feedback=p.locator('.wind-compare [role=status]');
  await cards.first().tap();assert.match(await feedback.innerText(),/다시/);
  await shot('08-다시');assert.equal(await cards.first().evaluate(c=>getComputedStyle(c).borderTopStyle),'dashed');
  assert(await p.locator('.wind-compare').evaluate(d=>{const r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
  await cards.last().tap();assert.equal(await p.locator('.wind-retry').count(),0);
  await cards.last().tap();assert.equal(await cards.last().evaluate(c=>getComputedStyle(c).borderTopStyle),'dashed');
  await cards.first().press('Enter');assert.equal(await p.locator('.wind-retry').count(),0);
  assert.match(await feedback.innerText(),/10:13.*10:19/);
  await shot('08-두바람');
  await tap('사진으로 돌아가기');
  await tap('탐험 일지');assert.equal(await p.getByText(/✓ 두 바람 대조/).count(),1);
  await tap('왕궁으로');
  await S.turn(p);await S.turn(p);
  await S.reward(p,'locusts');await p.locator('#campaign-next').tap();
  await p.locator('.palace-option').first().tap();await next();
  await tap('웅크리고 앉은 아이');await tap('사진 남기기');await next();
  await tap('아이를 바라보는 여인');await tap('사진 남기기');
  assert.match(await p.locator('.pf-feedback').innerText(),/빛이 있는 집/);
  await shot('09-빛안내');await tap('견주기');
  const slider=p.locator('.darkness-split input'),caption=p.locator('.darkness-compare [role=status]');
  await shot('09-겹치기');
  await slider.press('Home');assert.match(await caption.innerText(),/자손의 거처/);
  await slider.press('End');assert.match(await caption.innerText(),/어두운 방/);
  await tap('사진으로 돌아가기');await tap('표식 놓기');
  assert.equal(await p.locator('.darkness-tag:visible').count(),1);
  await shot('09-빛표식');
  for(let i=0;i<4;i++)await S.turn(p);
  await S.reward(p,'darkness');
}
async function locust({p,tap,next,shot,scene}){
  for(let i=0;i<3;i++)await next();
  await scene('메뚜기 들판');
  await tap('빈 수확 바구니');await tap('빈 수확 바구니 크게 보기');
  await p.locator('.locust-photo img').evaluate(image=>image.decode());
  await shot('08-바구니확대');await tap('들판으로');await tap('잎이 사라진 줄기');
  await tap('탐험 일지');
  const pictures=p.locator('.locust-pair img');
  assert.equal(await pictures.count(),2);
  await pictures.evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  await shot('08-두단서일지');
}
async function kiln({p,tap,next,shot,scene}){
  await tap('화덕 곁의 재더미 살펴보기');await tap('닫기');
  await p.locator('[data-clue-photo=ash] img').evaluate(img=>img.decode());
  await shot('06-재더미');
  // 영상 칸에서 원본 사진을 열고 필름을 직접 민다.
  if(!await p.locator('.palace-option').count())await next();
  await scene('작업장');
  const image=p.locator('[data-kiln-view=reel] img');
  await image.scrollIntoViewIfNeeded();
  const box=await image.boundingBox();
  await p.mouse.move(box.x+box.width*.72,box.y+box.height*.37);await p.mouse.down();
  await p.mouse.move(box.x+box.width*.23,box.y+box.height*.37,{steps:8});await p.mouse.up();
  await tap('내려놓은 연장');await p.locator('[data-clue-photo=tool][open] img').evaluate(img=>img.decode());
  await shot('06-사진밀기');
}
async function room({p,tap,point,shot}){
  await tap('휴의 관찰경');
  const frame=p.locator('.po-lens-frame');
  await point(frame,.49,.68);
  assert.equal(await p.locator('.po-chips .found').count(),0);
  await point(frame,.6,.35);await tap('방 전체 보기');
  await point(p.locator('.po-pins'),.79,.47);await S.attireFoot(p);
  await tap('왼쪽 빈칸 확대하기');await point(frame,.51,.26);await tap('방 전체 보기');
  assert.equal(await p.locator('.po-chips .found img').count(),3);await shot('10-그림세칸');
  await p.reload();await tap('식탁 확대하기');await p.locator('.po-spot-marks .po-mark').waitFor();
}
async function night({p,tap,next,shot,scene,point}){
  for(const name of ['왼쪽 문설주의 표식','문 위의 표식','오른쪽 문설주의 표식'])await tap(name);
  await next();await scene('마지막 밤');await tap('친구들과 잠시 쉬기');
  const friends=p.locator('.midnight-friends button');
  await friends.first().tap();assert.equal(await friends.first().getAttribute('aria-pressed'),'true');
  await shot('10-친구곁');await tap('돌아가기');await next();await next();await next();
  await p.locator('.palace-panel .palace-option').first().tap();await next();
  await tap('사람들 곁의 가축');await point(p.locator('.midnight-pan'),.71,.74);
  assert.match(await p.locator('.pf-feedback').innerText(),/2\/2/);await shot('10-가까운아이');
}

(async()=>{
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    for(const [hash,device,run] of [['palace-kiln','desktop',kiln],['palace-locust','phone',locust],['passover-room','phone',room],['palace-midnight','phone',night],['','phone',campaign]]){
      if(!process.env.PALACE_ONLY||process.env.PALACE_ONLY===(hash||'campaign'))await exercise(browser,origin,hash,device,run);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
