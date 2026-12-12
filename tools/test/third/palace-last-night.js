// 3차 · 빈 저장에서 나이를 선택한 뒤 두 단독 화면을 연다. 진행이나 답은 심지 않는다.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter,waitForAudibleCue}=require('../scene-music');
const output=process.argv[2];
async function play(b,home,age,width,height){
  const prefix=(age+1)+'-'+width+'-';
  const context=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,
    reducedMotion:width===320?'reduce':'no-preference',
    ...(process.env.LAST_RECORD?{recordVideo:{dir:process.env.LAST_RECORD,size:{width,height}}}:{})});
  const p=await context.newPage();
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  await attachScoreMeter(p);
  p.setDefaultTimeout(18000);
  const get=name=>p.getByRole('button',{name,exact:true}),tap=name=>get(name).tap();
  const count=async n=>assert.equal(await p.locator('.po-chips .found').count(),n);
  async function shot(name){
    await p.waitForTimeout(200);
    const m=await p.evaluate(()=>{
      const root=[...document.querySelectorAll('dialog[open]')].pop()||document.body;
      return {overflow:root.scrollWidth-root.clientWidth,scroll:root.scrollHeight-root.clientHeight,
        text:root.innerText.replace(/\s+/g,'').length,
        music:readScore().filter(s=>!s.ended&&s.state==='running').length};
    });
    console.log(prefix+name,JSON.stringify(m));assert(m.overflow<=1);
    if(output)await p.screenshot({path:path.join(output,prefix+name+'.jpg'),quality:91});
    return m;
  }
  async function drag(start,end,from=.5,to=.5){
    const a=await start.boundingBox(),z=await end.boundingBox();
    const c=await context.newCDPSession(p);
    const x=a.x+a.width*from,y=a.y+a.height*.5;
    const send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    await send('touchStart',[{x,y}]);
    for(let t=1;t<=10;t++)await send('touchMove',[{x:x+(z.x+z.width*to-x)*t/10,y:y+(z.y+z.height*.5-y)*t/10}]);
    await send('touchEnd',[]);await c.detach();
  }
  const kit=p.locator('.po-kit[open]'),rest=p.locator('.midnight-rest[open]');
  const notes=kit.locator('.kit-saved');
  try{
    await p.goto(home);await tap('소리 끄기');await tap(['최온','휴','온우'][age]+' 선택 화면 열기');
    await p.locator('.tier').nth(age).tap();await tap('출발 준비 완료');
    await p.goto(home+'#passover-room');await tap('왼쪽 단서 살펴보기');await tap('자리 표시');
    await count(0);await shot('01-위치');
    for(const [name,caption] of [['문 위쪽','가로대'],['왼쪽 기둥','양옆'],['오른쪽 기둥','양옆']]){
      await tap(name+' 살펴보기');
      assert((await p.locator('.po-lens-name').innerText()).includes(caption),name);
    }
    await count(1);await tap('식탁');await count(1);
    for(const [name,caption] of [['뒤쪽 접시','어린 양'],['왼쪽 접시','무교병'],['오른쪽 그릇','쓴 나물']]){
      await tap(name+' 살펴보기');
      assert((await p.locator('.po-lens-name').innerText()).includes(caption),name);
    }
    await count(2);await tap('떠날 차림');await count(2);await tap('오른발 살펴보기');await count(3);
    await shot('02-신');await tap('휴와 차림 맞춰 보기');
    await kit.waitFor();await tap('지팡이');await tap('발에 놓기');
    assert.match(await kit.locator('[role=status]').innerText(),/다시/);
    assert.equal(await notes.innerText(),'');await shot('03-다시');
    await drag(get('지팡이'),get('손에 놓기'));await p.waitForTimeout(180);
    assert.match(await notes.innerText(),/지팡이/);
    await tap('신');await tap('발에 놓기');await tap('신');await tap('발에 놓기');
    assert.equal((await notes.innerText()).split('신').length,2);
    await get('띠').press('Enter');await get('허리에 놓기').press('Space');
    assert.match(await notes.innerText(),/신 · 지팡이 · 띠/);await shot('04-차림');
    await p.keyboard.press('Escape');await kit.waitFor({state:'detached'});
    await tap('방 전체 보기');await count(3);await p.reload();await tap('떠날 차림 확대하기');
    assert.equal(await p.locator('.po-attire .po-mark').count(),1,'수첩으로 본 나머지 자리가 원래 그림에 저절로 기록되지 않음');
    await tap('휴의 차림 수첩 다시 보기');assert.match(await notes.innerText(),/신 · 지팡이 · 띠/);
    await tap('관찰경으로');
    for(const [name,caption] of [['손','지팡이'],['허리','띠'],['왼발','신었어요']]){
      await tap(name+' 살펴보기');
      assert((await p.locator('.po-lens-name').innerText()).includes(caption),name);
    }
    await tap('방 전체 보기');await p.goto(home+'#palace-midnight');
    for(const n of ['왼쪽 문설주의 표식','문 위의 표식','오른쪽 문설주의 표식'])await tap(n);
    await p.locator('.palace-foot .onpaper').tap();await p.locator('.palace-panel .palace-option').first().tap();
    await tap('마지막 밤 사진으로 살펴보기');
    await shot('05-애굽');await tap('탐험 일지');
    assert.equal(await get('표식이 있는 집 · 출 12:27').count(),0);
    await get('애굽의 가족 · 출 12:29–30').waitFor();await tap('왕궁으로');
    await tap('친구들과 잠시 쉬기');
    const seats=rest.locator('.midnight-friends button'),slider=rest.getByRole('slider'),sky=rest.locator('canvas');
    await seats.first().tap();await slider.press('Home');
    assert.equal(await slider.inputValue(),'0');assert.equal((await shot('06-저녁')).music,0);
    await drag(sky,sky,.07,.89);assert(+await slider.inputValue()>70);
    await seats.last().tap();assert.equal(await seats.last().getAttribute('aria-pressed'),'true');
    await shot('07-한밤중');const before=await slider.inputValue();
    await tap('돌아가기');await tap('표식이 있는 집');
    if(age===1){
      await tap('음악 켜기');await waitForAudibleCue(p,21.12);
      assert.equal((await shot('집음악')).music,1);
    }
    await tap('친구들과 잠시 쉬기');
    if(age===1){
      await p.waitForFunction(()=>readScore().every(s=>s.ended||s.state!=='running'));
      assert.equal((await shot('쉬는중')).music,0);
    }
    assert.equal(await slider.inputValue(),before);
    assert.equal(await seats.last().getAttribute('aria-pressed'),'true');
    await slider.press('End');await p.keyboard.press('Escape');await rest.waitFor({state:'detached'});
    if(age===1){
      await waitForAudibleCue(p,21.12);assert.equal((await shot('집복귀')).music,1);
      await tap('음악 끄기');
    }
    await p.reload();await p.locator('[data-midnight-view=sheltered]').waitFor();
    await tap('탐험 일지');
    await get('애굽의 가족 · 출 12:29–30').waitFor();
    await get('표식이 있는 집 · 출 12:27').scrollIntoViewIfNeeded();await shot('08-두집일지');
    await tap('표식이 있는 집 · 출 12:27');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.verse),'12:27');
    await tap('닫기');await tap('왕궁으로');
    await tap('친구들과 잠시 쉬기');assert.equal(await slider.inputValue(),'100');
    assert.equal(await seats.last().getAttribute('aria-pressed'),'true');
    await shot('08-다시열기');await tap('돌아가기');await tap('바로의 명령 듣기');
    await get('마지막 밤의 명령 · 출 12:31–32').waitFor();assert.deepEqual(errors,[]);
  }catch(e){
    console.error((await p.locator('body').innerText()).slice(-420));
    if(output)await p.screenshot({path:path.join(output,prefix+'중단.jpg')});throw e;
  }finally{await context.close();}
}
(async()=>{
  const b=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(b);
    for(const [age,width,height] of [[0,390,844],[0,320,568],[1,360,740],[2,740,360]]){
      if(process.env.LAST_WIDTH&&+process.env.LAST_WIDTH!==width)continue;
      await play(b,origin+(process.env.BUNDLE?'/preview.html':'/index.html'),age,width,height);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
