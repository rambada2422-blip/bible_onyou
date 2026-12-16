'use strict';
// 공개 주소의 설정 전달. 본문에 들어가기 전에도 선택한 정보가 이미 반영되어야 한다.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const home=process.argv[2]||await gameOrigin(browser);
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const status=()=>page.evaluate(()=>{
      const save=JSON.parse(localStorage.getItem('onyou.nile-quay.v1'));
      return {age:save.age,button:document.querySelector('[id^=age][aria-pressed=true]')?.id,sound:save.sound,
        tier:new URL(location).searchParams.has('tier'),hash:location.hash};
    });
    for(const [id,tier,sound,hash] of [[0,'young',false,''],[2,'older',false,'#quay'],[1,'middle',true,''],[0,'young',false,'#frogs'],[2,'older',true,'#dust8'],[1,'middle',false,'#pasture9']]){
      await page.goto(home+'/river-quay.html?tier='+tier+'&sound='+(sound?'on':'off')+hash);
      console.log(tier,hash||'부두 바로가기',await status());
      assert.deepEqual(await status(),{age:id,button:'age'+id,sound,tier:false,hash});
      await page.reload();
      assert.deepEqual(await status(),{age:id,button:'age'+id,sound,tier:false,hash});
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
