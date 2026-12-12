// 출 40장. 선택 카메라의 두 사진은 지도의 두 표식과 따로 기록돼야 한다.
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [root,out,...list]=process.argv.slice(2);
const sizes=list.length?list:['390x844','320x568','568x320','1366x768','off','slow'];
const file='cloud-lift.mp4';
async function check(browser,mode){
  const [width,height]=mode.includes('x')?mode.split('x').map(Number):[360,740];
  const failed=mode==='off',slow=mode==='slow',desktop=width>=1000,index=width===320?0:width===390?1:2;
  const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:!desktop,isMobile:!desktop,
    reducedMotion:width===320?'reduce':'no-preference',
    ...(mode==='390x844'&&process.env.RECORD?{recordVideo:{dir:process.env.RECORD,size:{width,height}}}:{})});
  const p=await c.newPage(),errors=[],metrics=[],requests=[];
  const loc=s=>p.locator(s),dialog=loc('.cl-view'),film=dialog.locator('video');
  const btn=name=>p.getByRole('button',{name,exact:true});
  const press=async item=>desktop?item.press('Enter'):item.tap();
  const tap=async name=>press(btn(name));
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord);
  const photo=async title=>p.screenshot({path:path.join(out,mode+'-'+title+'.jpg'),quality:90});
  const ready=async()=>loc('.cl-snap:enabled').waitFor();
  const skip=async name=>{await tap(name);await ready();};
  const entries=async()=>{await press(loc('.cl-open'));await dialog.waitFor();};
  const setup=async()=>{
    const r=await dialog.evaluate(el=>({
      overflow:el.scrollWidth-el.clientWidth,view:el.scrollHeight-el.clientHeight,
      small:[...el.querySelectorAll('button,input')].filter(b=>Math.min(b.offsetWidth,b.offsetHeight)<44).map(b=>b.innerText),
      paused:el.querySelector('video').paused,muted:el.querySelector('video').muted
    }));
    metrics.push(r);
    assert(r.overflow<=1&&r.paused&&r.muted);assert.deepEqual(r.small,[]);
  };
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().endsWith(file))requests.push(r.headers().range||'all');});
  p.setDefaultTimeout(20000);p.setDefaultNavigationTimeout(55000);
  let allow=!failed;
  try{
    if(slow||failed)await p.route('**/'+file,async r=>{
      if(!allow){await r.abort();return;}
      if(slow)await new Promise(ok=>setTimeout(ok,2600));
      await r.continue().catch(()=>{});
    });
    await p.goto(root);await tap('소리 끄기');await tap('탐험 시작');
    await press(loc('.tier').nth(index));await tap('출발 준비 완료');await loc('.entry-kit-start').waitFor();
    await p.goto(root+'#tabernacle');await loc('.cl-open').waitFor();
    assert.equal(requests.length,0);
    const before=await save();await entries();
    if(slow){await tap('지도 보기');await dialog.waitFor({state:'detached'});assert.deepEqual(await save(),before);await entries();}
    if(failed){await btn('재시도').waitFor();await photo('01-실패');allow=true;await tap('재시도');}
    await ready();await setup();await photo('02-첫눈');
    if(mode==='390x844'){
      const start=Date.now();await tap('재생');
      await p.waitForFunction(()=>document.querySelector('.cl-view video').currentTime>.5);await tap('멈춤');
      const held=await film.evaluate(f=>f.currentTime);
      await p.waitForTimeout(500);
      assert.equal(await film.evaluate(f=>f.currentTime),held);
      await tap('재생');await btn('다시 보기').waitFor();
      await p.waitForFunction(()=>document.querySelector('.cl-view video').ended);
      const playback=await film.evaluate(f=>({duration:f.duration,rate:f.playbackRate,frames:f.getVideoPlaybackQuality().totalVideoFrames}));
      metrics.push({elapsed:Date.now()-start,playback});
      assert(Math.abs(playback.duration-6)<.08&&playback.rate===1);
      await tap('다시 보기');await btn('멈춤').waitFor();await tap('멈춤');
      await loc('.cl-view input').press('Home');await ready();
    }
    await skip('1초 뒤');await skip('1초 뒤');await tap('지금 찍기');
    assert.match(await loc('.cl-prompt').innerText(),/두 모습 사이/);
    assert.deepEqual(await save(),before);await photo('03-사이');
    await loc('.cl-view input').press('End');await ready();await tap('지금 찍기');
    const late=await save();assert.equal(late.cloudCuts[0],null);assert(late.cloudCuts[1]>=5.9);
    await tap('지금 찍기');assert.deepEqual(await save(),late);
    await loc('.cl-view input').press('Home');await ready();
    await skip('1초 뒤');await skip('1초 뒤');await tap('지금 찍기');
    assert.match(await loc('.cl-prompt').innerText(),/1초 전을 눌러/);
    assert.deepEqual(await save(),late);await photo('03b-처음쪽');
    await tap('지도 보기');await dialog.waitFor({state:'detached'});
    assert(await loc('.cl-open').evaluate(b=>b===document.activeElement));
    await p.reload();await entries();await ready();
    await loc('.cl-view input').press('Home');await ready();await tap('지금 찍기');
    await photo('04-두장');await setup();
    const after=await save();
    assert.equal(after.cloudCuts[0],0);assert(after.cloudCuts[1]>=5.9);
    const {cloudCuts,...rest}=after;assert.deepEqual(rest,before);
    const hashes=()=>loc('.cl-print canvas').evaluateAll(async xs=>Promise.all(xs.map(async cv=>{
      const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256',d))].join('.');
    })));
    const pair=await hashes();assert.notEqual(pair[0],pair[1]);
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    await p.reload();await entries();await ready();assert.deepEqual(await hashes(),pair);
    await press(loc('.cl-print').first());await ready();
    assert((await film.evaluate(f=>f.currentTime))<.1);
    await press(loc('.cl-print').last());await ready();
    assert((await film.evaluate(f=>f.currentTime))>5.9);
    await p.setViewportSize({width:height,height:width});await setup();await photo('05-회전');
    await tap('지도 보기');await dialog.waitFor({state:'detached'});
    assert.deepEqual(await save(),after);
    assert.equal(await loc('.cl-view').count(),0);assert.deepEqual(errors,[]);
    console.log(mode,'사진 두 장·원래 지도·재개·회전 통과',JSON.stringify(metrics));
  }catch(e){await photo('중단');console.error(mode,errors,metrics);throw e;}
  finally{
    await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify({metrics,errors,requests},null,2)+'\n');
    await c.close();
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{for(const mode of sizes)await check(browser,mode);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
