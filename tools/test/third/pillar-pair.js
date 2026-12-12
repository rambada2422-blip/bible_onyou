// 세로로 올린 관찰경과 가로로 민 비교선이 회전·다시 열기 뒤에도 같은 사진을 가리켜야 한다.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path');
const [url,out,...modes]=process.argv.slice(2);
async function check(browser,name){
  const [width,height]=name.split('x').map(Number);
  const desktop=width>970;
  const p=await browser.newPage({viewport:{width,height},isMobile:!desktop,hasTouch:!desktop});
  const loc=s=>p.locator(s);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const hit=x=>desktop?x.press('Enter'):x.tap();
  const tap=s=>hit(btn(s));
  const dlg=loc('.pillar-lens');
  const images=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).pillarPhotos);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const shot=async stage=>{
    await p.screenshot({path:path.join(out,name+'-'+stage+'.jpg'),quality:90});
    const box=await dlg.evaluate(d=>{
      const controls=[...d.querySelectorAll('input,button')].filter(b=>b.offsetWidth&&!b.disabled);
      return {t:d.scrollTop,h:d.scrollHeight-d.clientHeight,w:d.scrollWidth-d.clientWidth,
        missed:controls.filter(b=>{const r=b.getBoundingClientRect();return r.height<44||r.width<44||
          !b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}).map(b=>b.textContent||b.type)};
    });
    console.log(name,stage,JSON.stringify(box));
    if(process.env.BEFORE)return;
    assert.equal(box.w,0);
    const vp=p.viewportSize();
    if((vp.width>=540&&vp.height<=510)||(vp.width>=320&&vp.height>=568&&vp.height<=760&&vp.height>vp.width)){
      assert(box.h<=2,'잘린 높이 '+box.h);assert.deepEqual(box.missed,[]);
    }
  };
  const drag=async horizontal=>{
    const frame=loc('.pillar-frame');
    await frame.scrollIntoViewIfNeeded();
    const cd=await p.context().newCDPSession(p);
    const r=await frame.boundingBox();
    for(const pos of [0,.25,.55,.85,1]){
      await cd.send('Input.dispatchTouchEvent',{type:pos===0?'touchStart':'touchMove',
        touchPoints:[{x:r.x+r.width*(horizontal?.1+.81*pos:.5),y:r.y+r.height*(horizontal?.5:.92-.82*pos)}]});
    }
    await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cd.detach();
  };
  try{
    await p.goto(url+'#pillar');
    if(process.env.PAIR_CSS)await p.addStyleTag({path:process.env.PAIR_CSS});
    await hit(loc('.tier').nth(width<=568?0:width<=800?1:2));await tap('출발 준비 완료');
    await tap('휴의 관찰경 열기');await tap('사진 찍기');
    assert(await btn('낮 · 구름 기둥 빈 사진칸').isDisabled());await shot('01-가까운길');
    if(desktop)await p.getByRole('slider').press('End');else await drag(false);
    await tap('사진 찍기');await tap('같은 길 밤에 보기');await tap('사진 찍기');
    const pair=await images();assert(pair.every(n=>n>=72));
    await shot('02-낮밤');
    await tap('낮과 밤 겹쳐 보기');
    if(desktop)await p.getByRole('slider').press('End');else await drag(true);
    assert(Number(await p.getByRole('slider').inputValue())>=85);
    await shot('03-대조');
    await tap('관찰경으로 돌아가기');
    await tap('밤 · 불 기둥 사진 다시 보기');
    if(!desktop)await p.setViewportSize({width:height,height:width});
    await shot('04-회전');await tap('낮 · 구름 기둥 사진 다시 보기');
    await tap('광야로 돌아가기');await dlg.waitFor({state:'detached'});
    await p.reload();
    if(process.env.PAIR_CSS)await p.addStyleTag({path:process.env.PAIR_CSS});
    await tap('휴의 관찰경 열기');
    await btn('낮과 밤 겹쳐 보기').waitFor();
    assert.deepEqual(await images(),pair);await shot('05-재개');
    await tap('두 사진의 말씀 인장 · 출 13:22');
    await btn('닫기').waitFor();await tap('닫기');
    await tap('광야로 돌아가기');assert.deepEqual(errors,[]);
    console.log(name,'통과',pair);
  }catch(e){
    console.error(name,errors,(await loc('body').innerText()).slice(-240));
    await p.screenshot({path:path.join(out,name+'-중단.jpg')});throw e;
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try{for(const mode of modes.length?modes:['568x320','740x360','844x390','320x568','1366x768'])await check(browser,mode);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
