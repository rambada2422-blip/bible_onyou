// 크리스마스 최종판 (12-18) · 고침 88: '시간 나침반 조립' 11세 이상 — 홈을 짚지 않고 부품만 세 번 이어 누르면 8~10세와 같은 할 일 표시. 새 문구 없음.
// 아이 흉내 101판 (11~13세, 고침 87 판)에서 찾음: 성막 마지막 장을 34.5초 만에 지나 '타임머신 귀환 준비'를 누른 뒤,
// 조립 창에서 큰 부품 단추만 거듭 누르고 (나침반 바늘 네 번, 톱니바퀴·등불 유리와 번갈아) 기계 위 작은 홈은 한 번도 누르지 않아
// 같은 화면 10번으로 멈췄다 (200.8초). 8~10세는 고침 36부터 지금 할 일 하나만 금빛이고 (compass-young.js), 11세 이상은 금빛이 없다.
// 1) 11~13세 원정 (360×740): 처음과 두 번 누른 뒤에는 원래 색. 같은 부품을 세 번째 누르면 그 부품의 홈만 금빛 (할 일 표시)이고
//    화면 안에 보이며 다른 것에 가리지 않는다. 안내 글은 전과 같다. 홈에 끼우면 아직 끼우지 않은 첫 부품만 금빛, 그 부품을 고르면 그 홈만 금빛
//    (8~10세와 같은 차례). 셋을 다 끼우면 '가져갈 사진 한 장'이고 11세 이상은 그 창에 할 일 표시가 없다 (전과 같음).
// 2) 14~19세 입구 (#tabernacle, 390×844): 서로 다른 부품을 차례로 세 번 눌러도 켜진다 (셋째로 고른 부품의 홈). 새로 고치면 처음 모습 (저장하지 않음).
// 3) 11~13세 (360×740): 부품과 홈을 번갈아 누르면 (다른 모양의 홈, 고르기 전의 홈) 원래 색 그대로 — 홈을 짚으면 세기를 처음부터 한다.
// 4) 14~19세 원정 가로 (844×390): 세 번째 누름에서 켜진 금빛 홈이 화면 안에 보이고 가리지 않는다.
// 5) 11~13세 원정 (390×844): 부품을 끌어 홈 밖에 놓는 것도 부품 누름으로 센다 (세 번째에 금빛 홈). 금빛 홈으로 끌어 놓으면 끼워진다.
// 6) 8~10세 원정 가로 (844×390): 부품함과 기계가 한 화면에 들어오지 않는다. 부품을 고른 그때 금빛 홈이, 끼운 그때 다음 금빛 부품이
//    화면 안에 보인다 (고침 36의 금빛 홈이 가로 화면에서는 화면 위로 밀려 보이지 않았다). 끝까지 끼우면 '가져갈 사진 한 장'의 금빛 단추 (고침 37).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/compass-older-cue');
const GOLD = 'rgb(246, 189, 91)';
const PART = 'rgb(255, 250, 240)', PICKED = 'rgb(34, 83, 78)', FITTED_PART = 'rgb(233, 227, 209)';
const SOCKET = 'rgb(22, 60, 65)', FITTED_SOCKET = 'rgb(33, 87, 78)';
const PARTS = [['gear', '최온의 톱니바퀴', '톱니바퀴'], ['needle', '휴의 나침반 바늘', '나침반 바늘'], ['lens', '온우의 등불 유리', '등불 유리']];
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function open(browser, origin, plan) {
  const {tier, tour, view} = plan;
  const p = await browser.newPage({viewport:view, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  if (tour) {
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age:tier});
    await p.goto(origin + '/index.html#road-tent');
  } else {
    await p.goto(origin + '/index.html');
    await btn('소리 끄기').tap().catch(() => {});
    await btn('탐험 시작').tap();
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(origin + '/index.html#tabernacle');
  }
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  const pin = p.locator('.tent-pin');
  await pin.tap();
  await btn('떠난 때').tap();
  await pin.tap();
  await p.getByRole('button', {name:/^타임머신 .*준비$/}).tap();
  await p.locator('#rv-title').filter({hasText:'시간 나침반 조립'}).waitFor();
  return {p, errors, btn};
}

// 지금 무엇이 금빛인가 (색·할 일 표시), 금빛 단추가 화면 안에 보이고 가리지 않는가, 안내 글.
function looker(p) {
  return () => p.evaluate(async GOLD => {
    await document.fonts.ready;
    const d = document.querySelector('.rv-dialog');
    const seen = b => {
      const r = b.getBoundingClientRect();
      if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return false;
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!e && (e === b || b.contains(e));
    };
    const part = e => ({text:e.getAttribute('aria-label'), color:getComputedStyle(e).backgroundColor});
    return {
      title: d.querySelector('#rv-title').textContent,
      parts: Array.from(d.querySelectorAll('.rv-part'), part), sockets: Array.from(d.querySelectorAll('.rv-socket'), part),
      golds: Array.from(d.querySelectorAll('button')).filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === GOLD)
        .map(b => ({label:b.getAttribute('aria-label') || b.textContent.trim(), seen:seen(b)})),
      marked: Array.from(d.querySelectorAll('[data-todo]'), e => e.getAttribute('aria-label') || e.textContent.trim()),
      feedback: d.querySelector('.rv-feedback').textContent
    };
  }, GOLD);
}

// want: null (원래 색), ['pick', i] 아직 끼우지 않은 i번째 부품, ['fit', i] 고른 i번째 부품의 홈.
async function check(look, tag, want, fitted, picked = -1) {
  const v = await look();
  assert.equal(v.title, '시간 나침반 조립', tag + ': 조립 창');
  v.parts.forEach((b, i) => {
    const plain = fitted.includes(i) ? FITTED_PART : i === picked ? PICKED : PART;
    assert.equal(b.color, want && want[0] === 'pick' && want[1] === i ? GOLD : plain, tag + ': ' + b.text + ' 색');
  });
  v.sockets.forEach((b, i) => {
    const plain = fitted.includes(i) ? FITTED_SOCKET : SOCKET;
    assert.equal(b.color, want && want[0] === 'fit' && want[1] === i ? GOLD : plain, tag + ': ' + b.text + ' 색');
  });
  if (want) {
    const label = want[0] === 'pick' ? v.parts[want[1]].text : v.sockets[want[1]].text;
    assert.deepEqual(v.golds.map(g => g.label), [label], tag + ': 금빛은 하나 ' + JSON.stringify(v.golds));
    assert.equal(v.golds[0].seen, true, tag + ': 금빛 ' + label + '이 화면 안에 보이고 가리지 않음');
    assert.deepEqual(v.marked, [label], tag + ': 할 일 표시');
  } else {
    assert.deepEqual(v.golds, [], tag + ': 금빛 없음 ' + JSON.stringify(v.golds));
    assert.deepEqual(v.marked, [], tag + ': 할 일 표시 없음');
  }
  return v;
}

async function finish(s, name, look, from, young = false) {
  // from: 이미 끼운 부품 번호. 남은 부품을 할 일 표시대로 끼운다 (금빛 부품 → 금빛 홈).
  const {p, btn} = s;
  const fitted = [...from];
  for (let i = 0; i < 3; i++) {
    if (fitted.includes(i)) continue;
    await check(look, name + ' ' + PARTS[i][2] + ' 차례', ['pick', i], fitted);
    await btn(PARTS[i][1]).tap();
    await check(look, name + ' ' + PARTS[i][2] + '를 고른 뒤', ['fit', i], fitted, i);
    await btn(PARTS[i][2] + ' 홈').tap();
    fitted.push(i);
    if (fitted.length === 3) break;
  }
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  const after = await look();
  assert.deepEqual([after.parts.length, after.sockets.length, after.marked], [0, 0, young ? ['사진 찍고 연구실로 돌아가기'] : []],
    name + ' 다 끼운 뒤 조립 표시 없음 (다음 창은 전과 같음: 8~10세만 금빛 단추)');
}

async function shot(p, file) {
  await p.locator('.rv-dialog').screenshot({path:path.join(out, file), quality:86});
}

const cases = {
  async '11~13세 원정 같은 부품 세 번'(browser, origin) {
    const name = '11~13세 원정 같은 부품 세 번';
    const s = await open(browser, origin, {tier:1, tour:true, view:{width:360, height:740}});
    const {p, btn} = s, look = looker(p);
    await check(look, name + ' 처음', null, []);
    const first = (await look()).feedback;
    await btn(PARTS[1][1]).tap();
    await check(look, name + ' 한 번', null, [], 1);
    const told = (await look()).feedback;
    await btn(PARTS[1][1]).tap();
    await check(look, name + ' 두 번', null, [], 1);
    await shot(p, '1-두번-원래색.jpg');
    await btn(PARTS[1][1]).tap();
    const v = await check(look, name + ' 세 번', ['fit', 1], [], 1);
    assert.equal(v.feedback, told, name + ' 안내 글은 전과 같음 (새 문구 없음)');
    assert.match(told, /나침반 바늘 선택/, name + ' 고른 부품 안내');
    assert.notEqual(first, told);
    await shot(p, '2-세번-홈금빛.jpg');
    await btn(PARTS[1][2] + ' 홈').tap();
    await finish(s, name, look, [1]);
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  },
  async '14~19세 입구 서로 다른 부품 세 번'(browser, origin) {
    const name = '14~19세 입구 서로 다른 부품 세 번';
    const s = await open(browser, origin, {tier:2, view:{width:390, height:844}});
    const {p, btn} = s, look = looker(p);
    await btn(PARTS[0][1]).tap();
    await btn(PARTS[1][1]).tap();
    await check(look, name + ' 두 번', null, [], 1);
    await btn(PARTS[2][1]).tap();
    await check(look, name + ' 세 번', ['fit', 2], [], 2);
    await btn(PARTS[2][2] + ' 홈').tap();
    await check(look, name + ' 등불 유리를 끼운 뒤', ['pick', 0], [2]);
    // 새로 고치면 처음 모습 (헛누름은 저장하지 않는다). 끼운 부품은 그대로.
    await p.reload();
    await p.locator('#rv-title').filter({hasText:'시간 나침반 조립'}).waitFor();
    await check(look, name + ' 새로 고친 뒤', null, [2]);
    await btn(PARTS[0][1]).tap();
    await btn(PARTS[0][1]).tap();
    await check(look, name + ' 새로 고친 뒤 두 번', null, [2], 0);
    await btn(PARTS[0][1]).tap();
    await check(look, name + ' 새로 고친 뒤 세 번', ['fit', 0], [2], 0);
    await btn(PARTS[0][2] + ' 홈').tap();
    await finish(s, name, look, [0, 2]);
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  },
  async '11~13세 부품과 홈 번갈아'(browser, origin) {
    const name = '11~13세 부품과 홈 번갈아';
    const s = await open(browser, origin, {tier:1, view:{width:360, height:740}});
    const {p, btn} = s, look = looker(p);
    await btn(PARTS[1][2] + ' 홈').tap();
    assert.match((await look()).feedback, /먼저 하나를 골라/, name + ' 고르기 전 홈');
    for (let k = 0; k < 3; k++) {
      await btn(PARTS[1][1]).tap();
      await btn(PARTS[0][1]).tap();
      await check(look, name + ' 부품 두 번 (' + (k + 1) + ')', null, [], 0);
      await btn(PARTS[1][2] + ' 홈').tap();
      assert.match((await look()).feedback, /모양을 맞춰/, name + ' 다른 모양의 홈');
      await check(look, name + ' 다른 모양의 홈 뒤 (' + (k + 1) + ')', null, [], 0);
    }
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  },
  async '14~19세 원정 가로'(browser, origin) {
    const name = '14~19세 원정 가로';
    const s = await open(browser, origin, {tier:2, tour:true, view:{width:844, height:390}});
    const {p, btn} = s, look = looker(p);
    for (let k = 0; k < 2; k++) await btn(PARTS[1][1]).tap();
    await check(look, name + ' 두 번', null, [], 1);
    await btn(PARTS[1][1]).tap();
    await check(look, name + ' 세 번', ['fit', 1], [], 1);
    await shot(p, '3-가로-세번-홈금빛.jpg');
    await btn(PARTS[1][2] + ' 홈').tap();
    await check(look, name + ' 끼운 뒤', ['pick', 0], [1]);
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  },
  async '11~13세 원정 끌어 놓기'(browser, origin) {
    const name = '11~13세 원정 끌어 놓기';
    const s = await open(browser, origin, {tier:1, tour:true, view:{width:390, height:844}});
    const {p} = s, look = looker(p);
    const item = p.locator('.rv-part').nth(1);
    const drag = async (to) => {
      const a = await item.boundingBox();
      await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await p.mouse.down();
      for (let k = 1; k <= 8; k++) await p.mouse.move(a.x + a.width / 2 + (to.x - a.x - a.width / 2) * k / 8, a.y + a.height / 2 + (to.y - a.y - a.height / 2) * k / 8);
      await p.mouse.up();
      await p.waitForTimeout(150);
    };
    // 홈 밖 (안내 글 자리)에 두 번 놓는다.
    const away = await p.locator('#rv-title').boundingBox();
    for (let k = 0; k < 2; k++) {
      await drag({x:away.x + 20, y:away.y + away.height / 2});
      assert.match((await look()).feedback, /부품함에 두었어요/, name + ' 홈 밖에 놓음 (' + (k + 1) + ')');
    }
    await check(look, name + ' 두 번', null, [], 1);
    await drag({x:away.x + 20, y:away.y + away.height / 2});
    await check(look, name + ' 세 번', ['fit', 1], [], 1);
    // 금빛 홈으로 끌어 놓으면 끼워진다.
    const hole = await p.locator('.rv-socket').nth(1).boundingBox();
    await drag({x:hole.x + hole.width / 2, y:hole.y + hole.height / 2});
    await p.getByRole('button', {name:'나침반 바늘 조립됨', exact:true}).waitFor();
    await check(look, name + ' 끌어 끼운 뒤', ['pick', 0], [1]);
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  },
  async '8~10세 원정 가로'(browser, origin) {
    const name = '8~10세 원정 가로';
    const s = await open(browser, origin, {tier:0, tour:true, view:{width:844, height:390}});
    const {p, btn} = s, look = looker(p);
    // 처음 금빛 부품 (톱니바퀴)은 창 아래쪽에 있다 (창을 연 그때는 제목과 안내를 먼저 보인다). 아이처럼 내려서 누른다.
    await btn(PARTS[0][1]).tap();
    await check(look, name + ' 톱니바퀴를 고른 뒤', ['fit', 0], [], 0);
    await shot(p, '4-8~10세-가로-홈금빛.jpg');
    await btn(PARTS[0][2] + ' 홈').tap();
    await finish(s, name, look, [0], true);
    assert.deepEqual(s.errors, [], name + ' 페이지 오류');
    await p.close();
  }
};

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const only = process.env.CASE ? new RegExp(process.env.CASE) : null;
  try {
    const origin = await gameOrigin(browser);
    let n = 0;
    for (const [name, run] of Object.entries(cases)) {
      if (only && !only.test(name)) continue;
      await run(browser, origin);
      console.log(name + ' 통과');
      n++;
    }
    console.log('시간 나침반 조립 11세 이상 부품만 세 번 누르면 할 일 표시 (고침 88) · ' + n + '건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
