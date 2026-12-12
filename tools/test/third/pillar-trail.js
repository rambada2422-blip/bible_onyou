// 관찰경 두 사진만으로 밤길에 들어간다. 원래 관문과 도장은 진행 전후에 비교한다.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const [url,out,...modes]=process.argv.slice(2);
async function run(browser,mode){
  const [width,height]=mode.split('x').map(Number),desktop=width>=1000;
  const k=width===320?0:width===390?1:2;
  const sequence=[[0,3],[0,2,3],[0,1,2,3]][k];
  const p=await browser.newPage({viewport:{width,height},hasTouch:!desktop,isMobile:!desktop,
    reducedMotion:k===0?'reduce':'no-preference',...(process.env.RECORD&&width===390?{recordVideo:{dir:process.env.RECORD,size:{width,height}}}:{})});
  p.setDefaultTimeout(18000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const loc=s=>p.locator(s),dlg=loc('.pt-dialog'),range=loc('.pt-bar input');
  const btn=name=>p.getByRole('button',{name,exact:true});
  const press=x=>desktop?x.press('Enter'):x.tap();
  const tap=s=>press(btn(s)),act=s=>press(loc(s));
  const point=i=>press(dlg.locator('.pt-point').nth(i));
  const saved=()=>p.evaluate(k=>{
    const r=JSON.parse(localStorage.bo_demo_v1);
    return {trail:r.pillarTrail?.[k],photos:r.pillarPhotos,stamps:r.pillarStamps,done:r.done};
  },k);
  const shot=async label=>{
    await p.screenshot({path:path.join(out,mode+'-'+label+'.jpg'),quality:91});
    const area=await dlg.evaluate(d=>{
      const targets=[...d.querySelectorAll('button,input')].filter(b=>b.offsetHeight&&!b.disabled);
      return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,...targets.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width<44||r.height<44||!b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      }).map(b=>b.getAttribute('aria-label')||b.textContent)];
    });
    console.log(mode,label,JSON.stringify(area));assert.deepEqual(area,[0,0]);
  };
  const leave=async()=>{await tap('비교선으로');await dlg.waitFor({state:'detached'});};
  const reopen=async()=>{
    await p.reload();await tap('두 장 포개기');await act('.pt-enter');await dlg.waitFor();
  };
  const slide=async()=>{
    const cd=await p.context().newCDPSession(p);
    const r=await loc('.pt-stage').boundingBox();
    for(let i=0;i<5;i++){
      await cd.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
        touchPoints:[{x:r.x+r.width*.3,y:r.y+r.height*(.34+.065*i)}]});
    }
    await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cd.detach();
  };
  try{
    await p.goto(url+'#pillar');await press(loc('.tier').nth(k));await tap('출발 준비 완료');
    await tap('휴의 관찰경 열기');
    await loc('.pillar-instruments input').press('End');await tap('사진 찍기');
    await tap('같은 길 밤에 보기');await tap('사진 찍기');
    const before=await saved();assert(!before.trail);
    await tap('낮과 밤 겹쳐 보기');
    await act('.pt-enter');await shot('01-산');
    await tap('포개기');assert.equal((await saved()).trail.steps,-1);
    if(!desktop){const old=await range.inputValue();await slide();assert.notEqual(await range.inputValue(),old);}
    const after=await saved();await leave();await act('.pt-enter');assert.deepEqual(await saved(),after);
    for(let i=0;i<6;i++){
      // 두 사진을 모두 끝에서 촬영한 경우의 기준. 재접속 후 다른 눈금도 확인한다.
      const offset=Number(await range.inputValue())-[0,1,-2][k];
      if(offset===0)break;
      if(desktop)await range.press(offset>0?'ArrowLeft':'ArrowRight');
      else await tap(offset>0?'아래로':'위로');
    }
    await shot('02-맞춤');await tap('포개기');await shot('03-밤길');
    const r=await loc('.pt-stage').boundingBox();
    if(desktop)await p.mouse.click(r.x+r.width*.14,r.y+r.height*.6);
    else await p.touchscreen.tap(r.x+r.width*.14,r.y+r.height*.6);
    await loc('.pt-wrong').waitFor({state:'attached'});await shot('04-갈림');
    await point(3);assert.equal((await saved()).trail.steps,0);
    if(desktop||width===568){
      const wrong=dlg.locator('.pt-point').nth(3),help=dlg.locator('.pt-help');
      await wrong.press('Enter');
      const stroke=el=>el.evaluate(node=>getComputedStyle(node).outlineStyle);
      assert.equal(await stroke(wrong),'dashed');
      assert.equal(await stroke(help),'solid');
      assert.equal(await help.evaluate(node=>getComputedStyle(node,'::before').borderTopStyle),'solid');
      await shot('04b-초점안내');
    }
    assert.equal(await dlg.locator('.pt-hint').innerText(),'가까운 발자국을 짚어 봐요.');
    await point(0);assert.equal((await saved()).trail.steps,1);
    await leave();
    await tap('광야로 돌아가기');await reopen();assert.equal((await saved()).trail.steps,1);
    if(!desktop)await p.setViewportSize({width:height,height:width});
    await shot('05-재개');
    for(const i of sequence.slice(1)){
      // 지난 발자국을 두 번 짚어도 진도는 남고 올바른 조사의 안내를 읽을 수 있다.
      await point(0);await point(0);
      assert.equal((await saved()).trail.steps,sequence.indexOf(i));
      const label=await dlg.locator('.pt-hint').innerText();
      assert.equal(label,['','사람들 사이를','굽은 길을','불빛 아래를'][i]+' 짚어 봐요.');
      await shot('05-'+i+'-도움');
      await point(i);
    }
    await loc('.pt-together').waitFor();await p.waitForTimeout(750);await shot('06-만남');
    const end=await saved();
    assert(end.trail.done);assert.deepEqual({...end,trail:undefined},before);
    await tap('다시 맞추기');await shot('07-다시');assert((await saved()).trail.done);
    await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
    assert.match(await loc('.pt-enter').innerText(),/✓/);
    await tap('광야로 돌아가기');await tap('광야 길 따라가기');await btn('다음').waitFor();
    assert.deepEqual(errors,[]);console.log('통과',mode,end.trail);
  }catch(e){console.log(errors,(await loc('body').innerText()).slice(-270));await p.screenshot({path:path.join(out,mode+'-오류.jpg')});throw e;}
  finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{for(const mode of modes.length?modes:['320x568','390x844','568x320','1366x768'])await run(b,mode);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
