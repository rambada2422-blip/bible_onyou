// node tools/test/third/locust-notebook.js 증거폴더 [http://127.0.0.1:포트/bible_onyou/preview.html]
// 새 저장에서 화면과 접근 이름을 읽어 조작한다. 저장값이나 정답을 주입하지 않는다.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter,waitForAudibleCue}=require('../scene-music');
const [out,source]=process.argv.slice(2);
const mobile={width:320,height:568},wide={width:568,height:320},phone={width:390,height:844};
const log=[];
const errors=[];
const by=(root,name)=>root.getByRole('button',{name,exact:typeof name==='string'});
async function run(browser,base,age){
  const capture=process.env.NOTEBOOK_VIDEO;
  const ctx=await browser.newContext({...(capture&&age===2?{recordVideo:{dir:capture,size:{width:720,height:900}}}:{}),viewport:phone,isMobile:true,hasTouch:true,locale:'ko-KR',
    reducedMotion:age===1?'reduce':'no-preference'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(15000);
  await attachScoreMeter(p);
  p.on('pageerror',e=>errors.push(e.message));
  const book=p.locator('.wn-desk[open]');
  const paper=book.locator('canvas');
  const slide=book.getByRole('slider');
  const wait=ms=>p.waitForTimeout(ms);
  const tap=name=>by(p,name).tap();
  const press=name=>by(book,name).tap();
  async function shot(label,fit=true){
    await p.evaluate(()=>document.fonts.ready);
    await wait(90);
    const id=age+'-'+label;
    if(out)await p.screenshot({path:path.join(out,id+'.jpg'),quality:92});
    const dims=await book.count()?await book.evaluate(d=>{
      const r=d.getBoundingClientRect();
      const controls=[...d.querySelectorAll('button,input,canvas')].filter(b=>b.getClientRects().length).map(b=>{
        const a=b.getBoundingClientRect(),x=a.left+a.width/2,y=a.top+a.height/2;
        return {name:b.textContent||b.className||b.tagName,w:a.width,h:a.height,visible:a.top>=0&&a.bottom<=innerHeight&&
          a.left>=0&&a.right<=innerWidth&&b.contains(document.elementFromPoint(x,y))};
      });
      return {x:r.x,y:r.y,w:r.width,h:r.height,overflow:d.scrollHeight-d.clientHeight,overWidth:d.scrollWidth-d.clientWidth,
        text:d.innerText.slice(0,460),bad:controls.filter(c=>!c.visible||c.w<43.98||c.h<43.98)};
    }):null;
    log.push({id,viewport:p.viewportSize(),dims});
    if(dims){
      assert(dims.overWidth<=1,id+' 너비 초과');
      if(fit){
        assert.deepEqual(dims.bad,[],id+' 가리거나 44px 미만');
        assert(dims.overflow<=1,id+' 세로 '+dims.overflow+'px 초과');
      }
    }
  }
  async function start(){
    await p.goto(base);
    if(await by(p,'소리 끄기').isVisible())await tap('소리 끄기');
    await tap(['최온','휴','온우'][age]+' 선택 화면 열기');
    await p.locator('.tier').nth(age).tap();
    await tap('출발 준비 완료');
    await wait(450);await p.goto(base+'#palace-locust');
    if(await by(p,'묶어 읽기').isVisible())await tap('묶어 읽기');
    for(let i=0;i<4&&!await p.locator('.palace-option').first().isVisible();i++){
      await p.locator('.palace-foot .onpaper').tap();
    }
    await p.locator('.palace-option').first().tap();
    await tap(age?'메뚜기 들판 사진으로 살펴보기':'사진으로 살펴보기');
    await shot('01-밭');
  }
  async function open(){
    await tap('바람 수첩');await book.waitFor();
  }
  async function restore(){
    await p.reload();
    if(!await by(p,'바람 수첩').isVisible()){
      await tap('탐험 일지');
      await p.locator('.wn-pocket .wn-trigger').tap();
    }else await open();
    await book.waitFor();
  }
  async function cell(){
    const alt=await paper.getAttribute('aria-label');
    return Number(alt.match(/왼쪽부터 (\d)번/)[1]);
  }
  async function mark(index){
    const box=await paper.boundingBox();
    await p.touchscreen.tap(box.x+box.width*(index-.5)/5,box.y+box.height*.46);
  }
  async function solve(edition){
    if(edition===0)await shot('02-첫그림');
    if(age===1){
      assert.equal(await slide.inputValue(),'6000');
      assert.equal(await book.locator('.wn-slips button').count(),1);
    }else{
      await press('처음');
      const n=await cell();
      await mark(n===1?5:1);
      assert.match(await book.locator('.wn-response').innerText(),/없어요/);
      await mark(n);
      await mark(n);
      assert.match(await book.locator('.wn-response').innerText(),/두 칸/);
      if(edition===0){
        await shot('03-가까움');
        await restore();await p.setViewportSize(mobile);
        assert.equal(await book.locator('.wn-slips button').count(),2);
        await shot('04-이어서');
      }
      await slide.press('End');
    }
    const last=await cell();
    assert(last===1||last===5);
    const arrival=last===1;
    const t=by(book,last+'번 칸 짚기');
    if(edition===0)await t.press('Enter');else await mark(last);
    await by(book,'동풍').waitFor();
    await press(arrival?'서풍':'동풍');
    assert.equal(await book.locator('.wn-answers [data-retry=true]').count(),1);
    if(edition===0)await shot('05-방향오답');
    await press(arrival?'동풍':'서풍');
    await press(arrival?'떠난 때':'날아온 때');
    if(edition===0){
      await p.setViewportSize(wide);await shot('06-하늘오답');
    }
    await press(arrival?'날아온 때':'떠난 때');
    await by(book,'다른 짚 찾기').waitFor();
    assert.match(await book.locator('.wn-prompt').innerText(),arrival?/동풍.*10:13/:/서풍.*10:19/);
    await shot('07-답'+edition);
    return arrival;
  }
  try{
    await start();
    if(!age){
      assert.equal(await p.locator('.wn-trigger').count(),0);
      await tap('서쪽으로 기록');await p.locator('.palace-foot .onpaper').tap();
      await by(p,'잎이 사라진 줄기').waitFor();await shot('02-어린길');return;
    }
    const silent=()=>p.waitForFunction(()=>window.readScore().every(t=>t.ended||t.state!=='running'));
    if(age===1){
      await tap('날아온 떼');await tap('음악 켜기');await waitForAudibleCue(p,17.6);
      await open();await silent();await shot('01-소리멈춤');
      await press('닫기');await waitForAudibleCue(p,17.6);
      log.push({age,resumed:await p.evaluate(()=>readScore().at(-1))});
      await tap('음악 끄기');await silent();await tap('지나간 밭');
    }
    await open();await silent();
    const a=await solve(0);
    await press('남은 기록 살피기');
    await shot('08-다른그림');
    const b=await solve(1);assert.notEqual(a,b);
    await p.setViewportSize(phone);
    await press('다른 짚 찾기');await shot('09-다시');
    await press('처음');await press('재생');
    await wait(710);await press('멈춤');
    const at=Number(await slide.inputValue());
    assert(at>100&&at<6000);await wait(330);assert.equal(Number(await slide.inputValue()),at);
    await shot('10-멈춤');
    await p.keyboard.press('Escape');await book.waitFor({state:'detached'});
    assert.match(await p.locator(':focus').last().innerText(),/바람 수첩/);
    await restore();assert.equal(Number(await slide.inputValue()),at);
    await press('처음');
    const box=await paper.boundingBox();
    await p.mouse.move(box.x+10,box.y+box.height/2);await p.mouse.down();
    await p.mouse.move(box.x+.59*box.width,box.y+box.height/2,{steps:8});await p.mouse.up();
    assert(Number(await slide.inputValue())>2200);
    await shot('11-옆으로');
    if(age===2){
      // 모바일에서 끌기를 마치고 누른 단 한 번의 탭을 잃지 않는지 확인한다.
      const session=await ctx.newCDPSession(p);
      const send=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:
        [{x:box.x+x*box.width,y:box.y+.42*box.height}]});
      for(let k=0;k<3;k++){
        await press('처음');await send('touchStart',.15);
        for(let i=1;i<=10;i++)await send('touchMove',.15+i*.05);
        await send('touchEnd');assert(Math.abs(Number(await slide.inputValue())-3000)<=300);
        await press('끝');assert.equal(await slide.inputValue(),'6000');
      }
      await session.detach();await shot('11-연속세번');
      await p.setViewportSize({width:1280,height:800});await press('처음');await shot('12-큰화면');
      const start=Date.now();await press('재생');await by(book,'재생').waitFor();
      assert.equal(Number(await slide.inputValue()),6000);log.push({age,duration:Date.now()-start});
      await shot('13-끝');
    }
    await press('닫기');
    if(!await p.locator('.wn-pocket').isVisible())await tap('탐험 일지');
    assert.equal(await p.locator('.wn-pair canvas').count(),4);
    await shot('14-일지');
    await p.locator('.wn-pocket .wn-trigger').tap();await press('닫기');
    await by(p,'왕궁으로').waitFor();
    await tap('왕궁으로');
    await p.setViewportSize(phone);
    if(await by(p,'날아온 떼').isVisible()){
      await tap('날아온 떼');await tap('서쪽으로 기록');await tap('떠난 떼');await tap('동쪽으로 기록');
      await tap('바람 견주기');
      await p.locator('.wind-card').last().tap();await p.locator('.wind-card').first().tap();
      assert.match(await p.locator('.wind-compare').innerText(),/10:13.*10:19/);
      await shot('15-기존견주기');await tap('사진으로 돌아가기');
    }
    assert.deepEqual(errors,[]);
  }catch(e){
    await shot('실패',false).catch(()=>{});
    console.log((await p.locator('body').innerText()).slice(-450));throw e;
  }finally{await ctx.close();}
}
(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--disable-webgl']});
  try{
    const base=source||await gameOrigin(browser)+'/index.html';
    assert.equal(new URL(base).hostname,'127.0.0.1');
    for(const age of [2,1,0]){
      await run(browser,base,age);console.log('여덟째 바람 기록 · 연령',age,'통과');
    }
    assert.deepEqual(errors,[]);
  }finally{
    if(out)fs.writeFileSync(path.join(out,'결과.json'),JSON.stringify({log,errors},null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
