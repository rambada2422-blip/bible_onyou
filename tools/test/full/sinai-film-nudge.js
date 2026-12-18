// 크리스마스 최종판 (12-18, 고침 91) · 시내산 본편 '끊어진 산 능선 잇기' (출 19–20): 밀어야 할 쪽을 필름 위에도 금빛 단추로 보인다.
// 아이 흉내 115판 (8~10세, 360×740)에서 찾음: 헛고정 뒤 금빛 '◀' (수첩 아래 필름 단추)가 화면 밖이라 봇이 '관측창 고정'만 거듭 누르고
// 두루마리·원정 화면을 오가다 끝냈다. 잰 값 (세 나이 같음): 헛고정 뒤 아래 '◀'는 360×640·360×740·375×667 세로와 740×360·844×390
// 가로에서 화면 밖, 390×844·412×915에서만 화면 안이다. 실제 휴대폰은 주소창만큼 화면이 더 낮다 (추정).
// 1) 작은 세로 둘 (360×740·375×667)과 가로 (844×390) × 세 나이: 헛고정 전에는 필름 위 단추가 보이지 않는다.
// 2) 헛고정하면 할 일 표시가 left이고, 판 안 아래 필름 칸에 금빛 '◀'가 화면 안에 보인다 (44px 이상). '▶'는 보이지 않는다.
//    아래 '◀'도 그대로 금빛이다 (큰 화면에서는 둘 다 보임).
// 3) 필름 위 '◀'를 누르면 아래 '◀'와 같이 한 칸 (2%) 옮기고 판을 끌지 않는다. 능선이 이어지면 필름 위 단추는 사라지고
//    '관측창 고정'만 금빛이다 (처음 15%에서 일곱 번).
// 4) 판을 손가락으로 끌어 지나치면 할 일 표시가 right이고 필름 위 금빛 '▶'가 보인다. 누르면 이어지고, 고정하면 다음 단계.
// 5) 필름 위 단추는 화면 읽기와 Tab에 넣지 않는다 (판의 좌우 방향키와 아래 단추가 같은 일을 한다). 새 문구 없음, 페이지 오류 0.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sinai-film-nudge');
const GOLD = 'rgb(244, 203, 134)';
const SIZES = [[360, 740], [375, 667], [844, 390]];

async function play(browser, origin, [width, height], tier) {
  const name = ['8~10세', '11~13세', '14~19세'][tier] + ' ' + width + '×' + height;
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const board = p.locator('.sf-board');
  const look = () => p.evaluate(() => {
    const b = document.querySelector('.sf-board').getBoundingClientRect();
    const box = n => { const r = n.getBoundingClientRect(); return {x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height),
      inView:r.width > 0 && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1}; };
    const nudge = dir => { const n = document.querySelector('.sf-film-nudge[data-dir=' + dir + ']'); if (!n) return null;
      const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {shown:getComputedStyle(n).display !== 'none', ...box(n), bg:getComputedStyle(n).backgroundColor,
        top:n.contains(hit), inBoard:r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top + b.height * .35 - 1 && r.bottom <= b.bottom + 1,
        hidden:n.getAttribute('aria-hidden'), tab:n.tabIndex, text:n.textContent}; };
    const arrow = document.querySelector('.sf-arrows button[aria-label="필름 왼쪽"]');
    return {todo:document.querySelector('.sf-game').dataset.todo || null, move:document.querySelector('.sf-film-strip img')?.style.transform || '',
      left:nudge('left'), right:nudge('right'), arrow:arrow && {...box(arrow), bg:getComputedStyle(arrow).backgroundColor},
      shutter:getComputedStyle(document.querySelector('.sf-action-bar .sf-shutter')).backgroundColor};
  });
  const shownNudge = (v, dir, where) => {
    const n = v[dir];
    assert.ok(n && n.shown, name + ' ' + where + ': 필름 위 ' + dir + ' 단추가 보임');
    assert.ok(n.inView && n.top, name + ' ' + where + ': 필름 위 단추가 화면 안 ' + JSON.stringify(n));
    assert.ok(n.inBoard, name + ' ' + where + ': 필름 위 단추는 판 안 아래 필름 칸 ' + JSON.stringify(n));
    assert.ok(n.w >= 44 && n.h >= 44, name + ' ' + where + ': 44px 이상 ' + n.w + '×' + n.h);
    assert.equal(n.bg, GOLD, name + ' ' + where + ': 금빛');
    assert.equal(n.text, dir === 'left' ? '◀' : '▶', name + ' ' + where + ': 새 문구 없이 화살표만');
    assert.equal(n.hidden, 'true', name + ' ' + where + ': 화면 읽기에 넣지 않음');
    assert.equal(n.tab, -1, name + ' ' + where + ': Tab에 넣지 않음');
  };
  const noNudge = (v, where) => {
    for (const dir of ['left', 'right']) assert.ok(!v[dir] || !v[dir].shown, name + ' ' + where + ': 필름 위 ' + dir + ' 단추 없음');
  };
  try {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#sinai');
    await p.locator('.sf-game').waitFor();
    await board.scrollIntoViewIfNeeded();
    let r = await board.boundingBox();
    await p.touchscreen.tap(r.x + r.width * .14, r.y + r.height * .62);
    await btn('사진 찍기').tap();
    await p.locator('.sf-task-title', {hasText:'끊어진 산 능선 잇기'}).waitFor();

    let v = await look();
    assert.equal(v.todo, 'shoot', name + ' 능선 처음');
    noNudge(v, '헛고정 전');
    await btn('관측창 고정').tap();
    v = await look();
    assert.equal(v.todo, 'left', name + ' 헛고정 뒤 할 일 표시');
    assert.equal(v.arrow.bg, GOLD, name + ' 아래 ◀도 금빛 그대로');
    shownNudge(v, 'left', '헛고정 뒤');
    assert.ok(!v.right.shown, name + ' 헛고정 뒤: ▶ 없음');
    const arrowSeen = v.arrow.inView;
    if (width === 360) await p.screenshot({path:path.join(out, 't' + tier + '-' + width + '-헛고정뒤.jpg'), quality:86});
    assert.equal(v.move, 'translateX(15%)', name + ' 처음 필름 자리');

    // 3) 필름 위 '◀'를 일곱 번 누르면 15% → 1%로 이어진다 (한 번에 2%, 판을 끌지 않음).
    let taps = 0;
    while (v.todo === 'left' && taps < 10) {
      const before = parseFloat(v.move.replace(/[^\d.-]/g, ''));
      await p.locator('.sf-film-nudge[data-dir=left]').tap();
      taps++;
      v = await look();
      assert.equal(parseFloat(v.move.replace(/[^\d.-]/g, '')), before - 2, name + ' 필름 위 ◀ ' + taps + '번: 한 칸');
      if (v.todo === 'left') shownNudge(v, 'left', '◀ ' + taps + '번 뒤');
    }
    assert.equal(taps, 7, name + ' 일곱 번에 이어짐');
    assert.equal(v.todo, 'shoot', name + ' 능선이 이어짐');
    assert.equal(v.shutter, GOLD, name + ' 이어지면 관측창 고정 금빛');
    noNudge(v, '이어진 뒤');

    // 4) 손가락으로 끌어 지나치면 '▶'.
    r = await board.boundingBox();
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints:x === null ? [] : [{x, y:r.y + r.height * .7}]});
    try {
      await touch('touchStart', r.x + r.width * .58);
      for (let n = 1; n <= 5; n++) await touch('touchMove', r.x + r.width * (.58 - .1 * n / 5));
      await touch('touchEnd', null);
    } finally { await cdp.detach(); }
    v = await look();
    assert.equal(v.todo, 'right', name + ' 지나침 ' + v.move);
    shownNudge(v, 'right', '지나친 뒤');
    assert.ok(!v.left.shown, name + ' 지나친 뒤: ◀ 없음');
    taps = 0;
    while (v.todo === 'right' && taps < 10) { await p.locator('.sf-film-nudge[data-dir=right]').tap(); taps++; v = await look(); }
    assert.equal(v.todo, 'shoot', name + ' ▶로 되돌아 이어짐 (' + taps + '번)');
    noNudge(v, '되돌아 이어진 뒤');
    assert.equal(await p.getByRole('button', {name:/^[◀▶]$/}).count(), 0, name + ' 화살표만 적힌 단추는 화면 읽기에 없음');
    await btn('관측창 고정').tap();
    await p.locator('.sf-task-title', {hasText:'백성이 멈춰 선 자리'}).waitFor();
    assert.equal(await p.locator('.sf-film-nudge').count(), 0, name + ' 셋째 단계에는 필름 단추 없음');
    assert.deepEqual(errors, [], name + ' 오류');
    console.log(name, '헛고정 뒤 필름 위 금빛 ◀ (아래 ◀ ' + (arrowSeen ? '화면 안' : '화면 밖') + ') → 일곱 번에 이어짐 → 지나치면 ▶ → 고정');
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  let n = 0;
  try {
    const origin = await gameOrigin(browser);
    for (const size of SIZES) for (const tier of [0, 1, 2]) { await play(browser, origin, size, tier); n++; }
  } finally {
    await browser.close();
  }
  console.log('시내산 능선 필름: 밀 쪽을 필름 위에도 금빛으로 (고침 91) · ' + n + '건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
