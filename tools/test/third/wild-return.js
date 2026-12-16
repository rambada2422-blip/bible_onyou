// 빈 브라우저에서 장면별 입구를 사용. 진행 기록, 시간, 게임 함수는 건드리지 않는다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
const path=require('node:path');
const fs=require('node:fs');
const out=process.env.SEA_EVIDENCE;
const mode=process.argv[2]||'phone';
const opt=mode==='small'?{width:320,height:568}:mode==='desk'?{width:1280,height:800}:{width:390,height:844};
async function run(browser){
  const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+(process.env.SEA_ENTRY||'/preview.html');
  const page=await browser.newPage({viewport:opt,hasTouch:true,reducedMotion:mode==='small'?'reduce':'no-preference',
    ...(process.env.SEA_VIDEO?{recordVideo:{dir:process.env.SEA_VIDEO,size:opt}}:{})});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  const get=sel=>page.locator(sel);
  const b=name=>page.getByRole('button',{name,exact:true});
  const tap=name=>mode==='desk'?b(name).press('Enter'):b(name).tap();
  const snap=async name=>{
    const split=await page.evaluate(()=>[...document.querySelectorAll('dialog[open],body')].map(n=>n.scrollWidth-n.clientWidth));
    assert(split.every(n=>n<=2),name+' 가로 넘침 '+split);
    if(out)await page.screenshot({path:path.join(out,'답사-'+mode+'-'+name+'.jpg'),quality:88});
    console.log(name);
  };
  const drag=async(from,to)=>{
    const a=await from.boundingBox(),z=await to.boundingBox();
    await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
    await page.mouse.move(z.x+z.width/2,z.y+z.height/2,{steps:8});await page.mouse.up();
  };
  const go=async hash=>{await page.goto(root+'#'+hash);};
  try{
    console.log('Chromium',browser.version(),opt,root,mode);
    if(process.argv.includes('--records')){
      await go('elim-record');
      await tap('물결이 보이는 샘 짚기');
      await page.getByRole('slider',{name:'두 풍경 겹쳐 보기'}).press('End');
      await tap('물가의 장막 짚기');
      await get('.elim-groups summary').tap();
      await tap('기록 대조');assert.equal(await get('.elim-missed').count(),1);
      for(const row of await get('.elim-row').all())await row.tap();
      await tap('기록 대조');assert.match(await get('.elim-groups').innerText(),/70그루/);
      await snap('13-기호세기');
      await page.reload();assert.match(await get('.elim-groups summary').innerText(),/✓/);
      await go('tablets');
      for(const name of ['산 아래 백성','두 돌판','모세의 얼굴']){
        await tap(name);await tap(name+' 수첩에 찍기');
      }
      assert.equal(await get('.ts-memory-card').count(),3);
      await get('.ts-memory-strip').scrollIntoViewIfNeeded();await snap('14-돌판사진');
      await tap('산 아래 백성 사진 다시 보기');assert.match(await get('.ts-status').innerText(),/34:30/);
      await go('curtains');
      await tap('고리 있는 가장자리 확대');
      const frame=get('.cs-frame'),hook=get('.cs-hook'),loop=get('.cs-loop');
      for(let i=0;i<4;i++)await tap('아래로');
      await hook.waitFor();await snap('15-금갈고리');
      if(mode==='phone'){
        await drag(hook,b('아래로'));
        assert.equal(await frame.getAttribute('data-view'),'edge');
        await drag(hook,loop);
      }else await tap('금 갈고리');
      await get('.cs-frame[data-view="joined"]').waitFor();
      await page.waitForTimeout(600);await snap('16-성막천');
      await go('calf');
      await tap('금고리가 모인 자리 확대');
      for(const w of ['왼쪽','가운데','오른쪽'])await tap(w+' 관찰창 문지르기');
      await tap('기록하고 휴 부르기');
      for(const i of [0,2,1,2])await get('.cf-strip').nth(i).tap();
      await tap('필름 고정하고 온우 부르기');
      for(const name of ['백성이 가져온 금고리','산 아래 깨진 두 돌판','다시 나아가는 모세'])await tap(name);
      await tap('현장 수첩에 보관');
      await get('.cf-pocket summary').tap();await tap('눈으로 본 일');
      assert.match(await get('.cf-pocket').innerText(),/32:17/);
      await tap('귀로 들은 일');await tap('눈으로 본 일');
      await page.reload();await get('.cf-pocket summary').tap();
      await tap('귀로 들은 일');await get('.cf-bridge').scrollIntoViewIfNeeded();await snap('17-두기록');
      await tap('산에서 · 출 32:11');
      await get('.wf-dialog').waitFor();
      await tap('닫기');await tap('다음 날 · 출 32:32');await tap('닫기');
      assert.deepEqual(errors,[]);console.log('엘림 기호·돌판 확대·성막 고리·금송아지 관찰 대조 통과');return;
    }
    await go('pillar');await get('.tier').first().tap();await tap('출발 준비 완료');
    await tap('휴의 관찰경 열기');
    await page.getByRole('slider',{name:'관찰경 시선'}).press('End');
    await tap('사진 찍기');await tap('같은 길 밤에 보기');await tap('사진 찍기');
    await tap('낮과 밤 겹쳐 보기');
    await page.getByRole('slider',{name:'낮밤 비교선'}).press('ArrowRight');
    await snap('01-낮과밤');
    await tap('관찰경으로 돌아가기');await tap('광야로 돌아가기');
    await go('wilderness');
    for(const [id,next] of [['marah','엘림의 샘'],['elim','만나를 거두는 아침'],['manna','여섯째 날과 일곱째 날'],['sabbath','반석에서 흐른 물']]){
      await get('.wf-pin').tap();await tap('접사 렌즈로 살펴보기');
      if(id==='manna'){
        await page.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');
        await tap('알갱이 위치 기록');await get('.wf-dialog').waitFor({state:'detached'});
      }
      const map=page.getByText('지도·놀이',{exact:true});
      await map.tap();
      const game=get('.wf-map-stop [data-game="'+id+'"]');
      if(id==='sabbath')await snap('02-지도');
      await game.tap();
      const status=get('.wf-game-message');
      if(id==='marah'){
        await page.getByRole('slider',{name:'마라의 전후 사진 비교선'}).press('End');
        await tap('물가의 사람들 확인');assert.match(await status.innerText(),/사람/);
        await tap('물결 속 나무 확인');assert.match(await status.innerText(),/나무/);
        await snap('03-마라');
      }else if(id==='elim'){
        if(mode==='phone'){
          await drag(b('최온 그늘로 부르기'),b('온우 그늘로 부르기'));assert.match(await status.innerText(),/해가/);
          await drag(b('최온 그늘로 부르기'),get('.wf-branch-shade'));
        }else await tap('최온 그늘로 부르기');
        await tap('휴 그늘로 부르기');await tap('온우 그늘로 부르기');
        assert.match(await status.innerText(),/세 친구/);await snap('04-엘림');
        await tap('다시 해 보기');await tap('샘에 그늘막 펴기');
        for(const name of ['최온','휴','온우'])await tap(name+' 그늘로 부르기');
        assert.match(await status.innerText(),/그늘막/);await snap('04b-그늘막');
      }else if(id==='manna'){
        if(mode==='phone')await drag(get('.wf-handful'),b('최온 그릇'));
        else await tap('최온 그릇');
        await tap('최온 그릇');assert.match(await status.innerText(),/빈 그릇/);
        await tap('휴 그릇');await tap('온우 그릇');assert.match(await status.innerText(),/나눴어요/);
        await snap('05-만나');
      }else{
        await tap('오늘 그릇');assert.match(await status.innerText(),/두 몫/);
        await tap('내일 그릇');assert.match(await status.innerText(),/남겼어요/);await snap('06-두날');
        await tap('다시 해 보기');await tap('내일 그릇');assert.match(await status.innerText(),/남겼어요/);
      }
      await tap('닫기');await get('.wf-dialog').waitFor({state:'detached'});
      assert.match(await game.innerText(),/✓/);await tap(next+' 답사하기');
    }
    await tap('빈 항아리 살피기');await tap('기록하고 휴 부르기');
    await tap('다른 친구로 다시 하기');await tap('온우 · 물길 그리기');
    await tap('반석의 물줄기 살피기');assert.match(await get('.rp-feedback').innerText(),/먼저/);
    for(const name of ['물을 뜨는 자리','자갈 사이 여울','반석의 물줄기'])await tap(name+' 살피기');
    assert.match(await get('.rp-feedback').innerText(),/흘러요/);
    if(mode==='small')assert.equal(await get('.rp-flow').count(),0);
    await snap('07-물길');await tap('물길을 수첩에 보관');
    await go('sinai-camp');
    await get('.sf-board').tap();await tap('사진 찍기');
    await page.getByText('내가 고른 풍경 · 한가운데').waitFor();await snap('08-시내산');
    await go('tabernacle');
    await tap('머문 진영에 표식 찍기');await tap('떠난 때');await tap('길 위의 행렬에 표식 찍기');
    await get('.tent-packing summary').tap();await tap('돗자리 펴 두기');
    await tap('돗자리 말아 메기');await snap('09-성막');await tap('돗자리 펴 두기');
    assert.match(await get('.tent-packing summary').innerText(),/2\/2/);
    await tap('타임머신 타고 돌아갈 준비');
    await tap('최온의 톱니바퀴');await tap('나침반 바늘 홈');
    assert.match(await get('.rv-feedback').innerText(),/모양/);await snap('10-조립');
    if(mode==='phone')await drag(b('최온의 톱니바퀴'),b('톱니바퀴 홈'));else await tap('톱니바퀴 홈');
    await b('톱니바퀴 조립됨').waitFor();await page.reload();await b('톱니바퀴 조립됨').waitFor();
    await tap('휴의 나침반 바늘');await tap('나침반 바늘 홈');await tap('온우의 등불 유리');await tap('등불 유리 홈');
    await get('.rv-use').tap();await tap('휴와 촬영 위치 찾기');
    assert.match(await get('.rv-feedback').innerText(),/가운데/);
    await tap('위 왼쪽 · 촬영 위치 짚기');
    assert.match(await get('.rv-feedback').innerText(),/아래쪽/);await snap('11-두사진');
    await tap('한가운데 · 촬영 위치 짚기');await tap('최현 박사에게 사진 건네기');
    await get('.rv-pinned').waitFor();await page.reload();await get('.rv-pinned').waitFor();
    assert.match(await get('.rv-guide').innerText(),/수첩에 남았어요/);await snap('12-연구실');
    assert.deepEqual(errors,[]);console.log('관찰경·광야·시내산·성막·연구실 통과');
  }catch(e){
    console.error((await page.locator('body').innerText()).slice(-600));
    if(out)await page.screenshot({path:path.join(out,'답사-'+mode+'-확인.jpg')});throw e;
  }finally{await page.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
