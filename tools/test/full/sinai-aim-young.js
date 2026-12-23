// 크리스마스 최종판 (12-17) · 출 19–20 시내산 본편의 세 관측 단계: 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 29판에서 찾음: '백성이 처음 장막을 친 곳'에서 첫 '사진 찍기'로 풍경을 수첩에 담은 뒤에도 금빛은 '사진 찍기'뿐이었다.
// 봇은 큰 장막에 초점을 옮기지 못한 채 풍경만 거듭 찍다가 106초에 멈췄다 (화살표는 세 번씩 눌러 제자리로 돌아옴).
// 1) 8~10세 '백성이 처음 장막을 친 곳': 처음에는 '사진 찍기'가 금빛 (풍경 한 장은 마음대로 찍는다). 헛찍으면 '사진 찍기'는
//    보통 단추 색이 되고 짚을 그림 둘레가 금빛이다. 화살표로 옮겨도 장막 밖이면 그대로, 장막을 짚으면 '사진 찍기'만 금빛.
//    새로 고쳐도 같고, 찍으면 다음 단계로 간다. 헛찍은 풍경은 수첩의 '내가 고른 풍경'에 남는다.
// 2) 8~10세 '끊어진 산 능선 잇기': 처음에는 '관측창 고정'이 금빛. 헛고정하면 밀어야 할 쪽 화살표(◀)만 금빛이고,
//    지나치면 반대쪽(▶)이 금빛, 능선이 이어지면 '관측창 고정'만 금빛. 고정하면 다음 단계.
// 3) 8~10세 '백성이 멈춰 선 자리': 헛찍은 뒤 그림 둘레가 금빛. '장막을 친 때'를 보는 동안은 '구름이 덮인 때'만 금빛,
//    돌아오면 다시 그림 둘레 (헛찍은 것을 기억), 무리를 짚으면 '사진 찍기', 찍으면 말씀 곁에 사진 붙이기로 간다.
// 4) 11~13세: (고침 84 전) 금빛 표시 없음. '사진 찍기'는 헛찍어도 원래 금빛, 그림 둘레 빛도 없었다.
// 고침 84 (12-18, 아이 흉내 96판): 11세 이상도 8~10세와 같다. 96판 (11~13세)은 헛찍어도 금빛 그대로인 '사진 찍기'·'관측창 고정'만
// 거듭 눌러, 첫 두 단계에 약 1분씩 쓰고 셋째 단계는 9분 넘게 맴돌다 끝내지 못했다. 처음 모습은 같다 ('사진 찍기'가 원래 금빛).
// 4) 11~13세·5) 14~19세: 1)~3)과 같은 차례로 같은 금빛 한 곳.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sinai-aim-young');
const GOLD = 'rgb(244, 203, 134)', PLAIN = 'rgb(38, 58, 54)', RING = 'rgb(255, 207, 92)', PRESSED = 'rgb(219, 213, 185)';

async function play(browser, origin, plan) {
  const {name, tier} = plan;
  const young = tier === 0, cue = true; // 고침 84: 세 나이 모두 할 일 표시 (전에는 8~10세만)
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, (tier ? 't' + tier + '-' : '') + file), quality:86}); };
  const stop = () => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });
  const board = p.locator('.sf-board'), sizes = new Map();
  // 지금 무엇이 금빛인가: 할 일 표시, '사진 찍기'(또는 '관측창 고정'), 그림 둘레, 화살표, '장막을 친 때'·'구름이 덮인 때'.
  const look = () => p.evaluate(async () => {
    await document.fonts.ready;
    const game = document.querySelector('.sf-game'), shutter = document.querySelector('.sf-action-bar .sf-shutter');
    const ring = getComputedStyle(document.querySelector('.sf-board'), '::after');
    const colors = sel => Object.fromEntries(Array.from(document.querySelectorAll(sel), b => [b.getAttribute('aria-label') || b.textContent.trim(), getComputedStyle(b).backgroundColor]));
    return {
      todo: game.dataset.todo || null,
      shutter: shutter && getComputedStyle(shutter).backgroundColor,
      label: shutter && shutter.textContent.trim(),
      size: shutter && ['width', 'height'].map(k => Math.round(shutter.getBoundingClientRect()[k])),
      box: shutter && ['borderTopWidth', 'borderLeftWidth', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(shutter)[k]).join(' '),
      ring: ring.content === 'none' ? null : ring.borderTopColor,
      arrows: colors('.sf-arrows button'),
      review: colors('.sf-review button')
    };
  });
  // 금빛인 것이 want 하나뿐인지 본다. want: shoot(셔터), aim(그림 둘레), left/right(화살표), back('구름이 덮인 때').
  async function only(want, where) {
    const v = await look(), tag = name + ' ' + where + ': ';
    assert.equal(v.todo, cue ? want : null, tag + '할 일 표시 ' + v.todo);
    const shutterGold = cue ? want === 'shoot' : true;
    assert.equal(v.shutter, shutterGold ? GOLD : PLAIN, tag + '셔터 색');
    // 색만 바뀌고 단추 크기는 그대로다 (고침 29: 보통 단추 색에 테두리를 더해 2px 넓어지면 3차 sinai-feedback이 멈췄다).
    if (!sizes.has(v.label)) sizes.set(v.label, v.size);
    else assert.deepEqual(v.size, sizes.get(v.label), tag + v.label + ' 단추 크기 그대로');
    assert.equal(v.box, '0px 0px 14px 750', tag + '셔터 테·여백·굵기 그대로');
    assert.equal(v.ring, cue && want === 'aim' ? RING : null, tag + '그림 둘레');
    for (const [label, color] of Object.entries(v.arrows)) {
      const gold = cue && (want === 'left' && label.endsWith('왼쪽') || want === 'right' && label.endsWith('오른쪽'));
      assert.equal(color, gold ? GOLD : PLAIN, tag + label + ' 화살표 색');
    }
    for (const [label, color] of Object.entries(v.review)) {
      if (color === PRESSED) continue;
      assert.equal(color, cue && want === 'back' && label === '구름이 덮인 때' ? GOLD : PLAIN, tag + label + ' 색');
    }
    return v;
  }
  const tap = async (x, y) => {
    await board.scrollIntoViewIfNeeded();
    const r = await board.boundingBox();
    await p.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
    await p.waitForTimeout(120);
  };
  const shutter = label => btn(label).tap();
  try {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#sinai');
    await p.locator('.sf-game').waitFor();
    assert.equal(await p.locator('.sf-task-title').innerText(), '백성이 처음 장막을 친 곳');

    // 1) 백성이 처음 장막을 친 곳
    await only('shoot', '처음');
    await shot('1-처음-사진찍기.jpg');
    await shutter('사진 찍기');
    assert.match(await p.locator('.sf-feedback').innerText(), /풍경을 수첩에 담았어요/);
    assert.equal((await stop()).personalPhoto.scene, 'arrival');
    await only('aim', '헛찍은 뒤');
    await shot('2-헛찍은뒤-그림둘레.jpg');
    for (let i = 0; i < 2; i++) await btn('렌즈 왼쪽').tap();
    await only('aim', '화살표로 옮겨도 장막 밖');
    await shutter('사진 찍기');
    await only('aim', '두 번 헛찍음');
    await p.reload();await p.locator('.sf-game').waitFor();
    await only('aim', '새로 고친 뒤');
    await tap(.14, .62);
    await only('shoot', '장막을 짚은 뒤');
    await shot('3-장막짚음-사진찍기.jpg');
    await p.reload();await p.locator('.sf-game').waitFor();
    await only('shoot', '장막을 짚고 새로 고침');
    await shutter('사진 찍기');
    await p.locator('.sf-task-title', {hasText:'끊어진 산 능선 잇기'}).waitFor();
    let s = await stop();
    assert.equal(s.phase, 1, name + ' 다음 단계');
    assert.ok(Array.isArray(s.tentPhoto), name + ' 장막 사진 기록');

    // 2) 끊어진 산 능선 잇기
    await only('shoot', '능선 처음');
    await shutter('관측창 고정');
    await only('left', '헛고정 뒤');
    await shot('4-능선-왼쪽화살표.jpg');
    for (let i = 0; i < 6; i++) {
      await btn('필름 왼쪽').tap();
      await only('left', '왼쪽으로 ' + (i + 1) + '번');
    }
    await btn('필름 왼쪽').tap();
    await only('shoot', '능선이 이어짐');
    await btn('필름 왼쪽').tap();await btn('필름 왼쪽').tap();
    await only('right', '지나침');
    await btn('필름 오른쪽').tap();
    await only('shoot', '되돌아 이어짐');
    await shutter('관측창 고정');
    await p.locator('.sf-task-title', {hasText:'백성이 멈춰 선 자리'}).waitFor();
    assert.equal((await stop()).phase, 2, name + ' 셋째 단계');

    // 3) 백성이 멈춰 선 자리
    await only('shoot', '무리 처음');
    await shutter('사진 찍기');
    assert.equal((await stop()).personalPhoto.scene, 'witness');
    await only('aim', '무리 헛찍은 뒤');
    await btn('장막을 친 때').tap();
    await p.locator('.sf-review [aria-pressed=true]', {hasText:'장막을 친 때'}).waitFor();
    await only('back', '장막을 친 때를 보는 동안');
    await shot('5-앞장면-구름이덮인때.jpg');
    await btn('구름이 덮인 때').tap();
    await p.locator('.sf-review [aria-pressed=true]', {hasText:'구름이 덮인 때'}).waitFor();
    await only('aim', '돌아온 뒤');
    await tap(.84, .69);
    await only('shoot', '무리를 짚은 뒤');
    await shutter('사진 찍기');
    await p.locator('.sf-task-title', {hasText:'말씀 곁에 사진 붙이기'}).waitFor();
    s = await stop();
    assert.ok(Array.isArray(s.crowdPhoto), name + ' 무리 사진 기록');
    assert.equal(await p.locator('.sf-game[data-todo]').count(), 0, name + ' 사진 붙이기에는 할 일 표시 없음');
    assert.deepEqual(errors, [], name + ' 오류');
    console.log(name, '장막 → 능선 → 무리, 금빛 한 곳씩');
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세', tier:0, shots:true});
    await play(browser, origin, {name:'11~13세', tier:1, shots:true});
    await play(browser, origin, {name:'14~19세', tier:2});
  } finally {
    await browser.close();
  }
  console.log('시내산 관측 세 단계 세 나이 모두 지금 할 일 하나만 금빛 (고침 84 11세 이상) · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
