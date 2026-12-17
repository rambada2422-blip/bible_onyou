// 크리스마스 최종판 (12-17) · 출 16 광야 '만나를 거두는 아침' 관찰경: 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 28판에서 찾음: 8~10세가 맡은 일은 '두 기록 포개기' 비교선을 밀어 드러난 알갱이 자리에 표식을 남기는 것인데,
// 관찰경에서 가장 진한 단추는 선택 영상 '광야의 아침 · 10초'였다. 봇은 영상 창에 들어가 그릇 무늬(푸른 두 줄)를 찾은 뒤에도
// '영상 보기'와 '무늬 찾기'만 오가며 4분 넘게 머물렀다 (나가는 '돌아가기'는 금빛이 아닌 머리띠 단추).
// 1) 8~10세, 영상 먼저 (봇의 길): 관찰경을 열면 비교선만 금빛이고 영상 단추는 보통 색이다. 영상 창에서 무늬를 찾기 전에는
//    '돌아가기'가 금빛이 아니고 (틀린 무늬를 골라도), 맞는 무늬를 고르면 금빛은 '돌아가기' 하나다. 돌아오면 다시 비교선이 금빛,
//    비교선을 끝까지 밀면 금빛은 알갱이 동그라미로 옮겨 간다. 새로 고쳐도 같다. 다시 연 영상 창은 처음부터 '돌아가기'가 금빛이다.
//    동그라미를 누르면 관찰경이 닫히고 다음 차례로 넘어간다.
// 2) 8~10세, 비교선 먼저: 비교선 → 동그라미 순서로 금빛이 옮겨 가고, 영상 단추는 끝까지 보통 색이다.
// 3) 11~13세: 금빛 없음. 영상 단추는 원래 진한 색, 무늬를 찾아도 '돌아가기'는 원래 색이다.
// 4) 수첩의 '만나 들판 다시 살피기' (나이와 상관없이 원래 판): 금빛 없음.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/desert-grain-young');
const GOLD = 'rgb(244, 197, 111)', RING = 'rgb(255, 207, 92)';
const FILM = 'rgb(32, 86, 80)', PLAIN = 'rgb(255, 250, 240)', EXIT = 'rgb(36, 77, 73)', CIRCLE = 'rgba(33, 76, 71, 0.46)';

async function play(browser, origin, plan) {
  const {name, tier, filmFirst, record} = plan;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const lens = p.locator(record ? '.mr-lens' : '.wf-optics .wf-dialog-body');
  const slider = p.getByRole('slider', {name:'이슬 전후 사진 비교선'});
  const film = p.locator('.dew-view');
  // 관찰경에서 지금 무엇이 금빛인가: 비교선(바늘 색과 둘레 빛), 알갱이 동그라미, 영상 단추 색.
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.wf-ground-tools'), input = box.querySelector('input');
    const mark = document.querySelector('.wf-grain-mark'), open = document.querySelector('.dew-open');
    const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
    return {
      grain: box.closest('.wf-dialog-body')?.dataset.grain || null,
      thumb: getComputedStyle(input).accentColor,
      glow: getComputedStyle(box).boxShadow,
      mark: shown(mark) ? getComputedStyle(mark, '::before').backgroundColor : null,
      film: getComputedStyle(open).backgroundColor
    };
  });
  async function lensIs(want, where) {
    const v = await look();
    const tag = name + ' ' + where + ': ';
    assert.equal(v.thumb === GOLD, want === 'slide', tag + '비교선 바늘 금빛 ' + v.thumb);
    assert.equal(v.glow.includes('255, 207, 92'), want === 'slide', tag + '비교선 둘레 빛 ' + v.glow);
    if (want === 'mark') assert.equal(v.mark, RING, tag + '알갱이 동그라미 금빛');
    else if (v.mark !== null) assert.equal(v.mark, CIRCLE, tag + '알갱이 동그라미 원래 색');
    assert.equal(v.film, want === 'plain' || want === 'done' ? FILM : PLAIN, tag + '영상 단추 색');
    return v;
  }
  // 영상 창의 '돌아가기'가 금빛인가. 금빛일 때는 창에 다른 금빛 단추가 없다.
  async function exitIs(gold, where) {
    const colors = await film.evaluate(d => Array.from(d.querySelectorAll('button'), b => [b.textContent.trim(), getComputedStyle(b).backgroundColor]));
    const exit = colors.find(([t]) => t === '돌아가기');
    assert.equal(exit[1], gold ? GOLD : EXIT, name + ' ' + where + ': 돌아가기 색');
    assert.deepEqual(colors.filter(([t, c]) => c === GOLD && t !== '돌아가기'), [], name + ' ' + where + ': 다른 금빛 단추');
  }
  async function enterFilm() {
    await p.locator('.dew-open').tap();
    await film.waitFor();
    assert.equal(await film.evaluate(d => d.hasAttribute('data-young')), tier === 0 && !record, name + ': 영상 창 8~10세 표시');
  }
  async function findPattern() {
    await p.waitForFunction(() => document.querySelector('.dew-view video')?.readyState >= 1);
    await btn('이슬').tap(); await btn('알갱이').tap();
    await p.waitForFunction(() => { const v = document.querySelector('.dew-view video'); return v.currentTime > 8 && !v.seeking; });
    await btn('무늬 찾기').tap();
    await exitIs(false, '무늬 고르기 전');
    await btn('노란 세모').tap();
    await exitIs(false, '틀린 무늬 뒤');
    await btn('푸른 두 줄').tap();
    await exitIs(tier === 0 && !record, '맞는 무늬 뒤');
  }
  async function leaveFilm() {
    await film.locator('.dew-exit').tap();
    await film.waitFor({state:'detached'});
  }
  async function slideToEnd() {
    // 아이 손가락처럼 바늘을 잡아 오른쪽 끝까지 끈다.
    const box = await slider.boundingBox();
    await p.mouse.move(box.x + 8, box.y + box.height / 2);
    await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(box.x + 8 + (box.width - 8) * k / 6, box.y + box.height / 2);
    await p.mouse.up();
    assert.equal(await slider.inputValue(), '100', name + ': 비교선 끝까지');
  }

  if (record) {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto('about:blank'); await p.goto(origin + '/index.html#manna-record');
    await btn('풀잎 곁 이슬 확대').tap();
    await slider.waitFor();
    await lensIs('plain', '수첩 처음');
    await enterFilm(); await findPattern(); await leaveFilm();
    await slideToEnd();
    await lensIs('plain', '수첩 비교선 뒤');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await p.goto('about:blank'); await p.goto(origin + '/index.html#manna');
  await p.locator('.wf-pin').tap();
  // 11세 이상은 세 친구 가운데 접사 렌즈를 든 최온을 직접 부른다 (8~10세는 맡은 일만 바로 한다).
  if (tier !== 0) await p.locator('button', {hasText:'최온 · 10세'}).first().tap();
  await btn('접사 렌즈로 살펴보기').tap();
  await slider.waitFor();
  assert.equal(await p.locator('.wf-optics').evaluate(d => d.classList.contains('wf-young')), tier === 0, name + ': 관찰경 8~10세 표시');

  if (tier !== 0) {
    await lensIs('plain', '처음');
    await enterFilm(); await findPattern(); await leaveFilm();
    await slideToEnd();
    await lensIs('plain', '비교선 뒤');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }

  await lensIs('slide', '처음');
  await shot('1-처음-비교선.jpg');
  if (filmFirst) {
    await enterFilm(); await findPattern();
    await shot('2-무늬찾음-돌아가기.jpg');
    await leaveFilm();
    await lensIs('slide', '영상에서 돌아온 뒤');
  }
  await slideToEnd();
  await lensIs('mark', '비교선 뒤');
  await shot(filmFirst ? '3-알갱이-동그라미.jpg' : '3b-알갱이-동그라미.jpg');
  if (filmFirst) {
    // 새로 고쳐도 관찰경과 금빛이 그대로다. 무늬를 이미 찾았으니 다시 연 영상 창은 처음부터 '돌아가기'가 금빛이다.
    await p.reload();
    await slider.waitFor();
    await lensIs('mark', '새로 고친 뒤');
    assert.equal(await p.locator('.dew-open').textContent(), '아침 다시 보기 · 10초', name + ': 영상 단추 이름');
    await enterFilm();
    await exitIs(true, '다시 연 영상 창');
    await leaveFilm();
    await lensIs('mark', '다시 연 영상에서 돌아온 뒤');
  } else {
    await enterFilm();
    await exitIs(false, '비교선 뒤 연 영상 창');
    await leaveFilm();
  }
  await p.getByRole('button', {name:'알갱이 위치 기록'}).tap();
  await p.locator('.wf-optics').waitFor({state:'detached'});
  const after = await p.evaluate(() => {
    const w = BO.app2d.state.wilderness, stop = w.stops?.[w.index] || {};
    return {marked: stop.grainMarked === true, phase: stop.phase};
  });
  assert.equal(after.marked, true, name + ': 알갱이 표식 저장');
  assert(after.phase >= 1, name + ': 다음 차례로 넘어감 ' + JSON.stringify(after));
  await shot(filmFirst ? '4-표식뒤.jpg' : '4b-표식뒤.jpg');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'8~10세 영상 먼저', tier:0, filmFirst:true, shots:true},
      {name:'8~10세 비교선 먼저', tier:0, filmFirst:false, shots:true},
      {name:'11~13세', tier:1},
      {name:'8~10세 수첩', tier:0, record:true}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 만나 관찰경 8~10세 지금 할 일 하나만 금빛 · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
