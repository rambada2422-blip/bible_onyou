'use strict';
// Chromium 전용 임시 프로필. 빈 로컬 프로필의 브라우저 환경설정에서 실제 기본 배율을 바꾸고 비율과 레이아웃을 모두 확인한다.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./site-server');
const [site,out='dist/check/zoom',filter]=process.argv.slice(2);
const ages=['8~10세','11~13세','14~19세'];
const keyboards=['Enter','Space','Enter'];
async function run(url,width,height,age) {
  const browser=await chromium.launchPersistentContext('',{executablePath:'/usr/bin/chromium',
    headless:true,locale:'ko-KR',viewport:{width,height}});
  const row={width,height,age:ages[age],states:[],errors:[]};
  const id=width+'x'+height+'-t'+(age+1);
  try{
    const [settings]=browser.pages();
    await settings.goto('chrome://settings/appearance');
    const zoomSetting=settings.locator('select#zoomLevel');
    await zoomSetting.waitFor();
    const p=await browser.newPage();
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>row.errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)row.errors.push([r.status(),r.url().slice(-110)]);});
    const find=label=>p.getByRole('button',{name:label,exact:true});
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
    const first=find('탐험 시작');
    await first.waitFor();
    async function zoomTo(factor){
      await zoomSetting.selectOption({label:Math.round(factor*100)+'%'});
      await p.waitForFunction(f=>Math.abs(devicePixelRatio-f)<0.01,factor,{timeout:6000});
      await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    }
    async function measure(name,locator,factor) {
      await locator.waitFor();
      await zoomTo(factor);
      const r=await locator.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
        const controls=[...document.querySelectorAll('button,[role=button],summary')].filter(b=>b.getClientRects().length&&!b.closest('[hidden]'));
        return {dpr:devicePixelRatio,view:[innerWidth,innerHeight],size:[rect.width,rect.height],
          bottom:rect.bottom,onscreen:rect.top>=-1&&rect.bottom<=innerHeight+1&&rect.left>=-1&&rect.right<=innerWidth+1,
          visibleHit:el.contains(hit),horizontal:document.documentElement.scrollWidth-innerWidth,
          clipped:controls.filter(b=>b.clientWidth&&b.scrollWidth>b.clientWidth+2).map(b=>b.innerText.slice(0,32))};
      });
      r.name=name;r.factor=factor;row.states.push(r);
      const ok=Math.abs(width/factor-r.view[0])<=2&&Math.abs(height/factor-r.view[1])<=2&&r.onscreen&&r.visibleHit&&r.horizontal<=2&&!r.clipped.length;
      if(!ok)row.errors.push(name+' '+factor+' 화면 위치·너비');
      if(age===0||!ok||name==='원정')await p.screenshot({path:path.join(out,id+'-'+name+'-'+Math.round(100*factor)+'.jpg'),quality:86,animations:'disabled'});
    }
    async function step(name,loc,index){
      const order=index%2?[1.25,1,.8]:[.8,1,1.25];
      for(const factor of order)await measure(name,loc,factor);
      if(index%2)await loc.click();else await loc.press(keyboards[age]);
    }
    await step('처음',first,0);
    await p.locator('.tier').nth(age).click();
    await p.locator('.char').nth(age).press(keyboards[age]);
    await step('출발',find('출발 준비 완료'),1);
    await step('지도',p.locator('#campaign-open'),2);
    for(const factor of [1.25,1,.8])await measure('원정',p.locator('#campaign-continue'),factor);
    assert((await p.locator('.hub-head .who').innerText()).includes(ages[age]));
    await p.reload();await p.locator('#campaign-continue').waitFor();
    assert((await p.locator('.hub-head .who').innerText()).includes(ages[age]));
    row.resumed=true;
  }catch(e){row.errors.push(e.message.slice(0,350));}
  finally{await browser.close();}
  console.log(id,row.states.length,row.resumed,row.errors);
  return row;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const server=await serve(site),rows=[];
  try{
    for(const [w,h] of [[1366,768],[1920,1080]])for(const age of [0,1,2]){
      if(filter&&!new RegExp(filter).test(w+'-t'+(age+1)))continue;
      rows.push(await run(server.url,w,h,age));
      fs.writeFileSync(path.join(out,'줌.json'),JSON.stringify(rows,null,2));
      if(rows.at(-1).states.length===0)throw Error('확대 실행 자체를 검증하지 못했습니다.');
    }
    assert(rows.length>0&&rows.every(r=>r.resumed&&r.states.length===12&&!r.errors.length));
  }finally{
    server.close();

  }
})().catch(e=>{console.error(e);process.exitCode=1;});
