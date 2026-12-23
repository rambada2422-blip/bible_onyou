// 고침 127 · 처음 화면의 타임머신을 누르면 타임머신이 눌린다 (세 친구 그림의 단추에 덮이지 않는다).
// 선물판에서는 세 친구 단추의 빈 위쪽이 타임머신을 덮어, 타임머신을 눌러도 온우 선택 화면이 열렸다.
//  1  타임머신의 가운데와 네 방향이 모두 타임머신 단추다. 누를 곳은 44px 이상이고, 온우의 얼굴 위에 그려지지 않는다.
//  2  새 저장: 타임머신을 누르면 '탐험 시작'과 같은 화면이 열린다. 하던 저장: '이어서 탐험하기'와 같은 곳으로 간다.
//  3  세 친구는 그림을 누르면 전처럼 그 친구가 골라진 화면이 열린다.
// 사용: node tools/test/full/title-timemachine.js <결과 폴더>
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const out = path.resolve(process.argv[2] || 'dist/check/title-timemachine');
const SIZES = [[390, 844], [360, 740], [375, 667], [320, 568], [280, 520], [768, 1024], [844, 390], [740, 360], [667, 375], [568, 320], [740, 300]];
const FRIENDS = ['최온', '휴', '온우'];

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy }), problems = [], errors = [];
  try {
    const url = (await gameOrigin(browser)) + '/index.html';
    async function size([width, height]) {
      const tag = width + 'x' + height, say = m => problems.push(tag + ' ' + m);
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      context.on('weberror', e => errors.push(tag + ' ' + e.error().message));
      const p = await context.newPage();
      p.setDefaultTimeout(30000);
      const button = name => p.getByRole('button', { name, exact: true });
      // 그림의 한가운데를 손가락으로 짚는다 (단추를 찾아 주는 도움 없이).
      const poke = async (name, y = .5) => { const b = await button(name).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height * y); };
      // 고르는 화면이 열렸을 때 골라져 있는 친구 (없으면 빈 줄).
      const picked = async () => { await p.locator('.tier').first().waitFor(); return p.locator('.char[aria-pressed=true]').evaluateAll(l => l.map(b => b.dataset.friend)); };
      try {
        await p.goto(url);
        await button('탐험 시작').waitFor();
        await p.evaluate(() => document.fonts.ready);
        const m = await p.evaluate(() => {
          const clock = document.querySelector('.launch-clock'), r = clock.getBoundingClientRect();
          const wrong = [[.5, .5], [.2, .5], [.8, .5], [.5, .2], [.5, .8]].filter(([x, y]) => !clock.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)));
          const img = document.querySelector('.trio button:last-child img').getBoundingClientRect();
          const tall = Math.min(img.height, img.width * 780 / 450);
          // 온우의 얼굴: 그림 위에서 4~19%, 가운데 ±9%.
          const face = { left: img.left + img.width / 2 - tall * .052, right: img.left + img.width / 2 + tall * .052, top: img.bottom - tall * .93, bottom: img.bottom - tall * .8 };
          return { w: r.width, h: r.height, wrong, face, clock: { left: r.left, right: r.right, top: r.top, bottom: r.bottom } };
        });
        if (m.wrong.length) say('타임머신이 덮임: ' + JSON.stringify(m.wrong));
        if (m.w < 44 || m.h < 44) say('타임머신이 44px보다 작음: ' + m.w + '×' + m.h);
        if (m.clock.right > m.face.left && m.clock.left < m.face.right && m.clock.bottom > m.face.top + 2 && m.clock.top < m.face.bottom) say('타임머신이 온우의 얼굴에 겹침');
        await p.screenshot({ path: path.join(out, tag + '.png') });
        await button('탐험 시작').tap();
        const usual = await picked();
        await p.reload(); await button('탐험 시작').waitFor();
        await poke('타임머신 타기');
        const opened = await picked();
        if (JSON.stringify(opened) !== JSON.stringify(usual)) say("타임머신이 '탐험 시작'과 다른 화면을 엶: " + opened);
        for (const [i, name] of FRIENDS.entries()) {
          await p.reload(); await button('탐험 시작').waitFor();
          await poke(name + ' 선택 화면 열기', .45);
          const got = await picked();
          if (got.length !== 1 || got[0] !== ['choeon', 'hyu', 'onwoo'][i]) say(name + ' 그림이 다른 화면을 엶: ' + got);
        }
        // 하던 저장이 있을 때.
        await p.evaluate(() => { const t = BO.content.tiers[1]; localStorage.setItem('bo_demo_v1', JSON.stringify({ v: 1, tier: t.id, char: t.char, done: {}, cards: [], notes: {}, routed: false })); });
        await p.reload(); await button('이어서 탐험하기').waitFor();
        await poke('타임머신 타기');
        const map = await p.locator('[data-place=lab]').waitFor({ timeout: 8000 }).then(() => true, () => false);
        if (!map) say("하던 저장에서 타임머신이 '이어서 탐험하기'로 가지 않음");
      } catch (e) { say('멈춤: ' + e.message.split('\n')[0]); }
      await context.close();
    }
    const rest = SIZES.slice();
    await Promise.all([0, 1, 2].map(async () => { while (rest.length) await size(rest.shift()); }));
    assert.deepEqual(problems, []);
    assert.deepEqual(errors, []);
    console.log(`타임머신 단추: 화면 ${SIZES.length}가지에서 가운데·네 방향이 눌리고, 새 저장·하던 저장·세 친구가 제 화면을 엶`);
    console.log('no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
