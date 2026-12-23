// 크리스마스 최종판 (12-19, 고침 116) · 출 19–20 시내산 본편 '말씀 곁에 사진 붙이기': 고를 사진 두 장이 보이는 칸 안. 새 문구 없음.
// 아이 흉내 148판 여섯째·157판 다섯째·158판 다섯째 (봇 기록 폴더 run208~210, 8~10세 844×340, 11~13세·14~19세 844×390, 원정 광야부터)에서 찾음: 셋째 단계에서 무리를 찍은 그때
// 화면을 처음부터 다시 그려 맨 위의 그림만 보였다. 고를 사진 두 장은 그림·진행 줄 아래 수첩에 있어, 844×390에서는 보이는 칸
// 45~390에 사진이 1012~1264였다. 봇 셋은 위 메뉴 '원정 화면'과 금빛 '이어 하기'를 오갔고 (다시 들어와도 맨 위), 11세 이상
// 둘은 진한 '구름 기둥과 불 기둥 따라가기'로 본편 길에 빠져 홍해 소고에서 멈췄다.
// 고치기 전 측정: 화면 크기 13가지 × 길 4가지 52경우 모두 두 장이 다 보이지 않았다 (세로 390×844만 43px쯤 보임).
// 1) 8~10세 원정 (#road-sinai) 844×340: 무리를 찍은 그때 두 장이 칸 안 → 손으로 밀지 않고 '멀리 선 백성'을 누르면
//    관찰 기록을 마치고 '금송아지 사건으로'가 칸 안 (고침 40·81 그대로).
// 2) 11~13세 원정 844×390: 두 장과 말씀 (출 20:18)이 칸 안. 위 메뉴 '원정 화면' → '이어 하기'로 다시 들어와도 두 장이 칸 안.
// 3) 14~19세 본편 (#sinai) 568×320: 두 장이 칸 안.
// 4) 8~10세 원정 세로 375×553: 두 장과 과제 제목이 칸 안.
// 5) 11~13세 본편 568×320, 셋째 단계를 키보드 (Tab·방향키·Enter)로 찍음: 고침 90 그대로 새 제목에 초점이 가고 제목이 칸 안
//    (사진 쪽으로 밀지 않는다. 3차 ridge-keys와 같은 길).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sinai-pick-landscape');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function start(browser, origin, plan) {
  const {tier, tour, width, height} = plan;
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  if (tour) {
    // 원정 구간 시험 (tent-landscape.js와 같은 심기): 광야까지 마친 저장으로 시내산 구간을 바로 연다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{
        sea:{route:'shelf', light:true, traveler:true, back:0, slips:0},
        desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age:tier});
    await p.goto(origin + '/index.html#road-sinai');
  } else {
    // 본편 시내산 (sinai-aim-young.js와 같은 길)
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.goto(origin + '/index.html#sinai');
  }
  await p.locator('.sf-task-title', {hasText:'백성이 처음 장막을 친 곳'}).waitFor();
  return {p, errors};
}

// 장막 → 능선은 손가락으로, 셋째 단계의 무리는 손가락 (또는 키보드)으로 찍어 '말씀 곁에 사진 붙이기'까지 간다.
async function toCompare(p, keys) {
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const board = p.locator('.sf-board');
  const tapBoard = async (x, y) => {
    await board.scrollIntoViewIfNeeded();
    const r = await board.boundingBox();
    await p.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
    await p.waitForTimeout(150);
  };
  await tapBoard(.14, .62); await btn('사진 찍기').tap();
  await p.locator('.sf-task-title', {hasText:'끊어진 산 능선 잇기'}).waitFor();
  for (let i = 0; i < 7; i++) await btn('필름 왼쪽').tap();
  await btn('관측창 고정').tap();
  await p.locator('.sf-task-title', {hasText:'백성이 멈춰 선 자리'}).waitFor();
  if (keys) {
    let on = false;
    for (let i = 0; i < 48 && !on; i++) {
      await p.keyboard.press('Tab');
      on = await board.evaluate(b => b === document.activeElement);
    }
    assert.ok(on, 'Tab으로 관측창에 들어감');
    for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight');
    for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
  } else {
    await tapBoard(.84, .69); await btn('사진 찍기').tap();
  }
  await p.locator('.sf-task-title', {hasText:'말씀 곁에 사진 붙이기'}).waitFor();
  await p.waitForTimeout(400);
}

// 보이는 칸 (.sf-scroll, 위 메뉴 아래) 안이고 그 가운데를 누르면 그것이 눌리는가.
const look = p => p.evaluate(() => {
  const sc = document.querySelector('.sf-game').closest('.sf-scroll'), b0 = sc.getBoundingClientRect();
  const box = [Math.max(b0.top, 0), Math.min(b0.bottom, innerHeight)];
  const inside = e => {
    if (!e) return {in:false, why:'없음'};
    const r = e.getBoundingClientRect(), cy = r.top + r.height / 2;
    const hit = cy >= 0 && cy < innerHeight ? document.elementFromPoint(r.left + r.width / 2, cy) : null;
    return {in:r.top >= box[0] - 1 && r.bottom <= box[1] + 1 && !!hit && e.contains(hit), y:[Math.round(r.top), Math.round(r.bottom)]};
  };
  const head = document.querySelector('.sf-task-title');
  return {box:box.map(Math.round), scroll:Math.round(sc.scrollTop), picks:Array.from(document.querySelectorAll('.sf-pick'), inside),
    head:inside(head), verse:inside(document.querySelector('.sf-panel .sf-scripture blockquote')),
    focused:document.activeElement === head, leave:inside(document.querySelector('.sf-desk .sf-shutter'))};
});
const both = v => v.picks.length === 2 && v.picks.every(x => x.in);

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const done = [];

    { // 1) 8~10세 원정 844×340
      const name = '8~10세 원정 가로 844×340';
      const {p, errors} = await start(browser, origin, {tier:0, tour:true, width:844, height:340});
      await toCompare(p);
      const v = await look(p);
      assert.ok(both(v), name + ' 무리를 찍은 그때 고를 사진 두 장이 보이는 칸 안 (고침 116) ' + JSON.stringify(v));
      await p.screenshot({path:path.join(out, '1-가로844x340-사진붙이기.jpg'), quality:86});
      const r = await p.getByRole('button', {name:'멀리 선 백성 사진 붙이기', exact:true}).boundingBox();
      await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      await p.locator('.sf-task-title', {hasText:'시내산 관찰 기록'}).waitFor();
      await p.waitForTimeout(300);
      const w = await look(p);
      assert.ok(w.leave.in, name + ' 손으로 밀지 않고 붙인 뒤 \'금송아지 사건으로\'가 칸 안 (고침 40·81) ' + JSON.stringify(w.leave));
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 2) 11~13세 원정 844×390, 다시 들어오기
      const name = '11~13세 원정 가로 844×390';
      const {p, errors} = await start(browser, origin, {tier:1, tour:true, width:844, height:390});
      await toCompare(p);
      const v = await look(p);
      assert.ok(both(v), name + ' 고를 사진 두 장이 칸 안 (고침 116) ' + JSON.stringify(v));
      assert.ok(v.verse.in, name + ' 말씀 (출 20:18)도 칸 안 ' + JSON.stringify(v.verse));
      await p.getByRole('button', {name:'원정 화면', exact:true}).tap();
      const again = p.getByRole('button', {name:/^이어 하기 · 시내산/});
      await again.waitFor();
      await again.tap();
      await p.locator('.sf-task-title', {hasText:'말씀 곁에 사진 붙이기'}).waitFor();
      await p.waitForTimeout(400);
      const w = await look(p);
      assert.ok(both(w), name + ' 원정 화면에서 이어 하기로 다시 들어와도 두 장이 칸 안 (고침 116) ' + JSON.stringify(w));
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 3) 14~19세 본편 568×320
      const name = '14~19세 본편 가로 568×320';
      const {p, errors} = await start(browser, origin, {tier:2, tour:false, width:568, height:320});
      await toCompare(p);
      const v = await look(p);
      assert.ok(both(v), name + ' 고를 사진 두 장이 칸 안 (고침 116) ' + JSON.stringify(v));
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 4) 8~10세 원정 세로 375×553
      const name = '8~10세 원정 세로 375×553';
      const {p, errors} = await start(browser, origin, {tier:0, tour:true, width:375, height:553});
      await toCompare(p);
      const v = await look(p);
      assert.ok(both(v), name + ' 고를 사진 두 장이 칸 안 (고침 116) ' + JSON.stringify(v));
      assert.ok(v.head.in, name + ' 과제 제목도 칸 안 ' + JSON.stringify(v.head));
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    { // 5) 11~13세 본편 568×320 키보드
      const name = '11~13세 본편 가로 568×320 키보드';
      const {p, errors} = await start(browser, origin, {tier:1, tour:false, width:568, height:320});
      await toCompare(p, true);
      const v = await look(p);
      assert.ok(v.focused, name + ' 새 제목에 초점 (고침 90) ' + JSON.stringify(v));
      assert.ok(v.head.in, name + ' 키보드로 찍은 때는 사진 쪽으로 밀지 않아 새 제목이 칸 안 (고침 90·116) ' + JSON.stringify(v));
      assert.deepEqual(errors, [], name + ' 오류');
      await p.close(); done.push(name);
      console.log(name, '통과');
    }

    assert.equal(done.length, 5);
  } finally {
    await browser.close();
  }
  console.log('시내산 본편 말씀 곁에 사진 붙이기: 무리를 찍은 그때와 다시 들어온 때 고를 사진 두 장이 보이는 칸 안, 키보드는 새 제목 그대로 — no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
