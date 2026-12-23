// 크리스마스 최종판 (12-17) · 성막의 마지막 장 '타임머신 … 준비' 뒤 '시간 나침반 조립': 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 36판에서 찾음: 조립 창에 금빛이 없어 부품함의 부품만 거듭 누르다 같은 화면 10번으로 멈췄다 (186.8초).
// 부품을 고르면 같은 모양의 홈에 금빛 그림자가 생기지만, 홈이 금빛 기계 몸통 위라 잘 보이지 않는다.
// 1) 8~10세 (탐험 입구의 #tabernacle): 고른 부품이 없으면 아직 끼우지 않은 첫 부품만 금빛 (톱니바퀴 → 나침반 바늘 → 등불 유리).
//    부품을 고르면 같은 모양의 홈만 금빛 (금빛이 아닌 부품을 골라도 그 부품의 홈). 고르기 전에 홈을 누르거나 다른 모양의 홈을
//    눌러도 그대로다. 하나를 끼우면 다음 부품, 새로 고쳐도 같다. 셋을 다 끼우면 '가져갈 사진 한 장'으로 넘어가고 조립 표시가 없다
//    (그 창에서는 셔터 단추만 금빛, 고침 37).
// 2) 8~10세 원정 (#road-tent): 같은 차례.
// 3) 11~13세 (입구와 원정): 금빛 표시 없음 (원래 색). 부품과 홈은 색만 바뀐다 (나이와 상관없이 같은 단추는 같은 크기·테·굵기).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/compass-young');
const GOLD = 'rgb(246, 189, 91)';
const PART = 'rgb(255, 250, 240)', PICKED = 'rgb(34, 83, 78)', FITTED_PART = 'rgb(233, 227, 209)';
const SOCKET = 'rgb(22, 60, 65)', FITTED_SOCKET = 'rgb(33, 87, 78)';
const PARTS = [['gear', '최온의 톱니바퀴', '톱니바퀴'], ['needle', '휴의 나침반 바늘', '나침반 바늘'], ['lens', '온우의 등불 유리', '등불 유리']];
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const sizes = new Map();

async function play(browser, origin, plan) {
  const {name, tier, tour} = plan;
  const young = tier === 0;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const dialog = p.locator('.rv-dialog');
  const shot = async file => { if (plan.shots) await dialog.screenshot({path:path.join(out, file), quality:86}); };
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
  // 두 표식을 찍고 타임머신 준비 단추로 조립 창을 연다.
  const pin = p.locator('.tent-pin');
  await pin.tap();
  await btn('떠난 때').tap();
  await pin.tap();
  await p.getByRole('button', {name:/^타임머신 .*준비$/}).tap();
  const heading = p.locator('#rv-title');
  await heading.filter({hasText:'시간 나침반 조립'}).waitFor();

  // 지금 무엇이 금빛인가: 부품 셋과 홈 셋 (색, 크기, 테), 금빛 단추, 할 일 표시.
  const look = () => p.evaluate(async GOLD => {
    await document.fonts.ready;
    const d = document.querySelector('.rv-dialog');
    const part = e => ({
      text: e.getAttribute('aria-label'), color: getComputedStyle(e).backgroundColor,
      // 다른 모양의 홈을 누르면 홈이 잠깐 흔들린다 (회전). 회전과 상관없는 배치 크기를 잰다.
      size: e.offsetWidth + 'x' + e.offsetHeight,
      box: ['borderTopWidth', 'borderTopStyle', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(e)[k]).join(' ')
    });
    return {
      title: d.querySelector('#rv-title').textContent,
      parts: Array.from(d.querySelectorAll('.rv-part'), part), sockets: Array.from(d.querySelectorAll('.rv-socket'), part),
      golds: Array.from(d.querySelectorAll('button')).filter(b => b.checkVisibility() && getComputedStyle(b).backgroundColor === GOLD)
        .map(b => b.getAttribute('aria-label') || b.textContent.trim()),
      marked: Array.from(d.querySelectorAll('[data-todo]'), e => e.getAttribute('aria-label') || e.textContent.trim()),
      feedback: d.querySelector('.rv-feedback').textContent
    };
  }, GOLD);
  // 원정에서는 부품에 원정 조각 띠가 붙어 키가 다르다. 같은 길끼리 나이를 견준다.
  const keep = (list, tag) => {
    for (const e of list) {
      const now = e.size + ' / ' + e.box, key = (tour ? '원정 ' : '') + e.text;
      if (!sizes.has(key)) sizes.set(key, now);
      else assert.equal(now, sizes.get(key), tag + e.text + ' 단추 크기·테·굵기 그대로');
    }
  };
  // want: ['pick', i] 아직 끼우지 않은 i번째 부품, ['fit', i] 고른 i번째 부품의 홈. fitted: 끼운 부품 번호, picked: 고른 부품 번호.
  async function check(want, where, fitted, picked = -1) {
    const v = await look(), tag = name + ' ' + where + ': ';
    assert.equal(v.title, '시간 나침반 조립', tag + '조립 창');
    const cue = young ? want : null;
    v.parts.forEach((b, i) => {
      const plain = fitted.includes(i) ? FITTED_PART : i === picked ? PICKED : PART;
      assert.equal(b.color, cue && cue[0] === 'pick' && cue[1] === i ? GOLD : plain, tag + b.text + ' 색');
    });
    v.sockets.forEach((b, i) => {
      const plain = fitted.includes(i) ? FITTED_SOCKET : SOCKET;
      assert.equal(b.color, cue && cue[0] === 'fit' && cue[1] === i ? GOLD : plain, tag + b.text + ' 색');
    });
    if (cue) {
      const label = cue[0] === 'pick' ? v.parts[cue[1]].text : v.sockets[cue[1]].text;
      assert.deepEqual(v.golds, [label], tag + '금빛은 하나 ' + JSON.stringify(v.golds));
      assert.deepEqual(v.marked, [label], tag + '금빛 표시');
    } else {
      assert.deepEqual(v.golds, [], tag + '금빛 없음 ' + JSON.stringify(v.golds));
      assert.deepEqual(v.marked, [], tag + '금빛 표시 없음');
    }
    keep([...v.parts, ...v.sockets], tag);
    return v;
  }
  const part = i => btn(PARTS[i][1]);
  const socket = i => btn(PARTS[i][2] + ' 홈');

  await check(['pick', 0], '처음', []);
  await shot('1-처음-톱니바퀴.jpg');
  // 고르기 전에 홈을 누르면 안내만 나오고 그대로.
  await socket(1).tap();
  assert.match((await look()).feedback, /먼저 하나를 골라/, name + ' 고르기 전 홈');
  await check(['pick', 0], '고르기 전에 홈을 누른 뒤', []);
  // 금빛이 아닌 부품을 골라도 그 부품의 홈이 금빛.
  await part(1).tap();
  await check(['fit', 1], '나침반 바늘을 고른 뒤', [], 1);
  // 다른 모양의 홈을 누르면 그대로.
  await socket(0).tap();
  assert.match((await look()).feedback, /모양을 맞춰/, name + ' 다른 모양의 홈');
  await check(['fit', 1], '다른 모양의 홈을 누른 뒤', [], 1);
  await part(0).tap();
  await check(['fit', 0], '톱니바퀴를 고른 뒤', [], 0);
  await shot('2-톱니바퀴-홈.jpg');
  await socket(0).tap();
  assert.equal(await btn('톱니바퀴 조립됨').isDisabled(), true, name + ' 톱니바퀴 끼움');
  await check(['pick', 1], '톱니바퀴를 끼운 뒤', [0]);
  // 새로 고쳐도 같다.
  await p.reload();
  await heading.filter({hasText:'시간 나침반 조립'}).waitFor();
  await check(['pick', 1], '새로 고친 뒤', [0]);
  await part(1).tap();
  await check(['fit', 1], '새로 고친 뒤 나침반 바늘을 고른 뒤', [0], 1);
  await shot('3-나침반-바늘-홈.jpg');
  await socket(1).tap();
  await check(['pick', 2], '나침반 바늘을 끼운 뒤', [0, 1]);
  await part(2).tap();
  await check(['fit', 2], '등불 유리를 고른 뒤', [0, 1], 2);
  await socket(2).tap();
  // 셋을 다 끼우면 다음 장면. 조립 창의 표시는 남지 않는다 (8~10세는 다음 장면의 셔터 단추만 금빛, 고침 37 · carry-photo-young.js).
  await heading.filter({hasText:'가져갈 사진 한 장'}).waitFor();
  const after = await look();
  assert.deepEqual([after.parts.length, after.sockets.length, after.marked], [0, 0, young ? ['사진 찍고 연구실로 돌아가기'] : []], name + ' 다 끼운 뒤 조립 표시 없음');
  const saved = await p.evaluate(() => JSON.parse(localStorage.bo_demo_v1));
  const trips = JSON.stringify(saved).match(/"fitted":\[[^\]]*\]/g) || [];
  assert(trips.some(t => ['gear', 'needle', 'lens'].every(id => t.includes(id))), name + ' 세 부품 저장 ' + trips.join(' '));
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await p.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세', tier:0, shots:true});
    await play(browser, origin, {name:'8~10세 원정', tier:0, tour:true});
    await play(browser, origin, {name:'11~13세', tier:1});
    await play(browser, origin, {name:'11~13세 원정', tier:1, tour:true});
    console.log('시간 나침반 조립 8~10세 지금 할 일 하나만 금빛 · 4건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
