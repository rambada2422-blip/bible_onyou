// 시내산의 두 거리와 산마루, 금송아지 사건의 들은 일·본 일. 저장이나 시계 변경 없이 화면에서 입력한다.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const before=process.argv.includes('--before');
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [tier,[width,height]] of [[390,844],[320,568],[1024,720]].entries()){
      if(process.env.SEA_WIDTH&&Number(process.env.SEA_WIDTH)!==width)continue;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:tier===1?'reduce':'no-preference'});
      const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
      const hit=name=>tier===2?btn(name).press('Enter'):btn(name).tap();
      const cdp=await p.context().newCDPSession(p),errors=[];
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
      p.setDefaultTimeout(16000);
      async function shot(name){
        console.log(width,name);
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'산마루-'+width+'-'+name+'.jpg'),quality:90});
        assert(await q('.wf-scroll').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
        assert.doesNotMatch(await q('.wf-scroll').innerText(),/null|undefined/);
      }
      async function point(n,x=.5,y=.5){
        const r=await n.boundingBox();return {x:r.x+r.width*x,y:r.y+r.height*y};
      }
      const touch=(type,at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at?[at]:[]});
      async function drag(a,b,mid){
        await touch('touchStart',a);
        for(let j=1;j<=8;j++){
          await touch('touchMove',{x:a.x+(b.x-a.x)*j/8,y:a.y+(b.y-a.y)*j/8});
          if(j===4&&mid){
            assert.equal(await q('.cf-lifted').evaluate(n=>getComputedStyle(n).position),'absolute');
            await shot(mid);
          }
        }
        await touch('touchEnd');
      }
      const board=q('.sf-board');
      async function frame(x,y){
        await board.scrollIntoViewIfNeeded();
        const at=await point(board,x,y);await p.touchscreen.tap(at.x,at.y);
      }
      await p.goto(root+'pillar');await q('.tier').nth(tier).tap();await hit('출발 준비 완료');
      if(!process.argv.includes('--calf')){
        await p.goto(root+'sinai');
        await frame(.14,.61);await hit('사진 찍기');
        for(let i=0;i<7;i++)await hit('필름 왼쪽');
        await hit('관측창 고정');
        await frame(.53,.67);await shot('01-가운데');await hit('사진 찍기');await shot('02-촬영');
        if(before){
          assert.equal(await q('.sf-pick').count(),0);await q('.sf-personal').scrollIntoViewIfNeeded();await shot('03-가운데실패');
          await frame(.84,.69);await hit('사진 찍기');
        }
        await hit('멀리 선 백성 사진 붙이기');await shot('04-완료');
        if(!before){
        const tab=q('.sf-pairs summary');
        await tab.tap();await q('.sf-pair-overlay').waitFor();
        if(width===320){
          await shot('04b-좁은화면');
          const r=await btn('이 자리 사진 남기기').boundingBox();assert(r.y+r.height<=height+1);
        }
        await frame(.19,.29);await hit('이 자리 사진 남기기');
        assert.match(await q('.sf-pairs [role=status]').innerText(),/옮겨/);await shot('05-산기슭');
        if(tier===2){
          await board.press('ArrowLeft');await board.press('ArrowRight');
        }
        const points=[[.53,.67],[.84,.69],[.48,.21]],order=tier===1?[2,1,0]:[0,1,2];
        for(const [index,n] of order.entries()){
          await board.scrollIntoViewIfNeeded();
          if(!tier)await drag(await point(board,.23,.44),await point(board,...points[n]));
          else await frame(...points[n]);
          if(tier===2)await board.press('Enter');else await hit('이 자리 사진 남기기');
          assert.match(await tab.innerText(),new RegExp((index+1)+' / 3'));
          if(index===0){
            await p.reload();await q('.sf-pair-overlay').waitFor();
            assert.match(await tab.innerText(),/1 \/ 3/);
          }
          await shot('0'+(6+index)+'-겹침');
        }
        await hit('가운데 길 사진 다시 보기');
        assert.match(await q('.sf-pairs [role=status]').innerText(),/가운데/);
        await hit('오른쪽 무리 사진 다시 보기');
        assert.match(await q('.sf-pairs [role=status]').innerText(),/오른쪽/);
        await tab.tap();await hit('산 앞에 친 장막');await hit('멀리 선 백성');
        await tab.tap();await btn('산마루 사진 다시 보기').waitFor();
        await shot('09-두사진');
        }
      }
      if(!process.argv.includes('--sinai')){
        await p.goto(root+'calf');
        await hit('금고리가 모인 자리 확대');
        for(const name of ['왼쪽','가운데','오른쪽'])await hit(name+' 관찰창 문지르기');
        await hit('기록하고 휴 부르기');
        for(const i of [0,2,1,2])await q('.cf-strip').nth(i).tap();
        await hit('필름 고정하고 온우 부르기');
        if(!before&&tier!==2){
          const area=q('.cf-bar');
          await area.scrollIntoViewIfNeeded();
          await drag(await point(btn('다시 나아가는 모세')),await point(q('.cf-drop')));
          assert.equal(await q('.cf-attached img').count(),0);
          await drag(await point(btn('백성이 가져온 금고리')),await point(q('.cf-drop')),'10-필름');
          assert.equal(await q('.cf-attached img').count(),1);
        }else await hit('백성이 가져온 금고리');
        await hit('산 아래 깨진 두 돌판');await hit('다시 나아가는 모세');
        await hit('현장 수첩에 보관');await shot('11-보관');
        if(!before&&width===320){
          const r=await q('.cf-pocket summary').boundingBox();assert(r.y+r.height<=height+1);
        }
        await q('.cf-pocket summary').tap();await shot('12-구분');
        if(!before){
        const slip=q('.cf-slip'),ear=btn('귀로 들은 일'),eye=btn('눈으로 본 일');
        const mat=q('.cf-mat');
        await mat.scrollIntoViewIfNeeded();
        if(tier===2)await hit('눈으로 본 일');
        else await drag(await point(slip),await point(eye),'13-옮기기');
        assert.match(await q('.cf-pocket [role=status]').innerText(),/32:17/);
        await shot('14-다시');await hit('근거 확인 · 출 32:17');await hit('닫기');
        await mat.scrollIntoViewIfNeeded();
        if(tier===2)await hit('귀로 들은 일');
        else await drag(await point(slip),await point(ear));
        assert.match(await slip.innerText(),/32:19/);await p.reload();
        await q('.cf-pocket summary').tap();await mat.scrollIntoViewIfNeeded();await shot('15-재개');
        assert.match(await slip.innerText(),/32:19/);
        await hit('눈으로 본 일');await hit('귀로 들은 일');
        await q('.cf-bridge').scrollIntoViewIfNeeded();await shot('16-두간구');
        await hit('끝 절부터 나누기');await mat.scrollIntoViewIfNeeded();
        assert.match(await slip.innerText(),/32:19/);
        for(const name of ['눈으로 본 일','귀로 들은 일','귀로 들은 일'])await hit(name);
        await hit('앞 절부터 나누기');await hit('귀로 들은 일');
        assert.match(await slip.innerText(),/32:18/);await p.reload();await q('.cf-pocket summary').tap();
        assert.match(await slip.innerText(),/32:18/);await hit('귀로 들은 일');await hit('눈으로 본 일');
        await btn('앞 절부터 나누기 ✓').waitFor();await btn('끝 절부터 나누기 ✓').waitFor();
        await q('.cf-new-order').scrollIntoViewIfNeeded();await shot('17-두순서');
        await hit('산에서 · 출 32:11');await hit('닫기');await hit('다음 날 · 출 32:32');await hit('닫기');
        await hit('다시 나누기');assert.match(await slip.innerText(),/32:17/);
        }
      }
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
