// 등불을 손가락으로 직접 밀어 본 뒤 어른용 안내에서 원정과 감수용 기록의 구분을 확인한다.
const { chromium }=require('playwright');
const { gameOrigin,proxy }=require('../game-server');
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]||'dist/check/entry-touch');
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy});
  try {
    const start=process.argv[3] || (await gameOrigin(browser))+'/index.html';
    const issues=[];
    for (const [width,height,x,y,target] of [[320,568,49,276,273],[360,640,55,313,305]]) {
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
      const p=await ctx.newPage();
      p.setDefaultNavigationTimeout(60000);
      p.setDefaultTimeout(18000);
      ctx.on('weberror',e=>issues.push(e.error().message));
      const session=await ctx.newCDPSession(p);
      const tap=name=>p.getByRole('button',{name,exact:true}).tap();
      const shot=name=>p.screenshot({path:path.join(out,width+'-'+name+'.png')});
      const touch=(type,left)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:left?[{x:left,y}]:[]});
      try {
        await p.goto(start);
        await tap('소리 끄기');
        await tap('온우 선택 화면 열기');
        await p.locator('.tier').nth(1).tap();
        await tap('출발 준비 완료');
        await p.locator('.entry-kit-start').tap();
        await tap('등불 켜기');
        await shot('01-빛');
        const previous=p.url();
        const box=await p.locator('.kit-lamp').boundingBox();
        assert(box.x<=x && box.x+box.width>=target && box.y<=y && box.y+box.height>=y);
        await touch('touchStart',x);
        for (let i=1;i<=9;i++) await touch('touchMove',x+(target-x)*i/9);
        await touch('touchEnd');
        if (width===320) {
          await tap('등불 켜기');
          assert(await p.locator('.kit-arrived').isVisible());
        } else {
          await p.waitForTimeout(450);
          assert(await p.locator('.kit-lamp.lit').isVisible());
        }
        await shot('02-그림밀기');
        const at=p.url();
        console.log(width,height,'등불 그림 직접 밀기',x,y,'→',target,y,'이전',previous,'이후',at);
        assert.equal(at,previous);
        if (width!==320) await tap('등불 켜기');
        await tap('지도에서 확인');
        assert.equal(await p.locator('.entry-target').getAttribute('data-place'),'sea');
        await shot('03-지도');
        await tap('구성 안내');
        await shot('04-안내');
        const text=await p.locator('.page-body').innerText();
        assert.match(text,/원정은 나이별로/);
        assert.match(text,/맏아들의 죽음/);
        assert.match(text,/현장 도감을 얻거나/);
        const preview=p.locator('#guide-passover');
        await preview.scrollIntoViewIfNeeded();
        await shot('05-미리보기');
        assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
        await preview.tap();
        await p.locator('.po-body h3').waitFor();
        await tap(/^← (시간표|탐험 입구)$/);
        const result=await p.evaluate(()=>window.OnyouCampaign.status(1));
        assert.equal(result.parts,0);
        assert.equal(result.entries,0);
        assert.equal(await p.locator('#journey-list .node.locked').count(),4);
        console.log(width,'홍해 표시 후 구성 안내에서 미리보기·복귀, 조각 및 도감 0, 잠근 이야기 4개 유지');
      } catch(e) {
        issues.push({width,error:e.message});
      } finally { await ctx.close(); }
    }
    assert.deepEqual(issues,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e); process.exitCode=1;});
