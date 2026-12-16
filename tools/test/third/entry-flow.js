// 사용법: node tools/test/third/entry-flow.js 결과폴더 [녹화폴더] [URL]
// 진입→연구실→애굽→단계 교체→복구→강기슭. 저장과 요소 위치는 읽기만 하고 조작은 버튼으로 한다.
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gameOrigin, proxy} = require('../game-server');
const layoutIssues = require('../layout-issues');
const out = path.resolve(process.argv[2] || 'dist/check/entry-flow');
const video = process.argv[3] && path.resolve(process.argv[3]);
const viewport = {width:390,height:844};
(async () => {
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({proxy, args:['--enable-unsafe-swiftshader']});
  const errors = [], start = Date.now();
  try {
    const url = process.argv[4] || await gameOrigin(browser) + '/index.html';
    const context = await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce',
      recordVideo: video ? {dir:video,size:viewport} : undefined});
    const p = await context.newPage();
    p.setDefaultTimeout(20000);
    p.setDefaultNavigationTimeout(60000);
    p.on('pageerror',e=>errors.push(e.message));
    const snap = async name => {
      await p.evaluate(()=>document.fonts.ready);
      await p.screenshot({path:path.join(out,name+'.png')});
      console.log(Date.now()-start,name);
      if (video) await p.waitForTimeout(650);
    };
    const button = name => p.getByRole('button',{name,exact:true});
    const tap = async locator => {
      await locator.tap();
      if (video) await p.waitForTimeout(280);
    };
    const check = async name => {
      const issues = await p.evaluate(layoutIssues, '#app > .screen');
      if (issues.length) errors.push({name,issues});
      await snap(name);
    };
    const save = () => p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')));
    const stage = async n => {
      await tap(button('단계'));
      await tap(p.locator('.tier').nth(n));
      await tap(button('출발 준비 완료'));
    };
    try {
      await p.goto(url);
      await check('01-시작');
      await tap(button('소리 끄기'));
      await tap(button('온우 선택 화면 열기'));
      await tap(p.locator('.tier').first());
      assert.equal(await p.locator('.char').nth(2).getAttribute('aria-pressed'),'true');
      await check('02-친구');
      await tap(button('출발 준비 완료'));
      await check('03-지도');
      await tap(p.locator('[data-place=lab]'));
      await check('04-연구실');
      await p.locator('.lab-part').nth(1).press('Enter');
      assert.match(await p.locator('.lab-hint').innerText(),/휴의 나침반 바늘/);
      await p.locator('.lab-part').nth(2).press('Space');
      assert.match(await p.locator('.lab-hint').innerText(),/온우의 등불 유리/);
      await snap('05-도감');
      assert.equal(await p.locator('button.lab-entry').count(),0);
      await tap(button('돌아가기'));
      await tap(p.locator('[data-place=egypt]'));
      await tap(button('짓고 있는 성 살펴보기'));
      await p.locator('.by-caption').filter({hasText:'새 왕'}).waitFor();
      await snap('06-애굽');
      await tap(button('시간표로 돌아가기'));
      const before = await save();
      assert.equal(before.journey.id,'EX-00');
      await stage(2);
      assert(!((await save()).journey));
      await stage(0);
      assert.deepEqual((await save()).journey,before.journey);
      await p.reload();
      await check('07-이어하기');
      await tap(button('이어서 탐험하기'));
      await p.locator('.by-screen').waitFor();
      await snap('08-복구');
      await tap(button('시간표로 돌아가기'));
      await tap(p.locator('#campaign-open'));
      await check('09-원정');
      await tap(p.locator('#campaign-continue'));
      await p.locator('#gs-field[data-tier=young]').waitFor();
      assert.equal(await button('8~10세').isVisible(),false);
      assert.equal(await p.evaluate(()=>window.OnyouCampaign.sound()),false);
      assert.equal((await save()).char,'onwoo');
      await snap('10-강기슭');
      assert.deepEqual(errors,[]);
      console.log('단계·친구·음소거·연구실·이전 위치·강기슭 통과');
    } catch (e) {
      await snap('중단').catch(()=>{});
      console.log(JSON.stringify(errors)); throw e;
    } finally {
      await context.close();
      if (video) await p.video().saveAs(path.join(video,'진입.webm'));
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
