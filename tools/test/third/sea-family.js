// 홍해 가족 사진. 실제 화면의 입력만으로 촬영, 재구성, 잘못 짚기, 순서 잇기와 복귀를 검사한다.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const [url,out,...args]=process.argv.slice(2);
const modes=args.length?args:['320x568','390x844','1366x768','568x320','480x320','off'];
const shots=[[0,3],[0,1,3],[0,1,2,3]];
async function check(browser,mode){
  const [width,height]=mode==='off'?[360,740]:mode.split('x').map(Number);
  const k=width===320?0:width===390?1:2,n=shots[k].length;
  const desktop=width>900;
  const c=await browser.newContext({viewport:{width,height},hasTouch:!desktop,isMobile:!desktop,
    reducedMotion:width===320?'reduce':'no-preference',
    ...(process.env.RECORD&&mode==='390x844'?{recordVideo:{dir:process.env.RECORD,size:{width,height}}}:{})});
  const p=await c.newPage(),errors=[],requests=[];
  p.setDefaultTimeout(18000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().endsWith('/family.mp4'))requests.push(r.url());});
  const loc=s=>p.locator(s),dialog=loc('.sf-dialog'),video=loc('.sf-view'),crowd=loc('.sea-film');
  const press=x=>desktop?x.press('Enter'):x.tap();
  const touch=x=>press(loc(x));
  const named=name=>press(p.getByRole('button',{name,exact:true}));
  const save=()=>p.evaluate(i=>JSON.parse(localStorage.bo_demo_v1).seaSnapshots?.[i],k);
  const photo=t=>p.screenshot({path:path.join(out,mode+'-'+t+'.jpg'),quality:88});
  const ready=()=>loc('.sf-snap:enabled').waitFor();
  const album=()=>loc('.sf-photo').first().waitFor();
  const quiet=()=>p.waitForFunction(()=>document.querySelector('.sea-film')?.readyState>=2);
  const restore=async()=>{await touch('.sf-enter');await ready();};
  const frame=()=>video.evaluate(v=>Math.min(287,Math.floor(v.currentTime*24+.0001)));
  const bounds=async()=>{
    const box=await dialog.evaluate(d=>{
      const top=d.getBoundingClientRect().top,delta=d.scrollHeight-d.clientHeight,extra=d.scrollWidth-d.clientWidth;
      const outer=d.getBoundingClientRect();
      for(const node of d.querySelectorAll('.sf-collected,.sf-linked')){
        if(!node.offsetWidth)continue;
        const r=node.getBoundingClientRect();
        if(r.left-outer.left<8||outer.right-r.right<8)throw Error('장수와 가장자리 간격 '+[r.left-outer.left,outer.right-r.right]);
      }
      return [Math.round(top),delta,extra,...Array.from(d.querySelectorAll('button,input')).filter(e=>e.offsetWidth).map(e=>e.offsetHeight)];
    });
    console.log(mode,'창 윗선·넘친 높이·넘친 폭·조작 높이',box);
    assert(box[0]>=0&&box[1]<=2&&box[2]<=1&&box.slice(3).every(h=>h>=44),JSON.stringify(box));
  };
  const enter=async()=>{
    await named('홍해 횡단 영상 보기');await quiet();
    await named('건너는 행렬 자세히 보기');await quiet();
    await loc('.sf-enter').waitFor();
  };
  const seek=async target=>{
    const rail=loc('.sf-track input');
    if(desktop){
      await rail.press('Home');
      for(let i=0;i<[1,3,5,8][target];i++)await rail.press('PageUp');
    }else{
      const box=await rail.boundingBox();
      await p.touchscreen.tap(box.x+8+(box.width-16)*[.105,.315,.53,.84][target],box.y+box.height/2);
    }
    await p.waitForFunction(([a,b])=>{
      const v=document.querySelector('.sf-view');
      return !v.seeking&&v.currentTime>=a/24&&v.currentTime<b/24;
    },[[0,60,120,192][target],[60,120,192,288][target]]);
    await ready();
  };
  const pick=i=>touch('.sf-photo[data-shot="'+i+'"]');
  const hashes=()=>loc('.sf-photo').evaluateAll(xs=>xs.map(x=>{
    const cv=x.querySelector('canvas');
    const data=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
    let value=0;
    for(let i=0;i<data.length;i+=4)value=(Math.imul(value,31)+data[i]+data[i+1]+data[i+2])>>>0;
    return x.dataset.shot+'-'+value;
  }).sort());
  try{
    await p.goto(url+'#pillar');await press(loc('.tier').nth(k));await named('출발 준비 완료');
    await p.goto(url+'#redsea-drum');
    const mute=loc('.rs-nav [data-muted]').first();
    if(await mute.getAttribute('data-muted')!=='true')await press(mute);
    await enter();assert(!requests.length);
    if(!await crowd.evaluate(v=>v.paused))await touch('.rs-play');
    const pausedTime=await crowd.evaluate(v=>v.currentTime);
    if(mode==='off'){
      await p.route('**/family.mp4',r=>r.abort());
      await touch('.sf-enter');await p.getByRole('button',{name:'다시 열기'}).waitFor();
      await photo('00-다시열기');await p.unroute('**/family.mp4');await named('다시 열기');await ready();
    }else await restore();
    assert(requests.length>0);
    assert(await crowd.evaluate(v=>v.paused));
    assert(await video.evaluate(v=>v.duration===12&&v.paused&&v.muted));
    await photo('01-준비');await bounds();
    await touch('.sf-caption');assert.equal(await loc('.sf-caption').getAttribute('aria-pressed'),'true');
    assert(await video.evaluate(v=>v.paused));
    await photo('01-선택설명');await bounds();await touch('.sf-caption');
    if(mode==='390x844'){
      await touch('.sf-play');
      await p.waitForFunction(()=>document.querySelector('.sf-view').ended,null,{timeout:45000});
      console.log('원속 끝까지',await video.evaluate(v=>[v.currentTime,v.playbackRate,v.getVideoPlaybackQuality().totalVideoFrames,v.getVideoPlaybackQuality().droppedVideoFrames]));
    }
    if(k===0){
      await seek(1);await touch('.sf-snap');assert.equal(await loc('.sf-count').innerText(),'0 / 2');
      assert.match(await loc('.sf-tip').innerText(),/왼쪽/);
      await photo('02-한번더');
    }
    await loc('.sf-track input').press('End');
    await ready();
    assert.equal(await loc('.sf-preview').getAttribute('aria-busy'),'false');
    for(const i of shots[k].slice().reverse()){
      await seek(i);const before=await frame();await touch('.sf-snap');
      const s=await save();assert.equal(s.photos[i],before);
      await photo('03-'+i);
      if(i===3){
        await touch('.sf-menu');await album();assert.equal(await loc('.sf-photo').count(),1);
        assert.equal(await loc('.sf-collected').innerText(),'모은 사진 1 / '+n);
        assert(await loc('.sf-linked').isHidden());
        await photo('03-한장');await bounds();
        await pick(3);await ready();assert.equal(await frame(),before);
        await touch('.sf-snap');assert((await loc('.sf-tip').innerText()).includes('바꿔'));
      }
    }
    await touch('.sf-menu');await album();
    const first=await hashes();assert.equal(first.length,n);
    assert.equal(new Set(first.map(s=>s.split('-')[1])).size,n);
    assert.equal(await loc('.sf-collected').innerText(),'모은 사진 '+n+' / '+n);
    assert.equal(await loc('.sf-linked').innerText(),'이은 순서 0 / '+n);
    await photo('04-모음');await bounds();await pick(3);assert.equal((await save()).index,0);
    await pick(0);assert.equal((await save()).index,1);
    await p.keyboard.press('Escape');await ready();
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    assert(await loc('.sf-enter').evaluate(e=>document.activeElement===e));
    assert(await crowd.evaluate((v,t)=>v.paused&&Math.abs(v.currentTime-t)<.12,pausedTime));
    await p.reload();await enter();
    if(await crowd.evaluate(v=>v.paused))await touch('.rs-play');
    await p.waitForFunction(()=>!document.querySelector('.sea-film').paused);
    await restore();
    const playingTime=await crowd.evaluate(v=>v.currentTime);
    await touch('.sf-menu');await album();
    const second=await hashes();assert.deepEqual(second,first);assert.equal((await save()).index,1);
    if(width===320){await p.setViewportSize({width:568,height:320});await bounds();}
    for(const i of shots[k].slice(1))await pick(i);
    assert.match(await loc('.sf-tip').innerText(),/출 14:22/);
    assert.equal(await loc('.sf-linked').innerText(),'이은 순서 '+n+' / '+n);
    await photo('05-연결');await bounds();
    await pick(0);await ready();await touch('.sf-back');await dialog.waitFor({state:'detached'});
    assert.match(await loc('.sf-enter').innerText(),/✓/);
    assert.equal((await save()).index,n);
    await p.waitForFunction(()=>document.activeElement===document.querySelector('.rs-play')&&!document.querySelector('.sea-film').paused);
    const seen=await p.evaluate(()=>{
      const v=document.querySelector('.sea-film'),r=v.getBoundingClientRect(),b=document.querySelector('.rs-play').getBoundingClientRect();
      return {top:r.top,center:r.top+r.height/2,button:b.top,end:b.bottom,h:innerHeight,at:v.currentTime};
    });
    console.log('행렬로 복귀',seen);
    assert(seen.center>0&&seen.center<seen.h&&seen.button>=0&&seen.end<=seen.h+1&&seen.at>=playingTime-.12);
    await photo('06-행렬');await touch('.rs-play');assert(await crowd.evaluate(v=>v.paused));
    assert.deepEqual(errors,[]);
    console.log('통과',mode,k+1,'연령',first,second);
  }catch(e){
    console.error(mode,p.url(),(await p.locator('body').innerText()).slice(-320),errors);
    await photo('오류').catch(()=>{});throw e;
  }finally{await c.close();}
}
(async()=>{
  if(!url||!out)throw Error('인수로 게임 주소와 저장 폴더가 필요합니다.');
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
  try{for(const mode of modes)await check(browser,mode);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
