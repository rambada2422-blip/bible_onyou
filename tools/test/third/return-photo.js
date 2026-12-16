// 구간 검증. 광야까지 마친 저장을 준비한 뒤 장비와 시내산 사진부터 전달·앨범·재방문까지 화면을 조작한다.
// node tools/test/third/return-photo.js 결과경로 [0|1|2] [before|after|tent] [URL] [영상경로]
// RETURN_GRID=1은 8~10세 위 오른쪽 사진을 선택해 390×844 첫 오답의 칸 위치와 320×568 힌트를 검사한다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const R=require('../campaign/road-scenes');
const [out,slot='0',mode='after',site,movie]=process.argv.slice(2);
const age=Number(slot),before=mode==='before';
const corner=age===0 && !!process.env.RETURN_GRID;
const measure=process.env.RETURN_GRID==='measure';
const viewport=[{width:320,height:568},{width:390,height:844},{width:1366,height:768}][age];
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  const origin=site || await gameOrigin(browser);
  const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true,reducedMotion:age===0?'reduce':'no-preference',
    recordVideo:movie?{dir:movie,size:viewport}:undefined});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultNavigationTimeout(60000);
  p.setDefaultTimeout(18500);
  p.on('pageerror',e=>errors.push(e.message));
  const tap=async(...names)=>{for(const name of names)await R.button(p,name).tap();};
  const road=()=>p.evaluate(()=>window.OnyouCampaign.roadStatus());
  const shot=async name=>{
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:path.join(out,name+'.jpg'),quality:84});
    if(movie)await p.waitForTimeout(650);
    const metrics=await p.evaluate(()=>[document.documentElement, ...document.querySelectorAll('dialog[open]')].map(el=>el.scrollWidth-el.clientWidth));
    console.log(name,'가로 넘침',metrics);
    assert(!metrics.some(m=>m>1));
  };
  try {
    const url=origin.replace(/\/$/,'')+'/index.html';
    await p.goto(url);
    await p.evaluate(age=>{
      const done=Object.fromEntries(window.OnyouCampaign.missions.map(m=>[m.id,true]));
      const road={done:{sea:true,desert:true},note:{},marks:{}};
      const slot={done,note:{},at:'passover',departed:true,road};
      const slots={[age]:slot};
      if(age===1)slots[2]={done:{blood:true,frogs:true},note:{},at:'gnats'};
      localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:age,sound:false,slots}));
      const t=BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier:t.id,char:t.char,done:{},cards:[],notes:{},routed:false}));
    },age);
    await p.goto('about:blank');
    await p.goto(url+'#home');
    const tent=async()=>{
      await p.goto('about:blank');
      await p.goto(url+'#tabernacle');
      await R.tabernacle(p);
      await tap(R.words(age).ready);
      await R.assemble(p);
      await tap('떠난 행렬','앞서 가는 사람들에 초점 맞추기','사진 찍고 '+(age?'귀환하기':'연구실로 돌아가기'));
      const grid=p.locator('.rv-lab .rv-frame');
      await grid.scrollIntoViewIfNeeded();
      const start=await grid.boundingBox();
      await tap('한가운데 · 촬영 위치 짚기');
      await shot('성막-위치');
      assert.deepEqual(await grid.boundingBox(),start,'성막 사진의 위치도 오답 뒤 고정');
      await tap('가운데 오른쪽 · 촬영 위치 짚기','최현 박사에게 사진 건네기');
      await shot('성막-전달');
      assert.equal(await p.locator('.rv-lab h2').innerText(),'떠난 행렬');
      const label='내 수첩의 시내산 사진첩 열기';
      assert.equal(await R.button(p,'세 친구의 사진첩 열기').count(),0);
      if(!age){
        assert.equal(await R.button(p,label).count(),0);
        console.log('성막 먼저 · 직접 촬영한 성막 그림만 남음');
        return;
      }
      const previous=await road();
      await tap(label);
      await shot('성막-내수첩');
      const cards=p.locator('.rp-sheet strong');
      assert.deepEqual(await cards.allTextContents(),age===1?['내 수첩','내 수첩','내 수첩']:['원정 때 전달','내 수첩']);
      await tap('닫기');
      assert.equal(await p.locator('.rv-lab h2').innerText(),'떠난 행렬');
      assert.deepEqual((await road()).marks,previous.marks);
      assert.equal((await road()).count,previous.count);
      console.log('성막 원본·기존 원정 보존, 시내산 사진 구별');
    };
    if(mode==='tent'&&!age){await tent();assert.deepEqual(errors,[]);return;}
    if (!before && age!==2) {
      await p.locator('.entry-kit-start').tap();
      if (!age) await tap('3개','홈 3개에 끼우기');
      else await tap('왼쪽','왼쪽','신호 보내기');
      await tap('지도에서 확인');
      await shot('00-장비신호');
    }
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    const frame=p.locator('.sf-board');
    async function snap(x,y) {
      await frame.scrollIntoViewIfNeeded();
      const r=await frame.boundingBox();
      await p.touchscreen.tap(r.x+r.width*x,r.y+r.height*y);
      await tap('사진 찍기');
    }
    await snap(.14,.62);
    for(let i=0;i<7;i++)await R.button(p,'필름 왼쪽').click();
    await tap('관측창 고정');
    if(age!==2) await (corner?snap(.84,.17):snap(.48,.78));
    await snap(.84,.69);
    await tap('멀리 선 백성 사진 붙이기');
    await shot('01-시내산');
    if(mode==='tent'){
      // 예전 원정의 전달 사진이 있을 때를 별도 저장으로 재현한다.
      if(age===2)await p.evaluate(()=>{
        const data=JSON.parse(localStorage.getItem('onyou.campaign.v1'));
        data.slots[2].road.marks.photo=BO.returnVoyage.ownPhotos()[0];
        data.slots[2].road.done.lab=true;
        localStorage.setItem('onyou.campaign.v1',JSON.stringify(data));
      });
      await tent();assert.deepEqual(errors,[]);return;
    }
    await tap('금송아지 사건으로');
    await R.calf(p,{slip:true});
    await tap('성막으로 떠나기');
    await p.locator('#road-next').tap();
    await R.tabernacle(p);
    await tap(R.words(age).ready);
    await shot('02-조립전');
    if(age===0 && !before)await workshop(p,shot);
    else await R.assemble(p);
    await shot('03-사진선택');
    assert.equal(await p.locator('.rv-use').count(),age===2?2:3);
    const label=age===2?'멀리 선 백성':'내가 고른 풍경';
    if(corner)await p.setViewportSize({width:390,height:844});
    const selected=await R.choosePhoto(p,label);
    if (!before) assert.equal(await p.locator('.rv-lab h2').innerText(),label);
    if(corner) {
      const spot=R.button(p,'위 오른쪽 · 촬영 위치 짚기');
      const center=async()=>{
        const r=await spot.boundingBox();
        return [r.x+r.width/2,r.y+r.height/2];
      };
      await shot('03a-첫위치');
      const original=await center();
      await tap('가운데 오른쪽 · 촬영 위치 짚기');
      await shot('03b-다른칸');
      const moved=await center();
      console.log('첫 오답 전후 위 오른쪽 위치',original,moved);
      if(!measure)assert.deepEqual(moved,original);
      await p.touchscreen.tap(...original);
      console.log('처음 좌표의 사진 짚기 성공',await R.button(p,'최현 박사에게 사진 건네기').count());
      if(measure && !await R.button(p,'최현 박사에게 사진 건네기').count())await spot.tap();
      await R.button(p,'최현 박사에게 사진 건네기').waitFor();
      await p.setViewportSize(viewport);
    } else {
      await tap('휴와 촬영 위치 찾기');
      await R.labCell(p,{slip:true});
    }
    assert.equal(await R.cropOf(p.locator('.rv-lab')),selected);
    await shot('04-전달전');
    assert.equal((await road()).count,4);
    await tap('최현 박사에게 사진 건네기');
    await p.locator('#road-reward').waitFor();
    assert.equal((await road()).count,5);
    const data=await road();
    await shot('05-전달후');
    console.log('전달 제목',await p.locator('.rv-lab h2').innerText(),data.marks.photo);
    // 전달 위치를 다시 누르는 중복 탭 방지 시간이 지난 뒤 수첩을 연다.
    await p.waitForTimeout(980);
    await tap('수첩에 남은 사진 보기');
    assert.equal(await R.cropOf(p.locator('#road-photo')),selected);
    console.log('기록 제목',await p.locator('#road-photo figcaption').innerText());
    await shot('06-수첩');
    if (!before) await tryAlbum({p,age,tap,shot,data,road});
    assert.deepEqual(errors,[]);
  } catch(e) {
    console.log(errors);
    await p.screenshot({path:path.join(out,'중단.jpg'),quality:75}).catch(()=>{});
    throw e;
  } finally {await ctx.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

async function workshop(p,shot) {
  // 390에서 홈이 오답 안내와 함께 21px 움직였던 경로. 첫 위치를 읽은 뒤 같은 자리로 재시도한다.
  await p.setViewportSize({width:390,height:844});
  const get=name=>p.getByRole('button',{name,exact:true});
  const center=async name=>{
    const r=await get(name).boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const gear=await center('최온의 톱니바퀴'),hole=await center('톱니바퀴 홈');
  const cdp=await p.context().newCDPSession(p);
  async function drag(to) {
    const touch=(type,t)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:t==null?[]:[{
      x:gear.x+(to.x-gear.x)*t,y:gear.y+(to.y-gear.y)*t
    }]});
    await touch('touchStart',0);
    for(let i=1;i<=10;i++)await touch('touchMove',i/10);
    await touch('touchEnd');
  }
  await shot('02a-조립대');
  await drag(await center('등불 유리 홈'));
  await shot('02b-거절');
  const current=await center('톱니바퀴 홈');
  console.log('첫 홈 → 잘못 끼운 뒤',hole,current);
  assert.deepEqual(current,hole);
  assert.match(await p.locator('.rv-feedback').innerText(),/모양/);
  await drag(hole);
  await get('휴의 나침반 바늘').tap();
  assert.equal(await get('휴의 나침반 바늘').getAttribute('aria-pressed'),'true');
  await get('나침반 바늘 홈').tap();
  assert.match(await p.locator('.rv-counter').innerText(),/2 \/ 3/);
  await shot('02c-한번에');
  await get('온우의 등불 유리').tap();
  await get('등불 유리 홈').tap();
  await p.setViewportSize(viewport);
}

async function tryAlbum({p,age,tap,shot,data,road}) {
  const opener='세 친구의 사진첩 열기';
  const issued=async()=>p.evaluate(()=>window.OnyouCampaign.status());
  const studio=p.locator('.rp-album');
  const by=name=>studio.getByRole('button',{name,exact:true});
  const press=name=>age===2?by(name).press('Enter'):by(name).tap();
  const delivered=age===2?'멀리 선 백성 · 아래 오른쪽':corner?'내가 고른 풍경 · 위 오른쪽':'내가 고른 풍경 · 아래 가운데';
  async function checkNote(title) {
    const hint=await studio.locator('.rp-status').boundingBox();
    const button=await studio.locator('.rp-keep').boundingBox();
    console.log(title,'힌트 하단, 도장 상단, 도장 하단',hint.y+hint.height,button.y,button.y+button.height);
    if (!measure) {
      assert(hint.y+hint.height<=button.y,title+' 힌트 가림 없음');
      assert(button.y+button.height<=viewport.height,title+' 도장 가림 없음');
    }
  }
  assert((await p.locator('#road-photo figcaption').innerText()).includes(delivered));
  await tap(opener);
  await shot('07-사진첩');
  const keepBox=await studio.locator('.rp-keep').boundingBox();
  assert(keepBox.y+keepBox.height<=viewport.height,'도장 단추가 첫 화면에 보입니다');
  const first=studio.locator('.rp-sheet button').first();
  assert.equal((await first.innerText()).includes(delivered),age===0);
  assert.match(await studio.locator('.rp-caption').innerText(),[/애굽 일터 신호/,/호렙 신호/,/모형/][age]);
  await press('위 왼쪽에 장비 놓기');
  await press('사진에 도장 찍기');
  assert.match(await studio.locator('.rp-status').innerText(),/빗나갔어요/);
  await shot('08-빗나감');
  await checkNote('오답');
  if (corner) await press('위 오른쪽에 장비 놓기');
  else if (age===2) await press('아래 오른쪽에 장비 놓기');
  else {
    const session=await p.context().newCDPSession(p);
    await studio.locator('.rp-print').scrollIntoViewIfNeeded();
    const r=await studio.locator('.rp-print').boundingBox();
    const drag=async(type,t)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:t===null?[]:[{x:r.x+r.width*(1+2*t)/6,y:r.y+r.height*(1+4*t)/6}]});
    await drag('touchStart',0);
    for(let i=1;i<=10;i++)await drag('touchMove',i/10);
    await drag('touchEnd',null);
  }
  await press('사진에 도장 찍기');
  assert.match(await studio.locator('.rp-total').innerText(),/1 \//);
  assert((await first.innerText()).includes(delivered));
  await shot('09-장비도장');
  await press('다음 사진에 도장 찍기');
  await press('온우');
  await press((age===2?'가운데 왼쪽':'아래 오른쪽')+'에 장비 놓기');
  await shot('10-불빛');
  await press('사진에 도장 찍기');
  assert.equal(await studio.locator('.rp-sheet .rp-stamp').count(),2);
  if (age!==2) {
    await press('다음 사진에 도장 찍기');
    await press(age?'최온':'휴');
    await shot('10a-친구');
    await checkNote('친구 선택');
    await press('가운데 왼쪽에 장비 놓기');
    await press('사진에 도장 찍기');
    assert.equal(await studio.locator('.rp-sheet .rp-stamp').count(),3);
  }
  await shot('11-세친구');
  await checkNote('도장 완료');
  const markers=await studio.locator('.rp-sheet small').allTextContents();
  console.log('사진 도장',markers);
  await press('사진첩 닫기');
  await studio.waitFor({state:'detached'});
  await p.reload();
  await p.locator('#road-album').tap();
  await tap(opener);
  await shot('12-복귀');
  if(age===0) {
    await p.setViewportSize({width:568,height:320});
    await shot('13-가로');
    const button=await studio.locator('.rp-keep').boundingBox();
    assert(button.y+button.height<=320,'가로 도장 단추가 보입니다');
  }
  assert.deepEqual(await studio.locator('.rp-sheet small').allTextContents(),markers);
  await press('닫기');
  assert.deepEqual((await road()).marks.photo,data.marks.photo);
  assert.equal((await road()).count,5);
  const progress=await issued();
  assert.equal(progress.entries,10);
  assert.equal(progress.parts,10);
  console.log('사진, 여정 5/5, 조각과 도감 10/10, 도장 보존');
  await tryLab({p,age,tap,shot,markers});
  if(!age){
    await p.setViewportSize(viewport);
    await tryLab({p,age,tap,shot,markers,prefix:'17'});
  }
  if (age===1) {
    // 보조 저장 시험. 지도에서 다른 나이로 이동한 뒤 별도 원정 창에서 원정 나이만 이전 것으로 바뀐 경우.
    const path=p.url().split('#')[0];
    await p.goto('about:blank');
    await p.goto(path+'#home');
    await tap('단계');
    await p.locator('.tier').nth(2).tap();
    await tap('출발 준비 완료');
    await p.locator('#campaign-open').tap();
    await p.locator('[data-campaign-mission="frogs"]').tap();
    await p.waitForURL(/river-quay.*#frogs/);
    await p.locator('#age1').tap();
    await p.locator('#frogsOpen').tap();
    await p.waitForFunction(()=>window.OnyouCampaign.tier()===1);
    await p.goto('about:blank');
    await p.goto(path+'#campaign');
    await p.locator('#road-album').tap();
    assert((await p.locator('#road-photo figcaption').innerText()).includes(delivered));
    await tap(opener);
    await shot('14-원정나이');
    assert.deepEqual(await studio.locator('.rp-sheet small').allTextContents(),markers);
    assert.equal(await studio.locator('.rp-sheet button').count(),3);
    assert.deepEqual((await road()).marks.photo,data.marks.photo);
    assert.equal(await p.evaluate(()=>BO.app2d.state.tier),'t3');
    await press('온우');
    await press('아래 가운데에 장비 놓기');
    await press('사진에 도장 찍기');
    const book=await p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')));
    assert.equal(book.tier,'t3');
    assert.equal(book.researchPhotos.t3,undefined);
    assert.equal(Object.values(book.researchPhotos.t2).filter(s=>s.actor==='onwoo').length,2);
    console.log('원정 나이만 전환한 뒤 사진과 장비 표식 복원');
    await press('닫기');
    await tryLab({p,age,tap,shot,alternate:true});
  }
}

async function tryLab({p,age,tap,shot,markers,alternate=false,prefix=alternate?'16':'15'}){
  const path=p.url().split('#')[0];
  await p.goto('about:blank');
  await p.goto(path+'#home');
  await p.locator('[data-place=lab]').tap();
  const cards=p.locator('.lab-photos button.campaign-photo');
  assert.equal(await cards.count(),age===2?2:3);
  await cards.last().scrollIntoViewIfNeeded();
  await shot(prefix+'a-연구실');
  const state=async()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).researchPhotos);
  const before=await state();
  for(let i=0;i<await cards.count();i++){
    const card=cards.nth(i),image=await R.cropOf(card);
    if(age===2)await card.press('Enter');else await card.tap();
    const album=p.locator('.rp-album');
    assert.equal(await R.cropOf(album.locator('.rp-sheet [aria-pressed=true]')),image);
    if(markers)assert.deepEqual(await album.locator('.rp-sheet small').allTextContents(),markers);
    if(!i)await shot(prefix+'b-바로열기');
    await tap('선택한 사진 크게 보기');
    const view=p.locator('.rp-view');
    assert.equal(await R.cropOf(view),image);
    await tap('두 배 확대');
    assert.equal(await view.locator('.sf-crop').evaluate(e=>e.style.backgroundSize),'500% 500%');
    assert(await view.evaluate(e=>e.scrollHeight<=e.clientHeight+1),'제목부터 닫기까지 확대창 세로 잘림 없음');
    await shot(prefix+'c-확대'+i);
    await tap('원래 크기');
    assert.equal(await R.cropOf(view),image);
    if(age===2)await p.keyboard.press('Escape');else await tap('사진첩으로');
    await view.waitFor({state:'detached'});
    await tap('닫기');
    await album.waitFor({state:'detached'});
  }
  assert.deepEqual(await state(),before);
  console.log('연구실 사진과 선택·확대·복귀 일치, 도장 불변',await cards.count(),alternate);
}
