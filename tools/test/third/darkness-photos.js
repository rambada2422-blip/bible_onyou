'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter,waitForAudibleCue}=require('../scene-music');
const out=process.argv[2];
async function inspect(b,home,tier,width,height){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?'reduce':'no-preference'});
  const errors=[],prefix=(tier+1)+'-'+width+'-';
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000);
  await attachScoreMeter(p);
  const button=name=>p.getByRole('button',{name,exact:true}),tap=name=>button(name).tap(),next=()=>p.locator('.palace-foot .onpaper').tap();
  const board=p.locator('.hidden-photos'),sample=board.locator('.hidden-sample'),open=p.locator('.darkness-find');
  const marks=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).palace.darknessMarks);
  const status=board.getByRole('status');
  const names=['웅크리고 앉은 아이','아이를 바라보는 여인','벽에 기댄 사람','고개를 든 아이'];
  async function shot(name,inside=true){
    if(inside){
      await board.locator('img').first().evaluate(e=>e.decode());
      const report=await board.evaluate(d=>{
        const cut=[...d.querySelectorAll('button:not([hidden])')].filter(b=>{
          const r=b.getBoundingClientRect();
          return r.width<43||r.height<43||r.y<0||r.bottom>innerHeight||r.x<0||r.right>innerWidth||
            document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')!==b;
        }).map(b=>b.getAttribute('aria-label')||b.innerText);
        return {cut,dx:d.scrollWidth-d.clientWidth,dy:d.scrollHeight-d.clientHeight,
          music:readScore().filter(s=>!s.ended&&s.state==='running').length,caption:d.querySelector('p').innerText};
      });
      console.log(prefix+name,JSON.stringify(report));
      if(report.dx||report.dy||report.cut.length||report.music){
        assert.fail('가림·스크롤·배경음 확인');
      }
    }
    if(out)await p.screenshot({path:path.join(out,prefix+name+'.jpg'),quality:93});
  }
  async function drag(to,cancel=false){
    const a=await sample.boundingBox(),z=await to.boundingBox();
    const c=await p.context().newCDPSession(p);
    const touch=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
    const x=a.x+.5*a.width,y=a.y+.5*a.height;
    await touch('touchStart',[{x,y}]);
    for(let i=1;i<=8;i++)await touch('touchMove',[{x:x+(z.x+.5*z.width-x)*i/8,y:y+(z.y+.5*z.height-y)*i/8}]);
    await board.locator('.hidden-floating').waitFor();
    if(!cancel)await shot('05-끌기');
    await touch(cancel?'touchCancel':'touchEnd',[]);await c.detach();
    await board.locator('.hidden-floating').waitFor({state:'detached'});
  }
  const pin=i=>button(names[i]+' 자리');
  try{
    await p.goto(home);await tap('소리 끄기');await tap(['최온','휴','온우'][tier]+' 선택 화면 열기');
    await p.locator('.tier').nth(tier).tap();await tap('출발 준비 완료');
    await p.locator('.entry-kit-start').waitFor();await p.goto(home+'#palace-darkness');
    await p.locator('.palace-option').first().tap();
    if(tier)await tap('두 거처 사진으로 살펴보기');
    else{
      await p.locator('.palace-film-play').tap();
      await p.locator('[data-darkness-view=room]').waitFor({timeout:85000});
    }
    await tap(names[0]);await tap('사진 남기기');assert(await open.isHidden());await next();
    await tap(names[1]);await tap('사진 남기기');await open.scrollIntoViewIfNeeded();
    if(tier===1){await tap('음악 켜기');await waitForAudibleCue(p,18.36);}
    await shot('01-입구',false);
    const prior=await marks();
    await open.tap();await p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
    await shot('02-맞추기');
    await sample.tap();assert.match(await status.innerText(),/무릎/);
    await pin(1).tap();assert.match(await status.innerText(),/다른 방/);await shot('03-다른방');
    await pin(2).tap();assert.match(await status.innerText(),/같은 방/);await shot('04-같은방');
    await drag(pin(0),true);assert.deepEqual(await marks(),prior);
    await drag(pin(0));await button('다음 사진').waitFor();await shot('06-첫자리');
    await tap('닫기');await board.waitFor({state:'detached'});
    if(tier===1){await waitForAudibleCue(p,18.36);await tap('음악 끄기');}
    await p.reload();await open.press('Enter');await board.waitFor();
    assert.match(await sample.getAttribute('aria-label'),/여인/);
    await pin(1).press('Space');await tap('다음 사진');
    await pin(2).tap();await tap('다음 사진');await pin(3).tap();await shot('07-네곳');
    await tap('다시 맞추기');
    assert.equal(await board.locator('.hidden-pin[data-found=true]').count(),0);
    await pin(0).tap();await button('다음 사진').waitFor();await p.keyboard.press('Escape');
    await board.waitFor({state:'detached'});
    const {located,...other}=await marks();
    assert.deepEqual(located,['room0','light0','room1','light1']);
    assert.deepEqual(other,prior);
    await tap('탐험 일지');await p.locator('.hidden-note').scrollIntoViewIfNeeded();
    assert.equal(await p.locator('.hidden-note span').count(),4);
    assert.equal(await p.locator('.pf-entry .darkness-prints img').count(),2);
    await shot('08-일지',false);await tap('왕궁으로');
    await tap(tier?'밝은 집에 표식 놓기':'표식 놓기');
    assert.equal(await p.locator('.darkness-tag:visible').count(),1);
    await shot('09-표식',false);await next();await p.locator('[data-darkness-view=condition]').waitFor();
    assert.deepEqual(errors,[]);console.log(prefix+'완료');
  }catch(e){
    if(out)await p.screenshot({path:path.join(out,prefix+'중단.jpg')});
    console.error(errors,(await p.locator('body').innerText()).slice(-340));throw e;
  }finally{await p.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const home=(await gameOrigin(b))+(process.env.BUNDLE?'/preview.html':'/index.html');
    for(const row of [[1,390,844],[2,568,320],[0,320,568]]){
      if(!process.env.PHOTO_WIDTH||row[1]===+process.env.PHOTO_WIDTH)await inspect(b,home,...row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
