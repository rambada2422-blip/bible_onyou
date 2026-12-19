// 크리스마스 최종판 고침 111 (12-19) · 출 14:22 홍해 '홍해를 건너는 대행렬': 행렬의 할 일(아이·소·양 찾기와 '한 가족을 따라 찍기')을
// 다 마친 그때, 하나 남은 금빛 나가는 단추 '홍해 영상으로 돌아가기'(화면 맨 위)가 화면 안에 보이고 손가락이 가는 자리(포커스)도 그 단추다. 새 문구 없음.
// 아이 흉내 157·158판 둘째 (11~13세·14~19세, 가로 844×390)에서 찾음: 마지막 찾기를 마치고 '행렬로 돌아가기'를 누르면 화면이
// 그 찾기 단추로 내려가, 나가는 단추가 화면 위로 밀려났다. 봇은 진한 장면 칩과 재생만 거듭 누르다 '같은 화면 10번'에서 멈췄다.
// 측정 (고치기 전): 찾기로 끝낸 길은 다섯 크기 × 세 나이 15경우 가운데 3경우(360×740)만 화면 안, 가족 사진으로 끝낸 길은 6경우
// (360×740·390×664)만 화면 안. 나가는 단추가 화면 위로 27~483px 밀려남.
// 1) 찾기로 끝냄: 가족 사진은 마침, 찾기는 둘만 → '양 찾기'로 마지막을 찾고 '행렬로 돌아가기' → 다 마침, 나가는 단추가 화면 안·금빛·포커스.
// 2) 가족 사진으로 끝냄: 찾기는 셋 다 마침, 가족 사진은 한 장 남음 → 사진판에서 마저 잇고 '닫기' → 1)과 같다.
// 3) 나가는 단추를 누르면 '홍해를 건너다' 영상 화면의 '홍해 본편으로 돌아가기'도 화면 안·금빛이다.
// 4) 다 마치기 전(찾기가 남음)은 예전처럼 방금 찾은 단추로 돌아간다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-crowd-landscape');
const GOLD = 'rgb(244, 197, 111)';
// 나이별 가족 사진 (영상 프레임 번호): 8~10세 두 장, 11~13세 세 장, 14~19세 네 장
const FAMILY = {0:{photos:[10, null, null, 240], n:2}, 1:{photos:[10, 90, null, 240], n:3}, 2:{photos:[10, 90, 150, 240], n:4}};

async function play(browser, origin, {w, h, tier, last, shots}) {
  const name = `${['8~10', '11~13', '14~19'][tier]}세 ${w}×${h} ${{find:'찾기로 끝냄', family:'가족 사진으로 끝냄', early:'다 마치기 전'}[last]}`;
  const p = await browser.newPage({viewport:{width:w, height:h}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const crowd = p.locator('.rs-film-screen.crowd-screen'), film = p.locator('.rs-film-screen.sea-screen');
  // 나가는 단추가 화면 안에 있고 그 가운데를 누르면 그 단추가 눌리는가 (다른 것에 가리지 않음).
  const exitState = screen => p.evaluate(sel => {
    const s = document.querySelector(sel), exit = s.querySelector('.rs-film-back'), r = exit.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {finished: s.hasAttribute('data-finished'), label: exit.textContent.trim(), at: [Math.round(r.top), Math.round(r.bottom)],
      inView: r.top >= 0 && r.bottom <= innerHeight && !!hit && exit.contains(hit), gold: getComputedStyle(exit).backgroundColor,
      focus: document.activeElement === exit, focused: (document.activeElement?.textContent || '').trim().slice(0, 20)};
  }, screen);
  const settle = screen => p.waitForFunction(sel => {
    const exit = document.querySelector(sel + ' .rs-film-back'), r = exit.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight;
  }, screen, {timeout:1500}).catch(() => {});

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  // 찾기 기록 (아이=1, 소=2, 양=4)과 가족 사진 기록을 채워 둔다.
  const family = FAMILY[tier];
  await p.evaluate(([family, k, last]) => {
    const app = BO.app2d, snaps = [];
    app.state.redSeaPhotos = last === 'family' ? 7 : last === 'find' ? 3 : 1;
    snaps[k] = {photos:family.photos, at:family.photos[3], index:last === 'family' ? family.n - 1 : family.n};
    app.state.seaSnapshots = snaps; app.save();
  }, [family, tier, last]);
  await p.goto('about:blank'); await p.goto(origin + '/index.html#redsea-drum');
  const mute = p.locator('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  await btn('홍해 횡단 영상 보기').tap();
  await p.waitForFunction(() => document.querySelector('.sea-film')?.readyState >= 1);
  await btn('건너는 행렬 자세히 보기').tap();
  await crowd.waitFor();
  assert.equal((await exitState('.rs-film-screen.crowd-screen')).finished, false, name + ': 들어갈 때는 할 일이 남음');

  if (last === 'family') {
    await crowd.locator('.sf-enter').tap();
    await p.locator('.sf-dialog .sf-snap:enabled').waitFor();
    await btn('이어 보기').tap();
    await p.locator(`.sf-photo[data-shot="3"]`).tap();
    await btn('닫기').tap();
    await p.locator('.sf-dialog').waitFor({state:'detached'});
  } else {
    await btn('양 찾기').tap();
    await btn('양 사진 찍기').tap();
    await btn('행렬로 돌아가기').tap();
  }
  if (last === 'early') {
    await p.waitForTimeout(300);
    const s = await exitState('.rs-film-screen.crowd-screen');
    assert.equal(s.finished, false, name + ': 소 찾기가 남음');
    assert.match(s.focused, /^양 찾기/, name + ': 다 마치기 전은 방금 찾은 단추로 돌아감 ' + JSON.stringify(s));
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close();
    console.log(`${name} 통과 · 포커스 '${s.focused}'`);
    return;
  }
  await settle('.rs-film-screen.crowd-screen');
  if (shots) await p.screenshot({path:path.join(out, `${w}x${h}-${last}.jpg`), quality:86});
  const s = await exitState('.rs-film-screen.crowd-screen');
  assert.equal(s.finished, true, name + ': 행렬의 할 일을 다 마침');
  assert.equal(s.label, '홍해 영상으로 돌아가기');
  assert(s.inView, name + ': 다 마친 그때 나가는 단추가 화면 안 ' + JSON.stringify(s));
  assert(s.focus, name + ': 손가락이 가는 자리(포커스)가 나가는 단추 ' + JSON.stringify(s));
  assert.equal(s.gold, GOLD, name + ': 나가는 단추 금빛');

  // 나가는 단추를 누르면 영상 화면. 그 화면의 나가는 단추도 화면 안·금빛.
  await crowd.locator('.rs-film-back').tap();
  await film.waitFor();
  await settle('.rs-film-screen.sea-screen');
  const f = await exitState('.rs-film-screen.sea-screen');
  assert.equal(f.label, '홍해 본편으로 돌아가기');
  assert(f.finished && f.inView, name + ': 영상 화면의 나가는 단추가 화면 안 ' + JSON.stringify(f));
  assert.equal(f.gold, GOLD, name + ': 영상 화면의 나가는 단추 금빛');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close();
  console.log(`${name} 통과 · 행렬 나가는 단추 ${s.at} · 영상 화면 나가는 단추 ${f.at}`);
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  let n = 0;
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {w:844, h:390, tier:0, last:'find', shots:true},
      {w:844, h:340, tier:1, last:'find'},
      {w:568, h:320, tier:2, last:'find'},
      {w:390, h:664, tier:0, last:'find'},
      {w:360, h:740, tier:1, last:'find'},
      {w:844, h:340, tier:0, last:'family', shots:true},
      {w:568, h:320, tier:1, last:'family'},
      {w:844, h:390, tier:2, last:'family'},
      {w:390, h:664, tier:2, last:'family'},
      {w:844, h:390, tier:1, last:'early'}
    ]) { await play(browser, origin, plan); n++; }
  } finally { await browser.close(); }
  console.log(`홍해 대행렬 할 일을 다 마친 그때 나가는 단추가 화면 안·포커스 · ${n}경우 · no errors`);
})().catch(e => { console.error(e); process.exit(1); });
