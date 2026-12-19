// 크리스마스 최종판 (12-19, 고침 115) · 출 40:34–38 성막의 마지막 장 '구름이 떠오르면': 가로 화면에서 지금 할 일이 보이는 칸 안. 새 문구 없음.
// 아이 흉내 148판 여섯째 (8~10세, 가로 844×340, 원정 광야부터)에서 찾음: 가로 화면에서는 지도 (844×340에서 높이 약 378px)와
// 밀대·때 단추가 한 화면에 다 들지 않는다. 머문 진영 ＋를 찍은 그때 금빛 '떠난 때'가 칸 위 밖이었고, '떠난 때'를 누르거나 밀대를
// 끝까지 밀면 찍을 ＋가 금빛이 되지만 칸 위 밖 (−211~−167px, 칸 52~340)이라 봇은 보이는 도장 사진 '머문 진영 · 출 40:37'을 눌러
// 말씀 두루마리 창만 7분 동안 열었다. 고치기 전 측정: 가로 여덟 크기 × 다섯 길 40경우 모두 ＋가 칸 밖 (세로 375×553·280×520도 밖).
// 1) 8~10세 원정 (#road-tent) 844×340: ＋를 찍은 그때 금빛 '떠난 때'가 칸 안 → 손으로 밀지 않고 누르면 찍을 ＋가 칸 안 (가운데쯤)
//    → 손으로 밀지 않고 ＋를 찍으면 두 표식, 그때 '타임머신 타고 돌아갈 준비'가 칸 안 (고침 34·87 그대로).
// 2) 8~10세 568×320: ＋를 찍은 뒤 밀대를 손가락 대신 마우스로 끝까지 끌어 놓으면 (손을 뗀 뒤 click을 기다렸다가) 찍을 ＋가 칸 안.
// 3) 11~13세 844×390: 표시 전에는 화면을 옮기지 않는다. '떠난 때'를 두 번 눌러 표시가 켜진 그때 (고침 87) 찍을 ＋가 칸 안.
// 4) 8~10세 844×390 돗자리 짝 찾기: 짝 찾기의 답으로 '떠난 때'를 누르면 ＋가 할 일이 되어도 짝 찾기 창을 그대로 보여 준다 (화면을 옮기지 않음).
// 5) 세로 390×844 8~10세: ＋가 이미 보이면 '떠난 때'를 눌러도 화면을 옮기지 않는다 (세로 화면은 그대로).
// 6) 8~10세 740×360 길 위의 행렬부터: '떠난 때' → ＋ → 금빛 '머문 때'가 칸 안 → 누르면 머문 진영 ＋가 칸 안 → 찍으면 타임머신 단추.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/tent-landscape');
const GOLD = 'rgb(246, 189, 91)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function start(browser, origin, plan) {
  const {tier, tour, width, height} = plan;
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  if (tour) {
    // 원정 구간 시험 (tent-map-cue.js와 같은 심기): 광야까지 마친 저장으로 성막 구간을 바로 연다.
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
    await p.goto(origin + '/index.html#road-tent');
  } else {
    await p.goto(origin + '/index.html');
    await p.getByRole('button', {name:'소리 끄기', exact:true}).tap().catch(() => {});
    await p.getByRole('button', {name:'탐험 시작', exact:true}).tap();
    await p.locator('.tier').nth(tier).tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(origin + '/index.html#tabernacle');
  }
  const heading = () => p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await heading();
  await p.waitForTimeout(250);
  const stop = label => p.locator('.tent-page > .tent-stops button', {hasText:new RegExp('^' + label + '$')});
  const t = {
    p, errors, stop,
    pin: () => p.locator('.tent-pin'),
    saved: () => p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord),
    async seed(record) {
      await p.evaluate(record => {
        const s = JSON.parse(localStorage.bo_demo_v1);
        s.exodusTrail.tentRecord = Object.assign(s.exodusTrail.tentRecord || {}, record);
        localStorage.bo_demo_v1 = JSON.stringify(s);
      }, record);
      await p.reload(); await heading(); await p.waitForTimeout(250);
    },
    // 보이는 칸 (.xt-scroll, 위 메뉴 아래) 안이고 그 가운데를 누르면 그것이 눌리는가.
    inBox: selector => p.evaluate(selector => {
      const e = document.querySelector(selector);
      if (!e || e.hidden || !e.checkVisibility()) return {in:false, why:'숨음'};
      const box = e.closest('.xt-scroll').getBoundingClientRect(), r = e.getBoundingClientRect();
      const top = Math.max(box.top, 0), bottom = Math.min(box.bottom, innerHeight);
      const y = r.top + r.height / 2, hit = y >= 0 && y < innerHeight ? document.elementFromPoint(r.left + r.width / 2, y) : null;
      return {in:r.top >= top - 1 && r.bottom <= bottom + 1 && !!hit && e.contains(hit), y:[Math.round(r.top), Math.round(r.bottom)], box:[Math.round(top), Math.round(bottom)]};
    }, selector),
    todo: () => p.evaluate(() => document.querySelector('.tent-page').dataset.todo || null),
    scrollTop: () => p.evaluate(() => Math.round(document.querySelector('.tent-ending .xt-scroll').scrollTop)),
    color: selector => p.evaluate(selector => getComputedStyle(document.querySelector(selector)).backgroundColor, selector),
    // ＋를 가운데로 밀어 놓고 찍는다 (아이가 지도를 찾아 찍는 것처럼). 찍은 뒤의 화면은 게임이 정한다.
    async stampCamp() {
      await t.pin().evaluate(e => e.scrollIntoView({block:'center'}));
      await t.pin().tap();
      await p.waitForTimeout(250);
      assert.equal((await t.saved()).campMark, true, plan.name + ' 머문 진영 표식');
    },
    async shot(file) { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:84}); },
    async end() { assert.deepEqual(errors, [], plan.name + ' 페이지 오류'); await p.close(); console.log(plan.name + ' 통과'); }
  };
  return t;
}
const LEAVE = '.tent-page > .tent-stops button:nth-child(2)';

// 1) 8~10세 원정 844×340 (148판 여섯째와 같은 길): '떠난 때' → ＋ → 타임머신 단추, 화면을 손으로 밀지 않는다.
async function youngTour(browser, origin) {
  const plan = {name:'8~10세 원정 가로 844×340', tier:0, tour:true, width:844, height:340, shots:true};
  const t = await start(browser, origin, plan);
  await t.stampCamp();
  assert.equal(await t.todo(), 'road', plan.name + " 머문 진영 뒤 할 일은 '떠난 때'");
  let v = await t.inBox(LEAVE);
  assert.ok(v.in, plan.name + " ＋를 찍은 그때 금빛 '떠난 때'가 보이는 칸 안 (고침 115) " + JSON.stringify(v));
  assert.equal(await t.color(LEAVE), GOLD, plan.name + " '떠난 때' 금빛");
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  assert.equal(await t.todo(), 'pin', plan.name + " '떠난 때' 뒤 할 일은 길 위의 ＋");
  v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + " '떠난 때'를 누른 그때 찍을 ＋가 보이는 칸 안 (고침 115) " + JSON.stringify(v));
  assert.equal(await t.color('.tent-pin'), GOLD, plan.name + ' ＋ 금빛');
  await t.shot('1-가로844x340-떠난때-뒤.jpg');
  // 손으로 밀지 않고 그 자리의 ＋를 누른다.
  const r = await t.pin().boundingBox();
  await t.p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await t.p.waitForTimeout(400);
  assert.equal((await t.saved()).roadMark, true, plan.name + ' 길 위의 행렬 표식 (보이는 ＋를 그 자리에서 누름)');
  assert.equal(await t.todo(), 'voyage', plan.name + ' 두 표식 뒤 할 일은 타임머신 단추');
  v = await t.inBox('.tent-links .xt-primary');
  assert.ok(v.in, plan.name + " 두 표식을 다 찍은 그때 '타임머신 타고 돌아갈 준비'가 칸 안 (고침 34·87) " + JSON.stringify(v));
  await t.end();
}

// 2) 8~10세 568×320: 밀대를 끝까지 끌어 놓은 뒤 찍을 ＋가 칸 안.
async function youngSlider(browser, origin) {
  const plan = {name:'8~10세 가로 568×320 밀대', tier:0, width:568, height:320};
  const t = await start(browser, origin, plan);
  await t.stampCamp();
  const slider = t.p.locator('.tent-page > input[type=range]');
  await slider.evaluate(s => s.scrollIntoView({block:'center'}));
  await t.p.waitForTimeout(150);
  const b = await slider.boundingBox();
  const y = b.y + b.height / 2;
  await t.p.mouse.move(b.x + 6, y);
  await t.p.mouse.down();
  for (let i = 1; i <= 8; i++) await t.p.mouse.move(b.x + 6 + (b.width - 6) * i / 8, y);
  await t.p.mouse.move(b.x + b.width + 20, y);
  await t.p.mouse.up();
  await t.p.waitForTimeout(900); // 손을 뗀 뒤 click을 0.45초까지 기다렸다 올린다
  assert.equal(await t.p.evaluate(() => document.querySelector('.tent-page > input[type=range]').value), '100', plan.name + ' 밀대 끝');
  assert.equal(await t.todo(), 'pin', plan.name + ' 밀대 끝 뒤 할 일은 길 위의 ＋');
  const v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + ' 밀대를 끝까지 끌어 놓은 뒤 찍을 ＋가 보이는 칸 안 (고침 115) ' + JSON.stringify(v));
  await t.end();
}

// 3) 11~13세 844×390: 표시 전에는 화면을 옮기지 않고, '떠난 때'를 다시 눌러 표시가 켜진 그때 ＋가 칸 안.
async function olderAgain(browser, origin) {
  const plan = {name:'11~13세 가로 844×390', tier:1, width:844, height:390};
  const t = await start(browser, origin, plan);
  await t.stampCamp();
  assert.equal(await t.todo(), null, plan.name + ' 머문 진영 뒤 표시 없음 (원래 색)');
  await t.stop('떠난 때').evaluate(e => e.scrollIntoView({block:'nearest'}));
  await t.p.waitForTimeout(150);
  const before = await t.scrollTop();
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  assert.equal(await t.todo(), null, plan.name + " 머문 진영에서 '떠난 때' (자리를 옮김)는 표시 없음");
  assert.equal(await t.scrollTop(), before, plan.name + ' 표시가 없으면 화면을 옮기지 않는다');
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  assert.equal(await t.todo(), 'pin', plan.name + " '떠난 때'를 다시 누르면 할 일 표시 (고침 87)");
  const v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + ' 표시가 켜진 그때 찍을 ＋가 보이는 칸 안 (고침 115) ' + JSON.stringify(v));
  assert.equal(await t.color('.tent-pin'), GOLD, plan.name + ' ＋ 금빛');
  await t.end();
}

// 4) 8~10세 844×390: 돗자리 짝 찾기의 답으로 누른 '떠난 때'는 짝 찾기 창을 그대로 둔다.
async function matchAnswer(browser, origin) {
  const plan = {name:'8~10세 가로 844×390 짝 찾기', tier:0, width:844, height:390};
  const t = await start(browser, origin, plan);
  await t.seed({people:{camp:true, road:true}});
  await t.p.locator('.tent-packing summary').tap();
  await t.p.locator('[data-sample=road]').tap();
  await t.p.locator('.tent-match').waitFor();
  await t.p.waitForTimeout(300);
  let v = await t.inBox('.tent-match');
  assert.ok(v.in, plan.name + ' 짝 찾기 창이 칸 안 ' + JSON.stringify(v));
  await t.stop('떠난 때').evaluate(e => { const r = e.getBoundingClientRect(); if (r.top < 52 || r.bottom > innerHeight) e.scrollIntoView({block:'nearest'}); });
  await t.p.waitForTimeout(150);
  const before = await t.scrollTop();
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  assert.match(await t.p.locator('.tent-match').innerText(), /길 위의 그림과 맞아요/, plan.name + ' 짝 찾기 답');
  assert.equal(await t.todo(), 'pin', plan.name + ' 답을 누른 뒤에도 ＋가 할 일');
  assert.equal(await t.scrollTop(), before, plan.name + ' 짝 찾기의 답으로 누른 때 단추는 화면을 옮기지 않는다 (고침 115)');
  v = await t.inBox('.tent-match');
  assert.ok(v.in, plan.name + ' 답한 뒤에도 짝 찾기 창이 칸 안 ' + JSON.stringify(v));
  await t.end();
}

// 5) 세로 390×844 8~10세: ＋가 이미 보이면 화면을 옮기지 않는다.
async function portrait(browser, origin) {
  const plan = {name:'8~10세 세로 390×844', tier:0, width:390, height:844};
  const t = await start(browser, origin, plan);
  await t.stampCamp();
  let v = await t.inBox(LEAVE);
  assert.ok(v.in, plan.name + " ＋를 찍은 그때 '떠난 때'가 칸 안 " + JSON.stringify(v));
  const before = await t.scrollTop();
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + ' 찍을 ＋가 칸 안 ' + JSON.stringify(v));
  assert.equal(await t.scrollTop(), before, plan.name + ' ＋가 이미 보이면 화면을 옮기지 않는다');
  await t.end();
}

// 6) 8~10세 740×360, 길 위의 행렬부터: '떠난 때' → ＋ → 금빛 '머문 때' → ＋ (어느 표식부터 찍어도 같은 길).
async function roadFirst(browser, origin) {
  const plan = {name:'8~10세 가로 740×360 길 위 먼저', tier:0, width:740, height:360};
  const t = await start(browser, origin, plan);
  await t.stop('떠난 때').evaluate(e => e.scrollIntoView({block:'nearest'}));
  await t.p.waitForTimeout(150);
  await t.stop('떠난 때').tap();
  await t.p.waitForTimeout(400);
  assert.equal(await t.todo(), 'pin', plan.name + " '떠난 때'부터 누르면 그 자리의 ＋가 할 일");
  let v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + " '떠난 때'를 누른 그때 찍을 ＋가 칸 안 (고침 115) " + JSON.stringify(v));
  let r = await t.pin().boundingBox();
  await t.p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await t.p.waitForTimeout(400);
  assert.equal((await t.saved()).roadMark, true, plan.name + ' 길 위의 행렬 표식');
  assert.equal(await t.todo(), 'camp', plan.name + " 길 위 표식 뒤 할 일은 '머문 때'");
  v = await t.inBox('.tent-page > .tent-stops button:nth-child(1)');
  assert.ok(v.in, plan.name + " ＋를 찍은 그때 금빛 '머문 때'가 칸 안 (고침 115) " + JSON.stringify(v));
  await t.stop('머문 때').tap();
  await t.p.waitForTimeout(400);
  assert.equal(await t.todo(), 'pin', plan.name + " '머문 때' 뒤 할 일은 머문 진영의 ＋");
  v = await t.inBox('.tent-pin');
  assert.ok(v.in, plan.name + " '머문 때'를 누른 그때 찍을 ＋가 칸 안 (고침 115) " + JSON.stringify(v));
  r = await t.pin().boundingBox();
  await t.p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  await t.p.waitForTimeout(400);
  assert.equal((await t.saved()).campMark, true, plan.name + ' 머문 진영 표식 (보이는 ＋를 그 자리에서 누름)');
  v = await t.inBox('.tent-links .xt-primary');
  assert.ok(v.in, plan.name + " 두 표식을 다 찍은 그때 '타임머신 타고 돌아갈 준비'가 칸 안 " + JSON.stringify(v));
  await t.end();
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await youngTour(browser, origin);
    await youngSlider(browser, origin);
    await olderAgain(browser, origin);
    await matchAnswer(browser, origin);
    await portrait(browser, origin);
    await roadFirst(browser, origin);
    console.log("성막의 마지막 장 가로 화면: 찍을 ＋·금빛 '떠난 때'가 할 일이 된 그때 보이는 칸 안, 짝 찾기 답과 세로 화면은 그대로 — no errors");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
