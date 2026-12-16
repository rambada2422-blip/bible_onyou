'use strict';
// 선택 영상은 화면 조작으로만 접근한다. 진행과 소지품은 바꾸지 않고 저장 결과만 관찰한다.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [root,out,...list]=process.argv.slice(2);
const sizes=list.length?list:['390x844','320x568','568x320','1366x768','off','slow'];
const file='morning-dew.mp4';
async function check(browser,mode){
  const [width,height]=mode.includes('x')?mode.split('x').map(Number):[360,740];
  const failed=mode==='off',slow=mode==='slow',desktop=width>=1000;
  const context=await browser.newContext({viewport:{width,height},hasTouch:!desktop,isMobile:!desktop,reducedMotion:width===320?'reduce':'no-preference',
    ...(mode==='390x844'&&process.env.RECORD?{recordVideo:{dir:process.env.RECORD,size:{width,height}}}:{})});
  const p=await context.newPage(),errors=[],metrics=[],requests=[];
  const el=s=>p.locator(s),dialog=el('.dew-view'),film=el('.dew-view video');
  const btn=name=>p.getByRole('button',{name,exact:true});
  const act=async item=>desktop?item.press('Enter'):item.tap();
  const tap=async name=>act(btn(name));
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().endsWith(file))requests.push(r.headers().range||'all');});
  let allow=!failed;
  if(failed||slow)await p.route('**/'+file,async r=>{
    if(!allow)return r.abort();
    if(slow)await new Promise(resolve=>setTimeout(resolve,3300));
    await r.continue().catch(()=>{});
  });
  p.setDefaultTimeout(13500);
  const shot=async title=>p.screenshot({path:path.join(out,mode+'-'+title+'.jpg'),quality:85});
  const seen=async item=>item.waitFor({state:'visible'});
  const frame=()=>film.evaluate(v=>({seconds:v.currentTime,paused:v.paused,rate:v.playbackRate,muted:v.muted,
      ended:v.ended,duration:v.duration,ready:v.readyState,width:v.videoWidth,height:v.videoHeight,quality:v.getVideoPlaybackQuality().totalVideoFrames}));
  const area=async label=>{
    const m=await dialog.evaluate(d=>{
      const visible=[...d.querySelectorAll('input,button')].map(x=>x.getBoundingClientRect()).filter(r=>r.width*r.height);
      const rect=d.getBoundingClientRect(),v=d.querySelector('video').getBoundingClientRect();
      return {count:visible.length,text:d.innerText.replace(/\s/g,'').length,least:Math.min(...visible.map(r=>Math.min(r.height,r.width))),
        clip:d.scrollWidth-d.clientWidth,below:Math.round(Math.max(...visible.map(r=>r.bottom))-rect.bottom),
        width:v.width,height:v.height};
    });
    metrics.push({label,...m});console.log(mode,label,m);
    assert(m.count<=5&&m.text<=120&&m.least>=43.95&&m.clip<=1&&m.width>0&&m.height>0);
    if(height>=568)assert(m.below<=1,'화면 밑 단추 '+m.below);
  };
  const start=async()=>{await act(el('.dew-open'));await seen(dialog);};
  const exit=async()=>{
    await act(dialog.locator('.dew-exit'));
    await dialog.waitFor({state:'detached'});
    assert.equal(await el('video').count(),0);
    assert(await el('.dew-open').evaluate(e=>e===document.activeElement));
  };
  try{
    await p.goto(root+'#pillar');
    await act(el('.tier').first());await tap('출발 준비 완료');
    await p.goto(root+'#manna');
    await act(el('.wf-pin'));await tap('접사 렌즈로 살펴보기');await seen(el('.dew-open'));
    await shot('01-관찰경');
    assert.equal(requests.length,0,'선택하기 전 다운로드');
    await start();
    if(slow){
      await exit();await p.waitForTimeout(3650);assert.equal(await el('video').count(),0);
      await shot('02-건너뜀');
    }
    if(failed){
      await seen(btn('다시 열기'));await area('오류');await shot('02-오류');
      allow=true;await tap('다시 열기');
    }
    if(!slow){
      await p.waitForFunction(()=>document.querySelector('.dew-view video')?.currentTime>.12);
      await area('시작');await shot('02-아침');
      if(mode==='390x844'){
        await p.waitForFunction(()=>document.querySelector('.dew-view video')?.ended);
        const record=await frame();
        assert(record.muted&&record.rate===1&&Math.abs(record.duration-10)<.05);
        metrics.push(record);console.log('전편',record);
        await tap('다시 보기');await p.waitForFunction(()=>document.querySelector('.dew-view video')?.currentTime>.1);
      }
      await tap('멈추기');
      const n=(await frame()).seconds;
      await p.waitForTimeout(350);
      assert(Math.abs((await frame()).seconds-n)<.07);
      await tap('이슬');await tap('알갱이');
      await p.waitForFunction(()=>{const v=document.querySelector('.dew-view video');return v.currentTime>8&&!v.seeking;});
      await tap('무늬 찾기');
      assert.match(await el('.dew-stamp strong').innerText(),/탐험대가 그린 그릇.*흰 테 바로 밑/);
      await tap('노란 세모');
      assert.match(await el('.dew-clue').innerText(),/바로 밑/);
      await area('다시');await shot('03-무늬');
      assert.equal(await p.evaluate(()=>BO.app2d.state.wilderness.dewStripe===true),false);
      await tap('푸른 두 줄');await area('발견');await shot('04-찍기');
      await tap('영상 보기');await exit();
      await p.reload();
      assert.equal(await p.evaluate(()=>BO.app2d.state.wilderness.dewStripe),true);
      if(!await el('.wf-dialog').count())await tap('접사 렌즈로 살펴보기');
      await start();await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    }
    const slider=p.getByRole('slider',{name:'이슬 전후 사진 비교선'});
    await slider.press('End');await tap('알갱이 위치 기록');
    await el('.wf-dialog').waitFor({state:'detached'});
    const map=el('.wf-stops > summary').filter({hasText:'지도·놀이'});
    if(!(await el('.wf-map-stop [data-game=manna]').isVisible()))await act(map);
    assert.equal(await el('.wf-stops').evaluate(e=>e.open),true);
    await seen(el('.wf-map-stop [data-game=manna]'));
    async function stripes(selector){
      const bowls=el(selector+' .wf-bowl');
      await seen(bowls.first());
      const marks=await bowls.evaluateAll(nodes=>nodes.map(e=>({
        saved:e.classList.contains('dew-pattern'),
        visible:getComputedStyle(e).backgroundImage.includes('rgb(35, 78, 80)'),
        described:e.getAttribute('aria-label')?.includes('푸른 두 줄 무늬')
      })));
      assert.equal(marks.length,3);
      assert(marks.every(m=>m.saved===!slow && m.visible===!slow && m.described===!slow),
        selector+' 그릇에 남은 두 줄 '+JSON.stringify(marks));
      console.log(mode,selector,'표시와 설명 일치',marks.filter(m=>m.visible).length);
    }
    await stripes('.wf-live-panel');
    await shot('04b-지도그릇');
    await act(el('.wf-map-stop [data-game=manna]'));
    await stripes('.wf-dialog');
    await seen(el('.wf-bowl').first());
    assert.equal(await el('.wf-bowl.dew-pattern').count(),slow?0:3);
    for(const who of ['최온','휴','온우'])await tap(who+' 그릇');
    assert.match(await el('.wf-game-message').innerText(),/나눴어요/);
    await shot('05-세그릇');assert.deepEqual(errors,[]);
    console.log(mode,'관찰경과 수첩 복귀 통과',requests);
  }catch(e){
    await shot('실패');console.error(mode,errors);throw e;
  }finally{
    await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify({metrics,errors,requests},null,2)+'\n');
    await context.close();
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{for(const mode of sizes)await check(browser,mode);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
