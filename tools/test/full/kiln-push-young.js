// 크리스마스 최종판 (12-17) · 고센 수첩 모형(수레 퍼즐) 8~10세: 금빛 '수레 밀기'는 앞으로 나아가는 밀기일 때만 (고침 48).
// 아이 흉내 50판에서 찾음: 도움을 따라 한 번 민 뒤에도 '수레 밀기'가 늘 금빛이라 봇은 같은 쪽으로 거듭 밀어 수레를 판 끝까지 보냈다.
// 빛나는 되돌리기 → 도움 → 반대쪽 끝을 오가며 280초 동안 21번 맴돌았다. 고친 뒤 (색만 바꿈, 새 문구 없음):
//   1) 8~10세: 지금 미는 수가 가장 짧은 풀이 위에 있으면 '수레 밀기'가 예전처럼 금빛이다 (첫 밀기, 실은 뒤 첫 밀기, 고리 칸, 마지막 두 번).
//   2) 막힌 밀기·멀어지는 밀기·알림만 띄우는 '주변 살피기'이면 동작 단추가 보통 색이고 '도움'이 금빛이다. 두 단추 크기는 그대로다.
//   3) 도움 3단계로 설 자리 고리가 보이면 도움도 보통 색이다. 고리 칸에 서면 '수레 밀기'가 다시 금빛이다.
//   4) 못 푸는 자리 (수레를 판 끝까지 민 뒤)에서는 민트로 빛나는 되돌리기만 남고 도움은 금빛이 아니다.
//      되돌린 뒤 같은 밀기 (방금 되돌린 수)는 금빛이 아니다.
//   5) 보통 색이어도 누르면 예전처럼 민다 (동작·판정은 그대로). 금빛을 따라가면 말림터에 닿는다.
//   6) 11~13세·14~19세·나이를 고르지 않았을 때는 예전 그대로다 ('수레 밀기'·'주변 살피기' 늘 금빛, 도움은 민트 테).
//   7) (고침 49) 8~10세 도움 3단계로 고리가 떨어져 있으면 고리 쪽 방향 단추 하나만 금빛 (수레 칸은 피해서). 고리 칸에 서면 방향 금빛은 없다.
//      다른 때와 다른 나이는 방향 단추가 금빛이 아니다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/kiln-push-young');
const GOLD = 'rgb(236, 199, 131)', PLAIN = 'rgb(38, 54, 56)', HELP = 'rgb(23, 56, 60)';

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const young = tier === 0;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  const dialog = p.locator('#rd-dialog[open]');
  // 원정 저장은 첫 걸음 뒤에 쓴다. 그 전에는 null.
  const road = () => p.evaluate(() => (JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || 'null') || {}).s || null);
  // 동작 단추·도움 단추의 글, 색, 표시, 크기, 화면 안 여부
  const look = () => p.evaluate(() => {
    const one = (id) => {
      const b = document.getElementById(id), r = b.getBoundingClientRect(), cs = getComputedStyle(b);
      return {text:b.textContent.trim(), bg:cs.backgroundColor, plain:b.hasAttribute('data-plain'), todo:b.hasAttribute('data-todo'),
        w:Math.round(r.width), h:Math.round(r.height), inView:!b.hidden && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + .5};
    };
    const h = document.getElementById('rd-hint'), u = document.getElementById('rd-undo');
    const pads = [...document.querySelectorAll('[data-go]')].map(b => ({go:b.dataset.go, todo:b.hasAttribute('data-todo'), bg:getComputedStyle(b).backgroundColor}));
    return {act:one('rd-act'), help:one('rd-hint'), pads, hidden:h.hidden, level:+h.dataset.level || 0,
      view:h.dataset.view ? JSON.parse(h.dataset.view) : null, rewind:u.classList.contains('rd-hint-undo')};
  });
  const sizes = [];
  const seen = [];
  // ahead: 지금 밀기가 앞으로 나아가는 수인가 (8~10세에서 금빛이 '수레 밀기'에 남는가)
  async function expect(when, {label, ahead, helpGold = !ahead, stuck = false, go = null}) {
    const v = await look();
    seen.push({when, act:v.act.text, actGold:v.act.bg === GOLD, helpGold:v.help.bg === GOLD, level:v.level, rewind:v.rewind});
    sizes.push([when, v.act.w, v.act.h, v.help.w, v.help.h]);
    assert.equal(v.act.text, label, name + ' ' + when + ': 동작 단추 글 ' + JSON.stringify(v));
    assert.equal(v.hidden, false, name + ' ' + when + ': 도움 단추가 보인다');
    assert.equal(v.rewind, stuck, name + ' ' + when + ': 되돌리기 민트 빛 ' + JSON.stringify(v));
    if (young) {
      assert.equal(v.act.bg, ahead ? GOLD : PLAIN, name + ' ' + when + ': 동작 단추 색 ' + JSON.stringify(v));
      assert.equal(v.act.plain, !ahead, name + ' ' + when);
      assert.equal(v.help.bg, helpGold ? GOLD : HELP, name + ' ' + when + ': 도움 단추 색 ' + JSON.stringify(v));
      assert.equal(v.help.todo, helpGold, name + ' ' + when);
      if (helpGold) assert(v.help.inView, name + ' ' + when + ': 금빛 도움이 화면 안 ' + JSON.stringify(v));
    } else {
      assert.equal(v.act.bg, GOLD, name + ' ' + when + ': 예전처럼 동작 단추 금빛 ' + JSON.stringify(v));
      assert.equal(v.act.plain, false, name + ' ' + when);
      assert.equal(v.help.bg, HELP, name + ' ' + when + ': 예전처럼 도움은 민트 테 ' + JSON.stringify(v));
      assert.equal(v.help.todo, false, name + ' ' + when);
    }
    assert(v.act.inView, name + ' ' + when + ': 동작 단추가 화면 안 ' + JSON.stringify(v));
    // 고침 49: 걸어갈 쪽 방향 단추 (8~10세 도움 3단계에서 고리가 떨어져 있을 때만)
    const padGold = v.pads.filter(b => b.todo || b.bg === GOLD).map(b => b.go);
    assert.deepEqual(padGold, young && go ? [go] : [], name + ' ' + when + ': 방향 단추 금빛 ' + JSON.stringify(v.pads));
    if (young && go) assert.equal(v.pads.find(b => b.go === go).bg, GOLD, name + ' ' + when);
    return v;
  }
  async function step(key, check) {
    const before = JSON.stringify(await road());
    await p.keyboard.press(key);
    await p.waitForFunction((b) => JSON.stringify((JSON.parse(localStorage.getItem('onyou.exodus.road.v1') || 'null') || {}).s || null) !== b, before);
    await p.waitForTimeout(260);
    const s = await road();
    if (check) assert.deepEqual({x:s.x, y:s.y, cart:s.cart}, check, name + ' ' + key + ' 뒤 자리');
    return s;
  }
  async function help(level) {
    await p.locator('#rd-hint').click();
    await p.waitForFunction((n) => document.getElementById('rd-hint').dataset.level === String(n), level);
  }
  try {
    // 마을에서 모형을 편 기록 → 원정 지도가 2D 수레 지도부터 연다 (kiln-cart-load.js와 같은 준비)
    await p.goto(origin + '/expedition.html#seed');
    await p.evaluate((tier) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify(tier === null ? {v:1, sound:false, slots:{}} : {v:1, tier, sound:false, slots:{}}));
      localStorage.setItem('onyou.goshen-village.v1', JSON.stringify({v:1, step:'puzzle', pos:{x:-7, z:-.2}, seen:['yard'], at:1}));
    }, tier);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road-goshen'; })]);
    await p.locator('#road').waitFor();
    await p.waitForFunction(() => document.getElementById('rd-world').dataset.cart);
    assert(await p.locator('#village-shell').isHidden(), name + ': 모형을 편 기록은 수레 지도부터');
    // 1) 첫 밀기는 작업대로 가는 수라 금빛 그대로 (출발: 사람 2,4 · 빈 수레 3,4)
    assert.equal(await road(), null, name + ': 첫 걸음 전에는 저장 없음');
    await expect('처음', {label:'수레 밀기', ahead:true});
    await step('ArrowRight', {x:3, y:4, cart:{x:4, y:4}});
    await expect('작업대에 닿음', {label:'흙 다지기', ahead:true});
    // 흙 다지기: '손으로 고르게 누르기' → 세 겹
    await p.locator('#rd-act').click();
    await dialog.getByRole('heading', {name:'틀에서 놓을 순간'}).waitFor();
    await dialog.getByRole('button', {name:'손으로 고르게 누르기', exact:true}).click();
    for (let j = 0; j < 3; j++) await dialog.getByRole('button', {name:'흙을 한 겹 누르기', exact:true}).click();
    await p.waitForFunction(() => JSON.parse(document.getElementById('rd-world').dataset.cart || 'null')?.loaded === true);
    await p.waitForFunction(() => !document.querySelector('#rd-dialog[open]'));
    await p.waitForTimeout(300);
    // 실은 뒤 첫 밀기 (오른쪽으로 한 칸)도 가장 짧은 풀이 위라 금빛
    await expect('실은 뒤', {label:'수레 밀기', ahead:true});
    await step('ArrowRight', {x:4, y:4, cart:{x:5, y:4}});
    // 2) 수레 앞이 담이라 막힌 밀기 → 동작 단추 보통 색, 도움 금빛
    await expect('막힌 밀기', {label:'수레 밀기', ahead:false});
    if (plan.shot) await p.screenshot({path:path.join(out, plan.shot), quality:86});
    // 보통 색이어도 누르면 예전처럼 막힘 안내 (동작은 그대로)
    await p.locator('#rd-act').click();
    await p.waitForTimeout(250);
    assert.deepEqual(await road().then(s => s.cart), {x:5, y:4}, name + ': 막힌 밀기는 수레가 그대로');
    // 3) 도움 1·2단계는 도움이 금빛, 3단계 고리가 보이면 도움도 보통 색
    await help(1);
    await expect('도움 1단계', {label:'수레 밀기', ahead:false});
    await help(2);
    await expect('도움 2단계', {label:'수레 밀기', ahead:false});
    await help(3);
    const v3 = await expect('도움 3단계', {label:'수레 밀기', ahead:false, helpGold:false, go:'s'});
    assert.deepEqual({x:v3.view.stand.x, y:v3.view.stand.y, dx:v3.view.stand.dx, dy:v3.view.stand.dy}, {x:5, y:5, dx:0, dy:-1}, name + ': 고리 칸은 수레 아래');
    if (plan.shot3) await p.screenshot({path:path.join(out, plan.shot3), quality:86});
    await step('ArrowDown', {x:4, y:5, cart:{x:5, y:4}});
    await expect('고리 쪽으로 걷는 중', {label:'주변 살피기', ahead:false, helpGold:false, go:'e'});
    await step('ArrowRight', {x:5, y:5, cart:{x:5, y:4}});
    await expect('고리 칸', {label:'수레 밀기', ahead:true});
    await step('ArrowUp', {x:5, y:4, cart:{x:5, y:3}});
    // 수레가 말림터 줄에 닿음. 같은 쪽으로 더 밀면 멀어진다 → 보통 색, 도움 금빛 (도움은 1단계부터 다시)
    await expect('말림터 줄', {label:'수레 밀기', ahead:false});
    // 4) 일부러 더 밀어 판 끝까지: 멀어지는 밀기도 보통 색, 끝에 닿으면 되돌리기만 민트로
    await step('ArrowUp', {x:5, y:3, cart:{x:5, y:2}});
    await expect('한 칸 더 밂', {label:'수레 밀기', ahead:false});
    await step('ArrowUp', {x:5, y:2, cart:{x:5, y:1}});
    await expect('두 칸 더 밂', {label:'수레 밀기', ahead:false});
    await step('ArrowUp', {x:5, y:1, cart:{x:5, y:0}});
    await expect('판 끝', {label:'수레 밀기', ahead:false, helpGold:false, stuck:true});
    await p.locator('#rd-undo').click();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s.cart.y === 1);
    await p.waitForTimeout(260);
    // 방금 되돌린 밀기는 금빛이 아니다
    await expect('되돌린 뒤', {label:'수레 밀기', ahead:false});
    await p.locator('#rd-undo').click();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s.cart.y === 2);
    await p.locator('#rd-undo').click();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s.cart.y === 3);
    await p.waitForTimeout(260);
    assert.deepEqual(await road().then(s => ({x:s.x, y:s.y, cart:s.cart})), {x:5, y:4, cart:{x:5, y:3}}, name + ': 세 번 되돌림');
    // 5) 걸어서 수레 왼쪽으로: 곁이 아니면 '주변 살피기' 보통 색·도움 금빛, 왼쪽 칸에 서면 '수레 밀기' 금빛 → 두 번 밀어 도착
    await step('ArrowLeft', {x:4, y:4, cart:{x:5, y:3}});
    await expect('수레 곁이 아님', {label:'주변 살피기', ahead:false});
    await step('ArrowUp', {x:4, y:3, cart:{x:5, y:3}});
    await expect('말림터 쪽으로 밀 자리', {label:'수레 밀기', ahead:true});
    await step('ArrowRight', {x:5, y:3, cart:{x:6, y:3}});
    await expect('마지막 한 번', {label:'수레 밀기', ahead:true});
    await step('ArrowRight', {x:6, y:3, cart:{x:7, y:3}});
    const done = await road();
    assert.equal(done.delivered, true, name + ': 말림터에 도착');
    const last = await p.evaluate(() => { const b = document.getElementById('rd-act'); return {text:b.textContent.trim(), bg:getComputedStyle(b).backgroundColor, plain:b.hasAttribute('data-plain'), helpHidden:document.getElementById('rd-hint').hidden}; });
    assert.equal(last.text, '마을로 돌아가기', name + ': 도착 뒤 동작 단추');
    assert.equal(last.bg, GOLD, name + ': 도착 뒤 금빛 ' + JSON.stringify(last));
    assert.equal(last.plain, false, name);
    assert.equal(last.helpHidden, true, name + ': 도착 뒤 도움 숨김');
    // 색만 바뀌고 두 단추의 크기는 그대로
    for (const k of [1, 2, 3, 4]) assert.equal(new Set(sizes.map(r => r[k])).size, 1, name + ': 단추 크기가 그대로 ' + JSON.stringify(sizes));
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    return {name, tier, size:size.width + '×' + size.height, seen};
  } finally { await p.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세 390', tier:0, size:{width:390, height:844}, shot:'young-blocked-push.jpg', shot3:'young-help-ring.jpg'},
      {name:'8~10세 320', tier:0, size:{width:320, height:568}},
      {name:'11~13세 390', tier:1, size:{width:390, height:844}},
      {name:'14~19세 390', tier:2, size:{width:390, height:844}},
      {name:'나이 고르지 않음 390', tier:null, size:{width:390, height:844}}
    ];
    const results = [];
    for (const plan of plans) {
      const r = await play(browser, origin, plan);
      results.push(r);
      console.log('PASS', r.name, r.seen.filter(s => !s.actGold || s.helpGold).length + '/' + r.seen.length + '곳에서 금빛이 동작 단추가 아님', '→ 말림터 도착');
    }
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('kiln-push-young: ' + results.length + '/5 no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
