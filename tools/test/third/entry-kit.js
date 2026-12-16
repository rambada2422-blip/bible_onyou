// 처음 화면의 타임머신부터 모형 시험·연구실·재방문까지 UI만으로 진행한다.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const fs = require('node:fs/promises');
const path = require('node:path');
const out = path.resolve(process.argv[2] || 'dist/check/entry-kit');
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy}), errors=[];
  try {
    const url=process.argv[3] || (await gameOrigin(browser))+'/index.html';
    const context=await browser.newContext({hasTouch:true,isMobile:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
    context.on('weberror',e=>errors.push(e.error().message));
    context.setDefaultTimeout(16000);
    const p=await context.newPage();
    const button=name=>p.getByRole('button',{name,exact:true});
    const tap=name=>button(name).tap();
    async function shot(name) {
      await p.evaluate(()=>document.fonts.ready);
      await p.screenshot({path:path.join(out,name+'.png')});
      const dims=await p.evaluate(()=>{
        const d=document.querySelector('dialog.entry-workbench');
        return {w:innerWidth,h:innerHeight,over:document.documentElement.scrollWidth-innerWidth,
          panel:d && [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight],
          clipped:d && (d.getBoundingClientRect().left<0 || d.getBoundingClientRect().right>innerWidth),
          controls:d?[...d.querySelectorAll('select,input,button')].map(b=>[b.offsetWidth,b.offsetHeight]):[]};
      });
      console.log(name,JSON.stringify(dims));
      if (dims.over>0 || dims.clipped || dims.panel?.some(overflow=>overflow>1) || dims.controls.some(([w,h])=>w<44 || h<44)) errors.push({name,dims});
    }
    await p.goto(url,{timeout:60000});
    await tap('타임머신 타기');
    await shot('01-타임머신');
    await p.locator('.tier').first().tap();
    await shot('02-홈');
    await tap('출발 준비 완료');
    await p.locator('.entry-kit-start').tap();
    await shot('03-톱니');
    await tap('2개');
    await tap('홈 3개에 끼우기');
    assert.match(await p.locator('.entry-kit-reply').innerText(),/빈 홈/);
    await shot('04-빗나감');
    await tap('3개');
    await tap('홈 3개에 끼우기');
    assert.match(await p.locator('.kit-task').innerText(),/출 1:8/);
    await shot('05-신호');
    await tap('지도에서 확인');
    assert.equal(await p.locator('.entry-target').getAttribute('data-place'),'egypt');
    await shot('06-표시');
    await p.locator('[data-place=lab]').tap();
    await p.locator('.lab-part').first().tap();
    assert.match(await p.locator('.entry-kit-start').innerText(),/애굽 일터/);
    await p.locator('.lab-part').nth(1).press('Space');
    await p.locator('.entry-kit-start').press('Enter');
    await shot('07-나침반');
    await button('신호 보내기').press('Enter');
    assert.match(await p.locator('.entry-kit-reply').innerText(),/돌려/);
    await button('왼쪽').press('Enter');
    await p.setViewportSize({width:568,height:320});
    await button('왼쪽').press('Space');
    await shot('08-바늘');
    await button('신호 보내기').press('Enter');
    assert.match(await p.locator('.kit-task').innerText(),/출 3:1/);
    await tap('시험표 보기');
    await p.locator('.lab-part').nth(2).tap();
    await p.locator('.entry-kit-start').tap();
    await tap('등불 켜기');
    await shot('09-유리');
    const windowBox=await p.locator('.kit-lamp').boundingBox();
    const glass=await p.locator('.kit-light').boundingBox();
    assert(glass.x>=windowBox.x && glass.x+glass.width<=windowBox.x+windowBox.width);
    await p.locator('#kit-stop').selectOption('desert');
    const slider=p.getByRole('slider');
    await slider.tap();
    await shot('10-빛');
    await tap('등불 켜기');
    await tap('다른 곳 시험');
    await slider.press('Home');
    await slider.press('ArrowRight');
    await slider.press('ArrowRight');
    await tap('등불 켜기');
    assert.match(await p.locator('.kit-task').innerText(),/출 19/);
    const windowDone=await p.locator('.kit-arrived').boundingBox();
    const machine=await p.locator('.kit-arrived img').boundingBox();
    assert(Math.abs(machine.x+machine.width/2-windowDone.x-windowDone.width/2)<1);
    await shot('11-등불신호');
    await tap('시험표 보기');
    await p.setViewportSize({width:390,height:844});
    await shot('12-연구실');
    assert.deepEqual(await p.locator('.lab-amount').allTextContents(),['0/3','0/3','0/4']);
    await tap('돌아가기');
    await p.reload({timeout:60000});
    await tap('이어서 탐험하기');
    assert.equal(await p.locator('.entry-target').getAttribute('data-place'),'sinai');
    assert.match(await p.locator('.entry-signal').innerText(),/온우의 마지막 신호 · 시내산/);
    assert.match(await p.locator('.entry-kit-start').innerText(),/최온의 신호 · 애굽 일터/);
    await shot('13-재개');
    async function age(i) {
      await tap('단계');
      await p.locator('.tier').nth(i).tap();
      await tap('출발 준비 완료');
    }
    await age(2);
    assert.equal(await p.locator('.entry-target').count(),0);
    await age(0);
    assert.equal(await p.locator('.entry-target').getAttribute('data-place'),'sinai');
    await shot('14-복원');
    const tab=await context.newPage();
    await tab.goto(url,{timeout:60000});
    await tab.getByRole('button',{name:'소리 끄기',exact:true}).tap();
    await button('소리 켜기').waitFor();
    await tap('소리 켜기');
    await tab.getByRole('button',{name:'소리 끄기',exact:true}).waitFor();
    console.log('두 탭에서 상호 소리 전환, 다른 나이 전환 후 시험표와 처음 원정 조각 0/10 구분 확인');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
