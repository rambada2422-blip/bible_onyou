// 어린 연령의 휴 역할로 틀린 뒤 자동 도움말을 기다린다. 슬라이더 원래 자리에서 같은 동작을 다시 한다.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const before=process.argv.includes('--before');
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#';
    for(const [width,height] of [[390,844],[320,568]]){
      if(before&&width===320)continue;
      const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
      p.setDefaultTimeout(22000);
      const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
      const hit=name=>btn(name).tap();
      const shot=name=>process.env.SEA_EVIDENCE&&p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'휴눈금-'+width+'-'+name+'.jpg'),quality:90});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.goto(root+'pillar');await q('.tier').first().tap();await hit('출발 준비 완료');
      await p.goto(root+'manna-rest');await q('.wf-pin').tap();await hit('접사 렌즈로 살펴보기');
      await hit('다른 친구로 다시 하기');await hit('휴 · 장비 맞추기');await q('.wf-pin').tap();
      const dial=q('.wf-adjust input');await btn('장비 고정').scrollIntoViewIfNeeded();
      const a=await dial.boundingBox();await shot('1-처음');
      await hit('장비 고정');const answer=await q('.wf-status').innerText();await shot('2-다시');
      await q('.wf-thought').waitFor();await shot('3-안내');
      const b=await dial.boundingBox();
      console.log(width,'힌트 전후 Y',a.y,b.y,'차이',b.y-a.y,answer);
      await p.touchscreen.tap(a.x+a.width-8,a.y+a.height/2);
      await shot('4-터치');
      console.log(width,'처음 위치 터치 후',await dial.inputValue());
      if(!before){
        assert(Math.abs(b.y-a.y)<=1);assert.match(answer,/오른쪽이에요/);
        assert.equal(await dial.inputValue(),'2');await hit('장비 고정');
        await btn('다른 친구로 다시 하기').waitFor();await shot('5-완료');
      }
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
