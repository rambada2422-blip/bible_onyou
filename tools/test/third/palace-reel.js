// 6장 사진은 나이 선택부터 직접 연다. 저장·정답을 넣지 않고 짧은 입력과 기록 복원을 대조한다.
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const out=process.argv[2];
async function play(browser,home,age,width,height){
  const prefix=(age+1)+'-'+width+'-';
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(22000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const tap=name=>btn(name).tap();
  const count=async n=>assert.equal(await p.locator('.kiln-counter').innerText(),'현장 기록 '+n+'/4');
  const shot=async name=>{
    await p.waitForTimeout(180);
    const m=await p.locator('.palace-screen').evaluate(el=>{
      const scroll=el.querySelector('.palace-scroll'),b=el.querySelector('.palace-options');
      const picture=el.querySelector('.palace-picture').getBoundingClientRect(),panel=el.querySelector('.palace-panel').getBoundingClientRect();
      return {gap:Math.floor(panel.top-picture.bottom),extra:scroll.scrollHeight-scroll.clientHeight,across:el.scrollWidth-el.clientWidth,
        below:b?.offsetHeight?Math.round(b.getBoundingClientRect().bottom-scroll.getBoundingClientRect().bottom):null,
        chars:el.innerText.replace(/\s/g,'').length-el.querySelector('.palace-nav').innerText.replace(/\s/g,'').length,
        sound:[...document.querySelectorAll('audio,video')].filter(a=>!a.paused&&!a.muted).length};
    });
    console.log(prefix+name,JSON.stringify(m));assert(m.across<=1);assert.equal(m.sound,0);if(!process.env.BASELINE)assert(m.gap>=0,'사진이 대사를 가리지 않아야 함');
    if(out)await p.screenshot({path:path.join(out,prefix+name+'.jpg'),quality:92});
    return m;
  };
  try{
    await p.goto(home);await tap('소리 끄기');await tap(['최온','휴','온우'][age]+' 선택 화면 열기');
    await p.locator('.tier').nth(age).tap();await tap('출발 준비 완료');await p.goto(home+'#palace-kiln');
    await btn('화덕 곁의 재더미 살펴보기').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const m=await shot('01-입구');
    if(!age&&!process.env.BASELINE)assert(m.below<=0,'예측 두 가지가 모두 보여야 함');
    await tap('화덕 곁의 재더미 살펴보기');await tap('닫기');
    await p.locator('[data-clue-photo=ash][open] img').evaluate(img=>img.decode());
    await p.locator('.palace-panel .palace-option').first().tap();await tap('작업장 사진으로 살펴보기');
    const reel=p.locator('.kiln-reel input'),strip=p.locator('.kiln-strip button');
    await reel.waitFor();const ash=await shot('02-화덕');
    if(!age&&!process.env.BASELINE){
      assert(ash.chars<=120,'새싹의 기본 사진 화면 120자 이하');
      assert.equal(ash.extra,0,'재더미를 본 뒤 처음 펼친 필름은 한 화면 안에');
      assert(await p.locator('.palace-headline h1').evaluate(n=>n.getBoundingClientRect().top>=n.closest('.palace-scroll').getBoundingClientRect().top));
      await p.locator('.kiln-details [data-clue-photo=ash] summary').tap();
      await p.locator('.kiln-details [data-clue-photo=ash][open] img').evaluate(im=>im.decode());
      await p.locator('.kiln-details [data-clue-photo=ash] summary').tap();
      await p.locator('.palace-reading summary').tap();
      assert(await p.locator('.palace-reading .palace-words').isVisible());
      await p.locator('.palace-reading summary').tap();
    }
    if(process.env.BASELINE)return;
    await count(1);
    for(let i=0;i<3;i++){
      const box=await strip.nth(i).boundingBox();assert(box.width>=44&&box.height>=44);
    }
    await strip.nth(2).tap();assert.equal(await reel.inputValue(),'2');
    await tap('가축의 옆구리');await tap('가축의 옆구리');await count(2);
    assert(!await p.locator('.kiln-compare').isVisible());
    await strip.nth(1).press('Enter');assert.equal(await reel.inputValue(),'1');
    const image=p.locator('[data-kiln-view=reel] img');await image.scrollIntoViewIfNeeded();
    const b=await image.boundingBox(),x=b.x+b.width*.36,y=b.y+b.height*.3;
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+12,y);await p.mouse.up();
    await count(2);assert.equal(await reel.inputValue(),'1');
    await tap('팔을 감싸 쥔 사람');await count(3);
    const pair=p.locator('.pf-tools .kiln-compare');
    assert(await pair.isVisible());assert(await pair.evaluate(el=>el.open));
    await pair.locator('img').evaluateAll(els=>Promise.all(els.map(el=>el.decode())));
    await shot('03-두사진');await tap('내려놓은 연장');await count(4);
    await p.reload();await reel.waitFor();await count(4);
    assert.equal(await reel.inputValue(),'1');
    await reel.press('ArrowRight');await shot('04-복귀');
    await tap('왕궁 기록 열기');await tap('탐험 일지');
    const journal=p.locator('dialog[open] .kiln-compare');
    await journal.locator('summary').tap();assert.equal(await journal.count(),1);
    await journal.scrollIntoViewIfNeeded();await shot('05-일지');assert.deepEqual(errors,[]);
  }catch(e){
    console.error((await p.locator('body').innerText()).slice(-450));
    if(out)await p.screenshot({path:path.join(out,prefix+'중단.jpg')});
    throw e;
  }finally{await p.close();}
}
(async()=>{
  if(out)await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const h=process.env.PALACE_REEL_HOME || await gameOrigin(b)+'/index.html';
    for(const cfg of [[2,740,360],[0,360,740],[0,320,568],[1,390,844]])await play(b,h,...cfg);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
