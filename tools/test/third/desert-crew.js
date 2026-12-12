// 8~10세 역할별로 현장을 다시 방문한다. 저장이나 시계를 조작하지 않고 화면과 실제 입력만 사용한다.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {gameOrigin}=require('../game-server');
const old=process.argv.includes('--before');
const width=Number(process.env.SEA_WIDTH)||390;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    const page=await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
    const btn=name=>page.getByRole('button',{name,exact:true}),hit=name=>btn(name).tap();
    const node=s=>page.locator(s);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
    async function shot(label){
      if(/최온|휴|온우/.test(label))await page.waitForTimeout(1850);
      if(process.env.SEA_EVIDENCE)await page.screenshot({path:path.join(process.env.SEA_EVIDENCE,'친구-'+width+'-'+label+'.jpg'),quality:88});
      console.log(label);
    }
    await page.goto(root+'pillar');await node('.tier').first().tap();await hit('출발 준비 완료');
    await page.goto(root+'wilderness');
    for(const [stage,next] of [['마라','엘림의 샘'],['엘림','만나를 거두는 아침'],['만나','여섯째 날과 일곱째 날'],['두날','반석에서 흐른 물']]){
      await node('.wf-pin').tap();
      await shot(stage+'-도착');
      if(!old&&stage!=='만나'){
        const slider=page.getByRole('slider',{name:'크게 볼 사진 고르기'});
        assert.equal(await node('.wf-near-pair figure').count(),2);
        if(stage==='마라')await slider.press('Home');
        else if(stage==='엘림')await slider.press('End');
        else if(width===320){
          const r=await slider.boundingBox();await page.touchscreen.tap(r.x+r.width*.95,r.y+21);
          await page.reload();
          assert.equal(await node('.wf-focused figcaption').innerText(),'일곱째');
        }
      }
      await hit('접사 렌즈로 살펴보기');
      if(stage==='만나'){
        await page.getByRole('slider',{name:'이슬 전후 사진 비교선'}).press('End');
        await hit('알갱이 위치 기록');await node('.wf-dialog').waitFor({state:'detached'});
      }
      await btn('다른 친구로 다시 하기').waitFor();
      await shot(stage+'-최온');
      if(!old&&stage!=='만나'){
        const labels={'마라':'백성 사진','엘림':'장막 사진','두날':width===320?'일곱째 사진':'두 사진'};
        assert.equal(await node('.wf-relay-mine span').innerText(),labels[stage]);
        assert.equal(await node('.wf-answer b').innerText(),'휴');
        assert.equal(await node('.wf-near-done figure').count(),2);
      }
      console.log(await node('.wf-relay').innerText());
      await hit(next+' 답사하기');
    }
    await hit('빈 항아리 살피기');await hit('기록하고 휴 부르기');await shot('반석-최온');console.log(await node('.wf-relay').innerText());
    if(!old){
      assert.equal(await node('.wf-answer b').innerText(),'휴');
      assert.match(await node('.wf-answer span').innerText(),/물소리/);
    }
    await hit('다른 친구로 다시 하기');await hit('휴 · 물소리 듣기');
    await node('.rp-scene .rp-board').tap({position:{x:width*.1,y:65}});
    await hit('녹음하고 온우 부르기');await btn('다른 친구로 다시 하기').waitFor();await shot('반석-휴');
    console.log(await node('.wf-relay').innerText());
    if(!old){
      assert.equal(await node('.wf-answer b').innerText(),'온우');
      assert.match(await node('.wf-answer span').innerText(),/물길/);
      await hit('다른 친구로 다시 하기');await hit('온우 · 물길 그리기');
      for(const name of ['물을 뜨는 자리','자갈 사이 여울','반석의 물줄기'])await hit(name+' 살피기');
      await hit('물길을 수첩에 보관');await page.reload();
      assert.equal(await node('.wf-answer b').innerText(),'최온');await shot('반석-온우');
    }
    await page.goto(root+'tabernacle');await hit('머문 진영에 표식 찍기');await hit('떠난 때');await hit('길 위의 행렬에 표식 찍기');
    await node('.tent-packing summary').tap();await btn('돗자리 펴 두기').scrollIntoViewIfNeeded();
    async function contrast(name){
      const ratio=await btn(name).evaluate(b=>{
        function y(rgb){
          const [r,g,z]=rgb.match(/\d+/g).map(n=>n/255).map(c=>c<.04045?c/12.92:((c+.055)/1.055)**2.4);
          return r*.2126+g*.7152+z*.0722+.05;
        }
        const fg=y(getComputedStyle(b).color),bg=y(getComputedStyle(b).backgroundColor);
        return Math.max(fg,bg)/Math.min(fg,bg);
      });
      console.log(name,'명암비',ratio.toFixed(2));if(!old)assert(ratio>=4.5);
    }
    await shot('성막-출발');await contrast('돗자리 펴 두기');await contrast('돗자리 말아 메기');
    await hit('돗자리 펴 두기');await hit('돗자리 말아 메기');await shot('성막-쉼');
    await hit('돗자리 펴 두기');await shot('성막-완료');await contrast('한 번 더');
    await hit('한 번 더');assert.match(await node('.tent-packing summary').innerText(),/0\/2/);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
