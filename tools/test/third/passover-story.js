// 『탐험대 이야기』 유월절 집. 버튼과 손가락으로 열고, 장면 시각과 음향은 읽기만 한다.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter}=require('../scene-music');
const output=process.argv[2],record=process.env.NIGHT_RECORD;
async function play(browser,home,[tier,width,height]){
  const viewport={width,height}, full=width===390,reduced=width===320;
  const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:width<1000,
    reducedMotion:reduced?'reduce':'no-preference',
    ...(full&&record?{recordVideo:{dir:record,size:viewport}}:{})});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>errors.push(e.message));
  await attachScoreMeter(p);
  const by=name=>p.getByRole('button',{name,exact:true}),tap=name=>by(name).tap();
  const open=p.locator('.po-night-open'),dialog=p.locator('dialog.po-night');
  const slider=dialog.getByRole('slider'),music=()=>p.waitForFunction(()=>readScore().some(s=>!s.ended&&s.peak>.001&&s.state==='running'));
  const silent=()=>p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
  const paused=()=>p.locator('.po-night[data-playing=false]').waitFor();
  const closed=()=>dialog.waitFor({state:'detached'});
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).passover);
  async function capture(name){
    const data=await dialog.evaluate(d=>{
      const rect=d.getBoundingClientRect(),cut=[];
      for(const b of d.querySelectorAll('button,input,p')){
        if(b.hidden)continue;
        const r=b.getBoundingClientRect();
        if(r.left<rect.left||r.top<rect.top||r.right>rect.right||r.bottom>rect.bottom||
           b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||
           (b.tagName==='BUTTON'&&(r.width<43||r.height<43||
           document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==b))){
          cut.push(b.getAttribute('aria-label')||b.innerText);
        }
      }
      return {cut,overflow:[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight],
        time:d.querySelector('input').value,notes:d.querySelector('.night-seen').innerText,
        music:readScore().filter(s=>!s.ended&&s.state==='running').length};
    });
    console.log(width,name,JSON.stringify(data));
    if(output)await p.screenshot({path:path.join(output,width+'-'+name+'.jpg'),quality:95});
    assert.deepEqual(data.cut,[]);assert.deepEqual(data.overflow,[0,0]);assert.equal(data.music,0);
  }
  try{
    await p.goto(home);await tap('소리 끄기');
    await tap(['최온','휴','온우'][tier]+' 선택 화면 열기');
    await p.locator('.tier').nth(tier).tap();await tap('출발 준비 완료');
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(home+'#passover-room');
    await open.waitFor();
    if(full){
      await tap('왼쪽 단서 살펴보기');await tap('떠날 차림');await tap('오른발 살펴보기');await tap('방 전체 보기');
      await tap('음악 켜기');await music();
      await p.evaluate(()=>{
        const log=window.nightLog={frames:0,maxGap:0,lastTime:-1};
        const start=new MutationObserver(()=>{
          const d=document.querySelector('.po-night[data-playing=true]');
          if(!d)return;
          start.disconnect();
          log.start=log.last=performance.now();
          const slider=d.querySelector('input');
          function read(){
            const now=performance.now(),t=+slider.value;
            if(log.lastTime!==t){
              log.frames++;log.maxGap=Math.max(log.maxGap,now-log.last);log.last=now;log.lastTime=t;
            }
            if(d.dataset.playing==='true')requestAnimationFrame(read);
            else log.elapsed=now-log.start;
          }
          read();
        });
        start.observe(document.body,{childList:true,subtree:true});
      });
    }
    const before=await p.locator('.po-chips .found').count();
    assert.equal(before,full?1:0);
    const old=await read();
    await open.tap();await silent();
    if(full){
      await paused();
      await p.waitForFunction(()=>nightLog.elapsed>0);
      const run=await p.evaluate(()=>nightLog);
      console.log('원속 재생',JSON.stringify(run));
      assert.equal(run.lastTime,1000);assert(run.frames>25&&run.elapsed>=9990&&run.elapsed<13000);
      assert.equal(await by('신 장면 보기').getAttribute('data-known'),'true');
      assert.equal(await by('띠 장면 보기').getAttribute('data-known'),'false');
      await capture('01-눈맞춤');
      await tap('다시 보기');
    }
    if(reduced){
      await paused();await p.waitForTimeout(450);assert.equal(await slider.inputValue(),'1000');
      await capture('01-동작줄이기');await tap('다시 보기');
    }
    await tap('건너뛰기');await closed();
    const skipped=(await read()).familyStory;
    assert(skipped.time>=0&&skipped.time<10);
    if(full)await music();
    await open.tap();await paused();await silent();
    assert.equal(+await slider.inputValue(),Math.round(skipped.time*100));
    await tap('문 장면 보기');await capture('02-문');
    await tap('재생');await p.waitForTimeout(480);await tap('잠깐 멈춤');
    const t=await slider.inputValue();
    await p.waitForTimeout(270);
    assert(+t>0&&+t<1000);assert.equal(await slider.inputValue(),t);
    await tap('이어 보기');
    if(full)await p.emulateMedia({reducedMotion:'reduce'});
    else await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await paused();
    await slider.press('Home');assert.equal(await slider.inputValue(),'0');
    await slider.press('ArrowRight');assert.equal(await slider.inputValue(),'1');
    const box=await slider.boundingBox();await p.touchscreen.tap(box.x+box.width*.38,box.y+box.height*.5);
    assert(+await slider.inputValue()>340&&+await slider.inputValue()<430);
    for(const [id,name,time] of [[3,'신',382],[4,'띠',592],[5,'지팡이',634]]){
      await tap(name+' 장면 보기');
      assert.equal(+await slider.inputValue(),time);
      await capture('0'+id+'-'+name);
      await slider.press('ArrowRight');
      await tap('그림 속 '+name+' 살펴보기');
      assert.equal(+await slider.inputValue(),time+1);
      await by(name+' 장면 보기').press('Enter');
      assert.equal(+await slider.inputValue(),time);
    }
    await tap('가족 장면 보기');await capture('06-가족');
    await tap('신 장면 보기');await p.keyboard.press('Escape');await closed();
    assert.equal(await p.locator('.po-chips .found').count(),before);
    const {familyStory,...original}=await read();
    assert.deepEqual(familyStory,{time:3.82,seen:['foot','waist','hand'],focus:'foot'});
    if(old)assert.deepEqual(original,old);
    assert.match(await open.getAttribute('aria-label')||await open.innerText(),/신 · 띠 · 지팡이/);
    await p.reload();await open.press('Enter');await paused();await silent();
    assert.equal(await slider.inputValue(),'382');
    assert.equal(await by('신 장면 보기').getAttribute('aria-pressed'),'true');
    await capture('07-재방문');await tap('방으로');await closed();
    assert.equal(await p.locator('.po-chips .found').count(),before);
    if(full){
      await tap('떠날 차림 확대하기');
      assert.equal(await p.locator('.po-attire .po-mark').count(),1);
      await tap('방 전체 보기');
    }
    assert.deepEqual(errors,[]);console.log(width,'완료');
  }catch(e){
    if(output)await p.screenshot({path:path.join(output,width+'-중단.jpg')});
    console.error((await p.locator('body').innerText()).slice(-390),errors);
    throw e;
  }finally{
    await ctx.close();
    if(p.video())console.log('1배속 녹화',await p.video().path());
  }
}
(async()=>{
  if(output)fs.mkdirSync(output,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(b),home=origin+(process.env.BUNDLE?'/preview.html':'/index.html');
    for(const row of [[1,390,844],[0,320,568],[2,568,320],[0,360,640],[2,1366,768]]){
      if(!process.env.NIGHT_WIDTH||row[1]===+process.env.NIGHT_WIDTH)await play(b,home,row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
