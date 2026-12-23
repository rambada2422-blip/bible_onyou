// 물벽과 길 지도에서 탐험 입구까지. 실제 UI로 걸으며 저장은 읽기만 한다.
// node tools/test/third/crossing-home.js <기록 폴더> [http://127.0.0.1:포트/bible_onyou/]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin } = require('../game-server');
const [out, staging] = process.argv.slice(2);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-webgl'] });
  const log = [], errors = [];
  try {
    const base = staging ? new URL(staging) : new URL('/web/', await gameOrigin(browser));
    assert.equal(base.hostname,'127.0.0.1');
    const home = new URL(staging ? 'preview.html' : 'index.html',base);
    const trip = new URL('expedition.html',base);
    const portrait = { width: 320, height: 568 }, landscape = { width: 568, height: 320 };
    const ctx = await browser.newContext({ viewport: portrait, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.setDefaultNavigationTimeout(60000);
    ctx.on('weberror', e => errors.push(e.error().message));
    const hit = name => p.getByRole('button',{name,exact:true});
    const back = p.getByRole('link',{name:'탐험 입구',exact:true});
    const read = key => p.evaluate(k => JSON.parse(localStorage.getItem(k)),key);
    const crossing = () => read('onyou.crossing.v1');
    const road = () => read('onyou.exodus.road.v1');
    const shot = async (id, target) => {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(160);
      await p.screenshot({ path:path.join(out,id+'.jpg'),quality:88 });
      const info = target ? await target.evaluate(el => {
        const r=el.getBoundingClientRect();
        return { x:r.x, y:r.y, w:r.width, h:r.height, focused:el===document.activeElement,
          visible:r.x>=0 && r.y>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) };
      }) : null;
      log.push({id, url:p.url(), size:p.viewportSize(), info});
      if (target) assert(info.visible && info.w>=44 && info.h>=44, JSON.stringify(log.at(-1)));
      if (target===back && await p.locator('#cx-cover').isVisible()) {
        const ref=await p.locator('#cx-cover .cx-kicker').boundingBox();
        assert(ref.y >= info.y+info.h,id+' 입구 링크가 출애굽기 장절을 가림');
      }
    };
    async function enter() {
      await p.getByText('다른 탐험',{exact:true}).tap();
      await hit('구름을 따라 · 출애굽기 원정').tap();
      await p.locator('#cx-cover').waitFor();
      assert.equal(p.url(),trip.href);
    }
    async function verifyHome() {
      await p.waitForURL(home.href+'#home');
      await p.getByText('다른 탐험',{exact:true}).waitFor();
    }
    async function keyToHome() {
      for (let n=0;n<8 && !await back.evaluate(el=>el===document.activeElement);n++)
        await p.keyboard.press('Shift+Tab');
      assert(await back.evaluate(el=>el===document.activeElement));
      await p.keyboard.press('Enter');
      await verifyHome();
    }

    await p.goto(home.href+'#marah');
    await hit('탐험 입구').tap();
    await verifyHome();
    await enter();
    assert.equal(await back.getAttribute('href'),home.href+'#home');
    await p.keyboard.press('Tab');
    assert(await back.evaluate(el=>el===document.activeElement));
    await shot('01-단독입구',back);
    await p.setViewportSize(landscape);
    await shot('02-입구가로',back);
    await back.tap();
    await verifyHome();
    assert.equal(await crossing(),null);
    await p.getByText('다른 탐험',{exact:true}).tap();
    await hit('광야 본편 이어 보기').tap();
    await hit('탐험 입구').waitFor();
    await shot('03-광야이어보기');
    await hit('탐험 입구').tap();
    await verifyHome();
    await p.setViewportSize(portrait);
    await enter();
    if (await hit('현장음').getAttribute('aria-pressed')==='true') await hit('현장음').tap();
    await p.locator('#cx-start').tap();
    assert.equal(await back.count(),0);
    await p.waitForFunction(()=>parseInt(document.querySelector('#cx-metres').textContent,10)<125);
    await p.keyboard.press('Escape');
    await shot('04-정지',back);
    const paused = await crossing();
    assert(paused.z>0 && !paused.ended && !paused.sound);
    await p.setViewportSize(landscape);
    await hit('조작 보기').tap();
    await shot('05-조작보기',back);
    await keyToHome();
    assert.deepEqual(await crossing(),paused);
    await enter();
    await hit('바닷길 이어 걷기').waitFor();
    await shot('06-바닷길복귀',back);
    assert.deepEqual(await crossing(),paused);
    await p.locator('#cx-road').tap();
    // 최종판 P5 (12-16): 표지의 원정 입구는 3D 고센 마을을 붙인 '#road-goshen'이다. 새 원정은 마을 창부터 여는데,
    // 이 시험은 WebGL을 끈 브라우저라 마을 창이 스스로 닫히고 2D 지도(수첩 모형)로 이어 간다.
    await p.waitForURL(trip.href+'#road-goshen');
    await p.waitForFunction(()=>document.querySelector('#rd-village') && window.VillageShell && !window.VillageShell.isOpen,null,{timeout:30000});
    assert(await p.evaluate(()=>window.VillageShell.failed),'WebGL이 없으면 마을 창이 닫혔다고 기록한다');
    await p.setViewportSize(portrait);
    await hit('수레 밀기').tap();
    const moved = await road();
    assert.equal(moved.s.cart.x,4);
    await hit('원정 메뉴').tap();
    const door = hit('탐험 입구');
    await shot('07-원정메뉴',door);
    await p.setViewportSize(landscape);
    await shot('08-원정가로',door);
    await door.tap();
    await verifyHome();
    assert.deepEqual(await road(),moved);
    await enter();
    await p.locator('#cx-road').tap();
    await p.waitForURL(trip.href+'#road-goshen');
    await hit('원정 메뉴').tap();
    assert.deepEqual(await road(),moved);
    await hit('물벽 사이로').tap();
    await p.waitForURL(trip.href+'#crossing');
    await p.setViewportSize(portrait);
    await hit('바닷길 이어 걷기').tap();
    await hit('달리기').tap();
    await p.keyboard.down('d');
    await hit('짐 함께 들기').waitFor({timeout:60000});
    await p.keyboard.up('d');
    await p.keyboard.down('Space');
    await p.waitForTimeout(2600);
    await p.keyboard.up('Space');
    await hit('소고 두드리기').waitFor({timeout:60000});
    await shot('09-건너편',back);
    const done = await crossing();
    assert(done.ended && done.traveler && !done.sound);
    await back.tap();
    await verifyHome();
    await enter();
    await hit('건너편 다시 보기').waitFor();
    await shot('10-건넌뒤세로',back);
    await p.setViewportSize(landscape);
    await shot('10-건넌뒤입구',back);
    await hit('건너편 다시 보기').tap();
    await shot('11-건너편가로',back);
    await keyToHome();
    assert.deepEqual(await crossing(),done);
    assert.deepEqual(await road(),moved);

    await p.goto(trip.href+'#crossing-journey');
    await p.getByRole('link',{name:'원래 지도 돌아가기'}).waitFor();
    await shot('12-지도입구',back);
    await hit('건너편 다시 보기').tap();
    await hit('원정에서 계속').tap();
    await p.waitForURL(trip.href+'#road-arrival');
    await hit('원정 메뉴').tap();
    await p.keyboard.press('Tab');
    assert(await door.evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Enter');
    await verifyHome();

    // 후반 원정과 미개방 상태의 별도 걷기는 단독 기록을 덮거나 단독 복귀 경로를 노출하지 않는다.
    await p.setViewportSize({width:390,height:844});
    await p.goto(trip.href+'#crossing-campaign');
    const campaign = p.getByRole('link',{name:'원정 화면으로'});
    await shot('13-원정입구',campaign);
    assert.equal(await back.count(),0);
    assert.equal(await campaign.getAttribute('href'),home.href+'#campaign');
    await p.locator('#cx-start').tap();
    await hit('잠시 멈춤').tap();
    assert.equal(await back.count(),0);
    await hit('원정 화면으로').tap();
    await p.waitForURL(home.href+'#campaign');
    await p.goto(trip.href+'#desert-campaign');
    await hit('원정 메뉴').tap();
    await shot('14-별도걷기',hit('원정 화면으로'));
    assert.equal(await door.count(),0);
    await hit('원정 화면으로').tap();
    await p.waitForURL(home.href+'#campaign');
    assert.deepEqual(await crossing(),done);
    assert.deepEqual(await road(),moved);
    assert.deepEqual(errors,[]);
    log.push({pausedMetres:paused.z,finishedMetres:done.z,cart:moved.s.cart,errors});
    console.log('통과',base.href,'단독 입구·멈춤·완료·지도·키보드·후반 원정과 저장 분리');
  } finally {
    fs.writeFileSync(path.join(out,'결과.json'),JSON.stringify({log,errors},null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
