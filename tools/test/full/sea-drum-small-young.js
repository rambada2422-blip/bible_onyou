// 크리스마스 최종판 고침 120 (12-20) · 출 15 홍해 본편 '미리암의 소고', 좁은 세로 화면의 8~10세.
// 좁은 화면 봇 216판(8~10세 280×520, 첫 화면부터)에서 찾음: 세로 320×568 이하에서는 소고를 연 그때 아래쪽이 화면 밖이라,
// 첫 박 '가운데'를 친 뒤 금빛이 옮겨 간 '가장자리'가 보이지 않았다. 봇은 반쯤 보이는 '가운데'만 11번 치다 멈췄다.
// 고친 뒤 8~10세는 장단이 남은 동안 손을 멈추면(1.3초) 두 칠 곳 가운데 화면 밖이 있을 때 소고를 화면 안으로 올린다.
// 1. 280×520 본편: 연 그때 '가장자리'는 화면 밖. 보이는 곳을 손가락으로 쳐 '가운데' → 쉬지 않고 '가운데'를 거듭 쳐도
//    (치는 동안) 칠 곳은 그대로다 (3차 '타점 고정'). 손을 멈추면 두 칠 곳과 금빛 '가장자리'가 화면 안 → '가장자리' → '가운데'로
//    세 박을 마친다. 치는 동안 칠 곳은 움직이지 않는다.
// 2. 320×568 원정: 같은 흐름 (한 번 친 뒤에 일지 단추가 나타나는 원래 규칙 그대로).
// 3. 그대로인 것: 360×740 8~10세는 칠 곳이 다 보여 손을 멈춰도 화면이 움직이지 않는다. 11~13세 280×520과
//    수첩의 미리암 소고(8~10세 280×520)는 이번 고침이 닿지 않아 손을 멈춰도 화면이 움직이지 않는다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-drum-small-young');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DRUM = {chapter:2, view:'camp', seen:3, distance:100, returned:true, beat:0, finished:false};
const REST = 2200; // 손을 멈춘 시간 (고침은 1.3초 뒤에 올린다)

async function open(browser, origin, {width, height, tier, tour}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  if (tour) {
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, drum}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:0, sound:false, slots:{0:{done, note:{}, at:'passover', departed:true}}}));
      const t = BO.content.tiers[0];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false, redSea:drum}));
    }, {ids:TEN, drum:DRUM});
    await p.goto('about:blank'); await p.goto(origin + '/index.html#road-sea');
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.evaluate(drum => { BO.app2d.state.redSea = {...drum}; BO.app2d.save(); }, DRUM);
    await p.goto('about:blank'); await p.goto(origin + '/index.html#redsea');
  }
  await p.getByRole('heading', {name:'미리암의 소고'}).waitFor();
  await p.locator('.rs-screen .rs-pad').first().waitFor();
  const mute = p.locator('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  await p.waitForTimeout(300);
  return {p, errors};
}

// 두 칠 곳의 지금 자리(화면 기준)와 보이는 정도, 금빛 표시.
const look = (p, scope = '.rs-screen') => p.evaluate(scope => {
  const pads = [...document.querySelectorAll(scope + ' .rs-pad')].map(b => {
    const r = b.getBoundingClientRect(), top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight);
    return {name:b.textContent.trim(), top:Math.round(r.top), bottom:Math.round(r.bottom), x:r.left + r.width / 2, y:(top + bottom) / 2,
      full:r.top >= 0 && r.bottom <= innerHeight, seen:bottom - top > 12, todo:b.hasAttribute('data-rs-todo')};
  });
  return {pads, struck:document.querySelectorAll(scope + ' .struck').length,
    label:(document.querySelector(scope + ' .rs-wide') || {}).textContent || ''};
}, scope);
const tops = l => l.pads.map(x => x.top);
const pad = (l, name) => l.pads.find(x => x.name === name);

// 보이는 곳을 손가락으로 친다 (화면을 내리지 않는다).
async function strike(p, name, scope) {
  const target = pad(await look(p, scope), name);
  assert(target.seen, name + ' 칠 곳이 보이는 곳에서 친다 ' + JSON.stringify(target));
  await p.touchscreen.tap(target.x, target.y);
}

async function young(browser, origin, plan, lines) {
  const where = plan.width + '×' + plan.height + (plan.tour ? ' 원정' : ' 본편') + ' 8~10세';
  const shot = name => p.screenshot({path:path.join(out, plan.width + 'x' + plan.height + (plan.tour ? '-원정-' : '-본편-') + name + '.jpg'), quality:86});
  const {p, errors} = await open(browser, origin, {...plan, tier:0});
  let l = await look(p);
  assert.deepEqual(l.pads.filter(x => x.todo).map(x => x.name), ['가운데'], where + ': 처음 금빛은 가운데');
  assert(!pad(l, '가장자리').full, where + ': 연 그때 가장자리는 화면 밖 (이 시험이 보는 경우) ' + JSON.stringify(l.pads));
  await shot('1-연그때');
  const before = tops(l);
  // 첫 박: 보이는 '가운데'를 친다. 쉬지 않고 '가운데'를 두 번 더 친다 (잘못 친 박). 치는 동안 칠 곳은 그대로다.
  await strike(p, '가운데');
  for (let k = 0; k < 2; k++) {
    await p.waitForTimeout(550);
    assert.deepEqual(tops(await look(p)), before, where + ': 치는 동안 칠 곳은 움직이지 않는다 (' + (k + 1) + ')');
    await strike(p, '가운데');
  }
  await p.waitForTimeout(550);
  l = await look(p);
  assert.deepEqual(tops(l), before, where + ': 잘못 친 박 뒤에도 치는 동안은 그대로');
  assert.equal(l.struck, 1, where + ': 첫 박만 맞음');
  assert.match(l.label, /다음은 가장자리/, where + ': 다음은 가장자리');
  assert(!pad(l, '가장자리').full, where + ': 아직 가장자리는 화면 밖');
  // 손을 멈춘다.
  await p.waitForTimeout(REST);
  l = await look(p);
  assert(l.pads.every(x => x.full), where + ': 손을 멈추면 두 칠 곳이 다 화면 안 ' + JSON.stringify(l.pads));
  assert(pad(l, '가장자리').full && pad(l, '가장자리').todo, where + ': 금빛 가장자리가 화면 안 ' + JSON.stringify(l.pads));
  await shot('2-손을멈춘뒤');
  const moved = tops(l);
  await strike(p, '가장자리');
  await p.waitForTimeout(400);
  l = await look(p);
  assert.deepEqual(tops(l), moved, where + ': 가장자리를 친 뒤 칠 곳은 그대로');
  assert.deepEqual(l.pads.filter(x => x.todo).map(x => x.name), ['가운데'], where + ': 다음 금빛은 가운데');
  await strike(p, '가운데');
  await p.waitForTimeout(300);
  l = await look(p);
  assert.deepEqual(tops(l), moved, where + ': 세 박을 마친 그때 칠 곳은 그대로');
  assert.equal(l.struck, 3, where + ': 세 박');
  assert.deepEqual(l.pads.filter(x => x.todo).map(x => x.name), [], where + ': 세 박 뒤 금빛 없음');
  await shot('3-세박');
  assert.deepEqual(errors, [], where + ': 페이지 오류');
  await p.close();
  lines.push(where + ': 연 그때 가장자리 화면 밖 → 가운데를 손가락으로 세 번(치는 동안 그대로) → 손을 멈추면 두 칠 곳이 화면 안('
    + (moved[0] - before[0]) + 'px) → 가장자리 → 가운데로 세 박');
}

// 이번 고침이 닿지 않는 경우: 한 박 치고 손을 멈춰도 화면이 움직이지 않는다.
async function still(browser, origin, plan, lines) {
  const {p, errors} = await open(browser, origin, plan);
  let scope = '.rs-screen';
  if (plan.book) {
    await p.goto(origin + '/index.html#miriam-record');
    await p.getByRole('button', {name:'미리암이 있는 물가로', exact:true}).tap();
    await p.locator('.mr-controls .rs-pad').first().waitFor();
    scope = '.mr-controls';
  }
  const where = plan.width + '×' + plan.height + ' ' + plan.name;
  await p.waitForTimeout(400);
  await strike(p, '가운데', scope);
  await p.waitForTimeout(300);
  // 친 그때 글이 바뀌어 생기는 자리 변화(수첩 280×520의 7px 등, 고침 전과 같음)는 빼고, 손을 멈춘 뒤 움직이는지만 본다.
  const hit = tops(await look(p, scope));
  await p.waitForTimeout(REST);
  const l = await look(p, scope);
  assert.deepEqual(tops(l), hit, where + ': 손을 멈춰도 화면이 움직이지 않는다');
  assert.equal(l.struck, 1, where + ': 한 박');
  assert.deepEqual(errors, [], where + ': 페이지 오류');
  await p.close();
  lines.push(where + ': 한 박 뒤 손을 멈춰도 그대로 (가장자리 ' + (pad(l, '가장자리').full ? '보임' : '화면 밖') + ')');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    await young(browser, origin, {width:280, height:520}, lines);
    await young(browser, origin, {width:320, height:568, tour:true}, lines);
    await still(browser, origin, {width:360, height:740, tier:0, name:'본편 8~10세 (다 보임)'}, lines);
    await still(browser, origin, {width:280, height:520, tier:1, name:'본편 11~13세'}, lines);
    await still(browser, origin, {width:280, height:520, tier:0, book:true, name:'수첩 미리암 소고 8~10세'}, lines);
    for (const line of lines) console.log(line);
    console.log('좁은 화면 홍해 소고 · ' + lines.length + '경우 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error('FAIL', error.stack || error); process.exit(1); });
