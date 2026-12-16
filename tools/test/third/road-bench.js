// node tools/test/third/road-bench.js [증거 폴더] [로컬 사이트의 기본 주소]
// 수레를 민 직후 첫 손동작을 새 프로필마다 한 번만 시도한다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = process.argv[2] || 'dist/check/road-bench';
async function test(browser, url, mode) {
  const p = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const dialog = p.locator('#rd-dialog');
  const button = name => dialog.getByRole('button',{name,exact:true});
  const action = p.locator('#rd-act');
  const toast = p.locator('#rd-toast');
  const shot = label => p.screenshot({path:path.join(out,mode+'-'+label+'.jpg')});
  try {
    await p.goto(url);
    await action.waitFor();
    await p.evaluate(() => document.fonts.ready);
    await action.tap();
    await p.getByRole('button',{name:'한 수 되돌리기',exact:true}).tap();
    const box = await p.locator('#rd-world').boundingBox();
    const act = await action.boundingBox();
    const center = {x:act.x+act.width/2,y:act.y+act.height/2};
    const stick = await p.context().newCDPSession(p);
    const send = (type,pt) => stick.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
    const cart = f => ({x:box.x+box.width*(.56+.11*f),y:box.y+box.height*(.57+.05*f)});
    await send('touchStart',cart(0));
    for (const f of [.4,.7,1]) await send('touchMove',cart(f));
    await send('touchEnd');
    const start = Date.now();
    if (mode==='enter') await action.press('Enter');
    else {
      await send('touchStart',center);
      if (mode==='slide') await send('touchMove',{...center,x:center.x+28});
      await send(mode==='cancel'?'touchCancel':'touchEnd');
    }
    const elapsed = Date.now()-start;
    await p.waitForTimeout(500);
    assert.match(await toast.textContent(),/작업대에 닿았다/);
    await shot('첫입력');
    if (mode==='slide'||mode==='cancel') {
      assert.equal(await dialog.isVisible(),false,'취소와 밀기는 탭에 포함하지 않는다');
      await action.tap();
    }
    assert.equal(await button('손으로 고르게 누르기').isVisible(),true, '첫 탭에 흙 다지기가 열려야 한다');
    await button('손으로 고르게 누르기').tap();
    for (let i=0;i<3;i++) await button('흙을 한 겹 누르기').tap();
    assert.match(await toast.textContent(),/세 겹/);
    await shot('세겹');
    assert.deepEqual(errors,[]);
    console.log(mode, '수레 놓기부터 첫 입력 끝까지',elapsed,'ms · 흙 세 겹 완료');
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = process.argv[3] || (await gameOrigin(browser))+'/';
    assert.match(origin,/^http:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:bible_onyou\/)?$/);
    const url = new URL('expedition.html#road',origin).href;
    for (const mode of ['tap','cancel','slide','enter']) await test(browser,url,mode);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e);process.exitCode=1; });
