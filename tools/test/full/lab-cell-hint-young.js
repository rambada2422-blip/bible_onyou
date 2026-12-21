// 크리스마스 최종판 고침 121 (12-20) · 연구실 '촬영 위치 짚기' 아홉 칸 (8~10세): 두 번 빗나가면 사진을 찍은 칸 하나를 금빛 테로 보인다.
// 가로 봇 211판 (8~10세 844×340, 원정 광야부터)에서 찾음: 아홉 칸에는 맞는 칸을 알려 주는 금빛이 없어, 봇은 글로 된 방향 도움
// ('아래쪽 풍경은 어떨까?')을 읽지 못하고 보이는 '가운데 왼쪽'(13번)·'한가운데'·'위 왼쪽'·'가운데 오른쪽'(3번씩)만 22번 짚다 '같은 화면 10번'으로 멈췄다.
// 1) 8~10세 844×340 가로 (211판): 처음과 한 번 빗나간 뒤에는 금빛 칸이 없다. 같은 칸을 한 번 더 짚으면(봇처럼) 사진을 찍은 칸 하나만
//    금빛 테 (#f6bd5b). 빗나가도 아홉 칸의 자리와 크기는 그대로 (3차 return-photo '첫 오답 전후 위치'). 금빛 칸을 손가락으로 짚으면
//    금빛 '최현 박사에게 사진 건네기'로 넘어가고, 다시 그린 칸에는 금빛이 남지 않는다.
// 2) 8~10세 375×667 세로: 서로 다른 두 칸으로 빗나가도 같다.
// 3) 11~13세 844×340: 세 번 빗나가도 금빛 칸 없음 (글로 된 방향 도움 그대로), 맞는 칸을 짚으면 넘어간다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-cell-hint-young');
const GOLD = 'rgb(246, 189, 91)';
const GIVE = '최현 박사에게 사진 건네기';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const ROWS = ['위', '가운데', '아래'], COLUMNS = ['왼쪽', '가운데', '오른쪽'];
const cellName = i => (i === 4 ? '한가운데' : ROWS[Math.floor(i / 3)] + ' ' + COLUMNS[i % 3]) + ' · 촬영 위치 짚기';

async function toLab(browser, origin, {age, size}) {
  const words = R.words(age);
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  // 광야까지 마친 원정 저장을 심고 (4-44·4-91과 같다), 시내산부터 손가락으로 지나 연구실까지 간다.
  await p.goto(origin + '/index.html');
  await p.evaluate(({ids, age}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {ids:TEN, age});
  await p.goto(origin + '/index.html');
  await p.locator('#title-more').waitFor({state:'attached'});
  if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
  await p.locator('#campaign-open').tap();
  await p.locator('#road-continue').tap();
  await p.getByRole('heading', {name:'시내산 앞의 진영', level:1}).waitFor();
  await R.sinai(p, {});
  await R.button(p, '금송아지 사건으로').tap();
  await p.getByRole('heading', {name:'금송아지 사건의 진영', level:1}).waitFor();
  await R.calf(p, {});
  await R.button(p, '성막으로 떠나기').tap();
  await p.locator('#road-next').tap();
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, words.ready).tap();
  await R.assemble(p);
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  await R.button(p, words.carry).tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();
  const xy = await p.evaluate(() => BO.app2d.state.exodusTrail.tentRecord.trip.photo.xy);
  const answer = Math.min(2, Math.floor(xy[1] * 3 / 100)) * 3 + Math.min(2, Math.floor(xy[0] * 3 / 100));
  return {context, p, errors, answer};
}

// 아홉 칸: 창 속 자리(창을 내린 만큼을 더한 자리)와 크기, 금빛 테, 할 일 표시, 빗나간 칸 표시. 도움 글.
const board = p => p.evaluate(() => {
  const d = document.querySelector('.rv-dialog'), q = d.getBoundingClientRect();
  const cells = [...d.querySelectorAll('.rv-lab .rv-cell')].map((b, i) => {
    const r = b.getBoundingClientRect(), s = getComputedStyle(b);
    const ring = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 ? s.outlineColor : '';
    return {i, at:[Math.round(r.left - q.left), Math.round(r.top - q.top + d.scrollTop), Math.round(r.width), Math.round(r.height)],
      todo:b.hasAttribute('data-todo'), ring, probe:b.classList.contains('rv-probe'), disabled:b.disabled,
      seen:r.bottom > Math.max(0, q.top) && r.top < Math.min(innerHeight, q.bottom)};
  });
  const feedback = [...d.querySelectorAll('p')].map(x => x.textContent.trim()).find(t => /풍경은 어떨까/.test(t)) || '';
  return {cells, feedback};
});
const golds = b => b.cells.filter(c => c.todo || c.ring === 'rgb(246, 189, 91)').map(c => c.i);

async function young(browser, origin, plan, lines) {
  const {name, key} = plan;
  const {context, p, errors, answer} = await toLab(browser, origin, {age:0, size:plan.size});
  const shot = file => p.screenshot({path:path.join(out, key + '-' + file), quality:86});
  let b = await board(p);
  assert.equal(b.cells.length, 9, name + ': 아홉 칸');
  assert.deepEqual(golds(b), [], name + ': 처음에는 금빛 칸 없음');
  const layout = b.cells.map(c => c.at);
  const wrong = plan.misses.map(k => (answer + k) % 9);
  await R.button(p, cellName(wrong[0])).tap();
  b = await board(p);
  assert.deepEqual(golds(b), [], name + ': 한 번 빗나간 뒤에는 금빛 칸 없음');
  assert.equal(b.cells[wrong[0]].probe, true, name + ': 빗나간 칸 표시');
  assert.match(b.feedback, /풍경은 어떨까/, name + ': 방향 도움 글');
  assert.deepEqual(b.cells.map(c => c.at), layout, name + ': 빗나가도 칸의 자리와 크기는 그대로 (1)');
  await R.button(p, cellName(wrong[1])).tap();
  b = await board(p);
  assert.deepEqual(golds(b), [answer], name + ': 두 번 빗나가면 사진을 찍은 칸 하나만 금빛 ' + JSON.stringify(b.cells.filter(c => c.todo || c.ring)));
  assert.equal(b.cells[answer].ring, GOLD, name + ': 금빛 테 색');
  assert.equal(b.cells[answer].probe, false, name + ': 금빛 칸은 빗나간 칸 표시가 아니다');
  assert.equal(b.cells[wrong[1]].probe, true, name + ': 마지막으로 빗나간 칸 표시는 그대로');
  assert.deepEqual(b.cells.map(c => c.at), layout, name + ': 빗나가도 칸의 자리와 크기는 그대로 (2)');
  await R.button(p, cellName(answer)).scrollIntoViewIfNeeded();
  await shot('1-금빛칸.jpg');
  // 금빛 칸을 손가락으로 짚는다.
  const box = await R.button(p, cellName(answer)).boundingBox();
  await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await R.button(p, GIVE).waitFor();
  assert.equal(await R.button(p, GIVE).getAttribute('data-todo'), '', name + ': 금빛 건네기 단추로 넘어감');
  b = await board(p);
  assert.deepEqual(golds(b), [], name + ': 다시 그린 칸에는 금빛이 남지 않는다');
  assert(b.cells.every(c => c.disabled), name + ': 찾은 뒤 칸은 잠김');
  await shot('2-찾음.jpg');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 빗나감 ' + wrong.map(cellName).map(s => s.split(' · ')[0]).join('·') + ' → 사진을 찍은 칸 ' + cellName(answer).split(' · ')[0] + ' 하나만 금빛 테 → 짚어 건네기로');
}

async function older(browser, origin, plan, lines) {
  const {name} = plan;
  const {context, p, errors, answer} = await toLab(browser, origin, {age:1, size:plan.size});
  let b = await board(p);
  const layout = b.cells.map(c => c.at);
  for (const k of [3, 3, 6]) {
    await R.button(p, cellName((answer + k) % 9)).tap();
    b = await board(p);
    assert.deepEqual(golds(b), [], name + ': 빗나가도 금빛 칸 없음');
    assert.match(b.feedback, /풍경은 어떨까/, name + ': 글로 된 방향 도움 그대로');
  }
  assert.deepEqual(b.cells.map(c => c.at), layout, name + ': 칸의 자리와 크기는 그대로');
  await R.button(p, cellName(answer)).tap();
  await R.button(p, GIVE).waitFor();
  assert.equal(await R.button(p, GIVE).getAttribute('data-todo'), null, name + ': 건네기 단추는 원래 색');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 세 번 빗나가도 금빛 칸 없음 (방향 도움 글), 맞는 칸을 짚으면 넘어감');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    await young(browser, origin, {name:'8~10세 844×340 가로 (211판)', key:'t0-844x340', size:{width:844, height:340}, misses:[3, 3]}, lines);
    await young(browser, origin, {name:'8~10세 375×667 세로', key:'t0-375x667', size:{width:375, height:667}, misses:[1, 7]}, lines);
    await older(browser, origin, {name:'11~13세 844×340 가로', size:{width:844, height:340}}, lines);
  } finally { await browser.close(); }
  for (const line of lines) console.log(line);
  console.log("연구실 '촬영 위치 짚기' 8~10세 두 번 빗나가면 사진을 찍은 칸 금빛 (고침 121) · " + lines.length + '경우 · no errors');
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
