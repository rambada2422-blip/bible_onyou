// 크리스마스 최종판 (12-17) · 출 32 금송아지 사건의 세 현장: 8~10세는 지금 누를 것 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 30판에서 찾음: '산 아래 깨진 두 돌판'의 필름이 어긋난 채로도 '필름 고정하고 온우 부르기'가 늘 금빛이라
// 봇은 그 단추만 거듭 누르다 210초에 멈췄다. 첫 화면 '백성이 가져온 금고리'에는 금빛이 하나도 없어 돋보기 원을 24초 만에 찾았다.
// 또 3단계 도움 원(모든 나이)이 고른 필름을 그대로 가리켜, 원을 따라 누르면 고르기가 풀리고 다시 골라지기를 되풀이했다.
// 1) 8~10세 금고리: 처음에는 돋보기 원만 금빛. 열면 아직 안 문지른 첫 칸만 금빛이고 '기록하고 휴 부르기'는 보통 단추 색.
//    새로 고쳐도 같고, 세 칸을 다 문지르면 '기록하고 휴 부르기'만 금빛.
// 2) 8~10세 필름: 어긋나 있는 동안 '필름 고정하고 온우 부르기'는 보통 단추 색이고 지금 누를 필름 한 칸만 금빛이다.
//    한 칸을 고르면 그 자리에 들어갈 필름이 금빛 (고른 칸은 흰 테), 새로 고쳐도 같다. 이미 맞는 칸을 고르면 그 칸이 금빛
//    (다시 눌러 내려놓기). 다 맞으면 '필름 고정하고 온우 부르기'만 금빛이고, 누르면 셋째 현장으로 간다.
// 3) 11~13세·14~19세: 처음에는 금빛 표시 없음 (고정 단추 금빛). 고침 85 (12-18, 아이 흉내 97판): 필름이 어긋난 채
//    '필름 고정하고 온우 부르기'를 누른 뒤에는 8~10세와 같은 표시다 (지금 누를 필름 한 칸 금빛, 고정 단추는 보통 색).
//    97판 (14~19세)은 늘 금빛인 고정 단추를 세 번 헛누르고 필름을 골랐다 풀었다 하다 약 50초 뒤 원정 화면으로 나갔다.
//    헛누름은 저장하지 않아 새로 고치면 처음 모습으로 돌아간다. 3단계 도움 원은 고른 필름이 아니라 그 자리에 들어갈 필름을 가리킨다.
// 4) 셋째 현장 '장절에 현장 기록 끼우기' (고침 41): 8~10세는 출 32:3 칸에 들어갈 '백성이 가져온 금고리' 사진 하나만 금빛, 11~13세는 표시 없음.
//    칸마다 옮겨 가는 금빛과 다 끼운 뒤의 '현장 수첩에 보관'은 calf-verse-young.js가 본다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/calf-film-young');
const GOLD = 'rgb(244, 203, 134)', PLAIN = 'rgb(38, 58, 54)', RING = 'rgb(255, 207, 92)', WHITE = 'rgb(255, 248, 230)';

async function play(browser, origin, plan) {
  const {name, tier} = plan;
  const young = tier === 0;
  // cue: 지금 할 일 표시가 켜져 있는가. 8~10세는 늘, 11세 이상은 어긋난 채 고정을 누른 뒤 (고침 85, 새로 고치면 꺼짐).
  let cue = young;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async (file, sel) => {
    if (!plan.shots) return;
    if (sel) await p.locator(sel).scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(out, (young ? '' : 't' + tier + '-') + file), quality:86});
  };
  const stop = () => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });
  const title = () => p.locator('.sf-scene-title strong').innerText();
  const strip = i => p.locator('.cf-strip').nth(i), sizes = new Map();
  // 지금 무엇이 금빛인가: 할 일 표시, 돋보기 원, 아래 단추('기록하고 휴 부르기'·'필름 고정하고 온우 부르기'), 관찰지 칸, 필름 칸.
  const look = () => p.evaluate(async () => {
    await document.fonts.ready;
    const game = document.querySelector('.cf-game');
    const shutter = Array.from(document.querySelectorAll('.cf-bar .sf-shutter')).find(b => !b.hidden) || null;
    const pin = document.querySelector('.cf-pin');
    const marks = sel => Array.from(document.querySelectorAll(sel), b => {
      const cs = getComputedStyle(b);
      return {todo:b.hasAttribute('data-todo'), border:cs.borderTopColor, glow:cs.boxShadow, pressed:b.getAttribute('aria-pressed') === 'true',
        outline:cs.outlineColor, guide:b.classList.contains('cf-guide')};
    });
    return {
      todo: game.dataset.todo || null,
      pin: pin && !pin.hidden ? getComputedStyle(pin).backgroundColor : null,
      shutter: shutter && {text:shutter.textContent, color:getComputedStyle(shutter).backgroundColor, disabled:shutter.disabled,
        size:['width', 'height'].map(k => Math.round(shutter.getBoundingClientRect()[k])),
        box:['borderTopWidth', 'borderLeftWidth', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(shutter)[k]).join(' ')},
      cells: marks('.cf-paper'),
      strips: marks('.cf-strip')
    };
  });
  // 금빛인 것이 want 하나뿐인지 본다. want: pin(돋보기 원), rub:i(관찰지 i번 칸), record·lock(아래 단추), film:i(필름 i번 칸).
  async function only(want, where) {
    const v = await look(), tag = name + ' ' + where + ': ';
    const [kind, at] = want.split(':'), k = at === undefined ? -1 : Number(at);
    assert.equal(v.todo, cue ? kind : null, tag + '할 일 표시 ' + v.todo);
    if (kind === 'pin') {
      assert.equal(v.pin, young ? GOLD : 'rgba(56, 34, 28, 0.145)', tag + '돋보기 원 색');
    } else {
      assert.equal(v.pin, null, tag + '돋보기 원은 숨김');
      assert.equal(v.shutter.color, cue && (kind === 'rub' || kind === 'film') ? PLAIN : GOLD, tag + v.shutter.text + ' 색');
      // 색만 바뀌고 단추 크기는 그대로다 (고침 29: 보통 단추 색에 테두리를 더하면 단추가 2px 넓어졌다).
      if (!sizes.has(v.shutter.text)) sizes.set(v.shutter.text, v.shutter.size);
      else assert.deepEqual(v.shutter.size, sizes.get(v.shutter.text), tag + v.shutter.text + ' 단추 크기 그대로');
      assert.equal(v.shutter.box, '0px 0px 14px 750', tag + v.shutter.text + ' 테·여백·굵기 그대로');
    }
    for (const [list, sort] of [[v.cells, 'rub'], [v.strips, 'film']]) {
      list.forEach((c, i) => {
        const gold = cue && kind === sort && i === k;
        assert.equal(c.todo, gold, tag + sort + ' ' + i + '번 칸 할 일 ' + c.todo);
        if (gold) {
          assert.equal(c.border, RING, tag + sort + ' ' + i + '번 칸 테');
          assert.ok(c.glow.includes(RING), tag + sort + ' ' + i + '번 칸 빛 ' + c.glow);
        } else if (sort === 'film') {
          assert.equal(c.glow, 'none', tag + 'film ' + i + '번 칸 빛 없음');
        }
      });
    }
    return v;
  }
  try {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#calf');
    await p.locator('.cf-game').waitFor();
    assert.equal(await title(), '백성이 가져온 금고리');

    // 1) 백성이 가져온 금고리
    await only('pin', '처음');
    await shot('1-처음-돋보기원.jpg', '.cf-board');
    await btn('금고리가 모인 자리 확대').tap();
    await only('rub:0', '관찰지를 연 뒤');
    assert.ok((await look()).shutter.disabled, name + ' 세 칸 전에는 기록 단추가 잠김');
    await shot('2-관찰지-첫칸.jpg', '.cf-rub');
    await btn('왼쪽 관찰창 문지르기').tap();
    await only('rub:1', '왼쪽을 문지른 뒤');
    await p.reload();await p.locator('.cf-game').waitFor();
    assert.equal((await stop()).rubMask, 1);
    await only('rub:1', '새로 고친 뒤');
    await btn('가운데 관찰창 문지르기').tap();
    await only('rub:2', '가운데를 문지른 뒤');
    await btn('오른쪽 관찰창 문지르기').tap();
    await only('record', '세 칸을 다 문지름');
    await btn('기록하고 휴 부르기').tap();
    await p.locator('.sf-scene-title strong', {hasText:'산 아래 깨진 두 돌판'}).waitFor();
    assert.equal((await stop()).phase, 1, name + ' 둘째 현장');

    // 2) 산 아래 깨진 두 돌판 · 끊어진 기록 필름 잇기 (처음 순서 [1,2,0])
    await only('film:0', '필름 처음');
    await shot('3-필름-첫칸.jpg', '.cf-bar .sf-shutter');
    await btn('필름 고정하고 온우 부르기').tap();
    assert.equal((await stop()).phase, 1, name + ' 어긋난 채 고정하면 그대로');
    cue = true; // 고침 85: 11세 이상도 이제 8~10세와 같은 표시
    await only('film:0', '어긋난 채 고정을 누른 뒤');
    if (!young) await shot('3b-헛고정뒤-필름첫칸.jpg', '.cf-bar .sf-shutter');
    await strip(0).tap();
    let v = await only('film:2', '첫 칸을 고른 뒤');
    assert.ok(v.strips[0].pressed, name + ' 고른 칸 표시');
    assert.equal(v.strips[0].outline, cue ? WHITE : 'rgb(255, 213, 114)', name + ' 고른 칸 테 색');
    await shot('4-필름-고른뒤-짝칸.jpg', '.cf-bar .sf-shutter');
    if (!young) {
      // 3단계 도움 원은 고른 칸이 아니라 그 자리에 들어갈 필름을 가리킨다 (모든 나이).
      for (let i = 0; i < 3; i++) await btn('동료에게 묻기').tap();
      v = await look();
      assert.deepEqual(v.strips.map(c => c.guide), [false, false, true], name + ' 3단계 도움 원 자리');
    }
    await p.reload();await p.locator('.cf-game').waitFor();
    assert.equal((await stop()).filmPick, 0);
    cue = young; // 헛누름은 저장하지 않는다: 11세 이상은 처음 모습 (고른 칸은 그대로)
    await only('film:2', '고르고 새로 고침');
    if (!young) {
      v = await look();
      assert.equal(v.strips[0].outline, 'rgb(255, 213, 114)', name + ' 새로 고친 뒤 고른 칸 테 색');
      // 고른 채로 다시 고정을 헛누르면 표시가 다시 켜진다 (고른 칸은 그대로, 그 자리에 들어갈 필름이 금빛).
      await btn('필름 고정하고 온우 부르기').tap();
      assert.equal((await stop()).filmPick, 0, name + ' 헛고정해도 고른 칸 그대로');
      cue = true;
      await only('film:2', '고른 채 다시 헛고정');
    }
    await strip(2).tap();
    assert.deepEqual((await stop()).filmOrder, [0, 2, 1]);
    await only('film:1', '한 번 바꾼 뒤');
    await strip(0).tap();
    await only('film:0', '맞는 칸을 고름');
    await strip(0).tap();
    await only('film:1', '맞는 칸을 내려놓음');
    await strip(1).tap();
    await only('film:2', '둘째 칸을 고른 뒤');
    await strip(2).tap();
    assert.deepEqual((await stop()).filmOrder, [0, 1, 2]);
    await only('lock', '필름이 이어짐');
    await shot('5-필름-맞춤-고정금빛.jpg', '.cf-bar .sf-shutter');
    await btn('필름 고정하고 온우 부르기').tap();
    await p.locator('.sf-scene-title strong', {hasText:'다시 나아가는 모세'}).waitFor();
    assert.equal((await stop()).phase, 2, name + ' 셋째 현장');
    const verse = await p.evaluate(() => ({todo:document.querySelector('.cf-game').dataset.todo || null,
      gold:Array.from(document.querySelectorAll('.cf-card[data-todo]'), b => b.textContent.trim())}));
    assert.deepEqual(verse, young ? {todo:'card', gold:['백성이 가져온 금고리']} : {todo:null, gold:[]},
      name + ' 장절에 끼우기: 8~10세는 첫 칸(출 32:3) 사진 하나만 금빛, 11~13세는 표시 없음 ' + JSON.stringify(verse));
    assert.deepEqual(errors, [], name + ' 오류');
    console.log(name, '돋보기 원 → 관찰지 세 칸 → 필름 두 번 바꾸기, 금빛 한 곳씩');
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
  console.log('금송아지 세 현장 8~10세 지금 누를 것 하나만 금빛, 11세 이상은 어긋난 채 고정을 누른 뒤 같은 표시 (고침 85) · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
