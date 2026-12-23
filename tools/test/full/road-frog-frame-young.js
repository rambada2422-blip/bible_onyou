// 크리스마스 최종판 (12-17) · 일곱 현장 '처마 밑에서 뛴 것' (개구리) 8~10세: 셔터를 두 번 놓치면 '한 동작' 금빛 (고침 52).
// 아이 흉내 50판의 마지막 측정(run68)에서 찾음: 봇이 금빛 '셔터'를 약 1.6초 간격으로 눌렀는데 강가 개구리가 한 번 뛰는 데 1.65초라 거의 같은 자세에서만
// 눌러 세 번 모두 "조금 늦었다"였다. 봇은 되돌리기와 '한 동작'을 오가다 '같은 화면 10번'으로 멈췄다.
// 고친 뒤 (색만 바꿈, 새 문구 없음, 8~10세만):
//   1) 한 번 놓쳤을 때는 그대로. 두 번 놓친 뒤 찍을 개구리가 렌즈 안이면 '한 동작'이 금빛이고 '셔터'는 보통 색.
//   2) 개구리가 움직이는 동안에는 공중에 뜬 개구리 앞에서도 '한 동작'이 금빛 (뜬 순간은 곧 지나간다).
//      '한 동작'으로 멈춘 뒤에는 개구리가 공중에 뜬 동작(셔터가 맞는 동작)에서만 '셔터'가 금빛, 아직 낮으면 '한 동작'이 금빛.
//   3) 움직임 줄이기를 켠 기기(처음부터 멈춘 개구리)도 같다. 기록한 개구리 앞에서는 '한 동작' 금빛이 없다.
//   4) 11~13세·14~19세·나이를 고르지 않았을 때는 예전 그대로 ('셔터' 늘 금빛, '한 동작' 보통 색).
// 시계를 멈춰 개구리 자세를 정한다 (0초에 강가 개구리는 땅, 부엌 개구리는 공중). 판정·저장·단추 크기는 그대로인지 본다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/road-frog-frame-young');
const GOLD = 'rgb(236, 199, 131)', PLAIN = 'rgb(38, 54, 56)';
const KEY = 'onyou.exodus.road.v1';
const keyOf = {n:'ArrowUp', e:'ArrowRight', s:'ArrowDown', w:'ArrowLeft'};
// 강가 개구리 곁 (1,3) ↔ 부엌 개구리 곁 (6,3). road-young-pad.js의 금빛 길과 같다.
const TO_KITCHEN = ['n', 'e', 'e', 'e', 's', 'e', 'e'], TO_RIVER = ['w', 'w', 'n', 'w', 'w', 'w', 's'];

function save(i, at, extra = {}) {
  return {v:1, i, gear:'lens', sound:false, practice:false, finished:false, rewinds:0,
    s:{x:at[0], y:at[1], turn:0, face:1, cart:null, loaded:false, delivered:false, flags:{}, notes:[], shots:[], sequence:[], used:{}, water:3, heat:0, ...extra},
    entries:[], undo:[]};
}

async function play(browser, origin, plan, reduced) {
  const {name, tier, size} = plan;
  const young = tier === 0;
  const label = name + (reduced ? ' 움직임 줄이기' : ' 시계 멈춤');
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR', reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  if (!reduced) {
    await p.clock.install({time:new Date('2026-12-24T10:00:00')});
    await p.clock.pauseAt(new Date('2026-12-24T10:00:01'));
  }
  const road = () => p.evaluate((k) => (JSON.parse(localStorage.getItem(k) || 'null') || {}).s || null, KEY);
  async function open(game) {
    await p.goto('about:blank');
    await p.goto(origin + '/expedition.html#seed');
    await p.evaluate(([g, t, k]) => {
      localStorage.clear();
      localStorage.setItem('onyou.campaign.v1', JSON.stringify(t === null ? {v:1, sound:false, slots:{}} : {v:1, tier:t, sound:false, slots:{}}));
      localStorage.setItem(k, JSON.stringify(g));
    }, [game, tier, KEY]);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => { location.hash = '#road'; })]);
    await p.locator('#road').waitFor();
    await p.waitForFunction(() => document.getElementById('rd-act').textContent.trim());
    await p.waitForTimeout(250);
  }
  const look = () => p.evaluate(() => {
    const act = document.getElementById('rd-act'), frame = document.querySelector('.rd-actions button.rd-freeze');
    const box = (b) => {
      const r = b.getBoundingClientRect();
      return {size:Math.round(r.width) + 'x' + Math.round(r.height), inView:r.top >= 0 && r.bottom <= innerHeight + .5 && r.left >= 0 && r.right <= innerWidth + .5};
    };
    return {act:act.textContent.trim(), plain:act.hasAttribute('data-plain'), actBg:getComputedStyle(act).backgroundColor, actBox:box(act),
      frame:frame.textContent.trim(), hidden:frame.hidden, todo:frame.hasAttribute('data-todo'), frameBg:getComputedStyle(frame).backgroundColor, frameBox:box(frame),
      pads:[...document.querySelectorAll('[data-go]')].filter(b => b.hasAttribute('data-todo')).map(b => b.dataset.go),
      toast:document.getElementById('rd-toast').textContent.trim()};
  });
  const sizes = {act:new Set(), frame:new Set()};
  // frameLead: 8~10세라면 '한 동작'이 금빛이어야 할 때. 다른 나이는 늘 '셔터'만 금빛.
  async function expectLead(when, frameLead) {
    const v = await look();
    const tag = label + ' ' + when + ': ' + JSON.stringify(v);
    assert.equal(v.act, '셔터', tag);
    assert.equal(v.frame, '한 동작', tag);
    assert.equal(v.hidden, false, tag + ' 한 동작 단추 보임');
    sizes.act.add(v.actBox.size);
    sizes.frame.add(v.frameBox.size);
    const lead = young && frameLead;
    assert.equal(v.todo, lead, tag + ' 한 동작 금빛 표시');
    assert.equal(v.frameBg === GOLD, lead, tag + ' 한 동작 색');
    assert.equal(v.plain, lead, tag + ' 셔터 보통 색 표시');
    assert.equal(v.actBg, lead ? PLAIN : GOLD, tag + ' 셔터 색');
    assert.deepEqual(v.pads, [], tag + ' 개구리가 렌즈 안이면 방향 단추 금빛 없음');
    assert(lead ? v.frameBox.inView : v.actBox.inView, tag + ' 금빛 단추가 화면 안');
    return v;
  }
  async function shutter(text) {
    await p.locator('#rd-act').click();
    await p.waitForTimeout(150);
    const v = await look();
    assert.match(v.toast, text, label + ': 셔터 뒤 알림 ' + JSON.stringify(v));
  }
  async function tick() {
    await p.locator('.rd-actions button.rd-freeze').click();
    await p.waitForTimeout(120);
  }
  async function step(go) {
    const before = JSON.stringify(await road());
    await p.keyboard.press(keyOf[go]);
    await p.waitForFunction(([k, b]) => JSON.stringify((JSON.parse(localStorage.getItem(k) || 'null') || {}).s || null) !== b, [KEY, before]);
    await p.waitForTimeout(120);
  }
  async function missTwice() {
    const start = await road();
    await expectLead('강가 처음', false);
    await shutter(/조금 이르다/);
    await expectLead('한 번 놓침 (그대로)', false);
    await shutter(/조금 이르다/);
    await expectLead('두 번 놓침', true);
    assert.deepEqual(await road(), start, label + ': 놓친 셔터는 저장을 바꾸지 않음');
  }
  try {
    await open(save(2, [1, 3]));
    if (!reduced) {
      // 시계를 멈춘 0초: 강가 개구리는 땅 (h 0), 부엌 개구리는 공중 (h 약 0.89).
      await missTwice();
      for (const go of TO_KITCHEN) await step(go);
      await expectLead('부엌 (움직이는 중, 개구리 공중)', true);
      await tick(); // 0.25: 부엌 개구리 h 약 0.88
      await expectLead('부엌 한 동작 뒤 (멈춤, 공중)', false);
      await shutter(/도약 한 장/);
      assert.deepEqual((await road()).flags, {K:true}, label + ': 부엌 개구리 기록');
      const kept = await look();
      assert.equal(kept.todo, false, label + ': 기록한 개구리 앞에서는 한 동작 금빛 없음 ' + JSON.stringify(kept));
      assert.notEqual(kept.frameBg, GOLD, label + ': 기록한 개구리 앞 한 동작 색');
      for (const go of TO_RIVER) await step(go);
      await expectLead('강가 (멈춤 0.25, 땅)', true);
      await tick(); // 0.5: h 약 0.42 (셔터 기준 0.48 아래)
      await expectLead('강가 한 동작 (멈춤 0.5, 아직 낮음)', true);
      await tick(); // 0.75: h 약 0.94
      await expectLead('강가 두 동작 (멈춤 0.75, 공중)', false);
      await shutter(/./);
      assert.deepEqual((await road()).flags, {K:true, F:true}, label + ': 강가 개구리 기록, 현장 마침');
      assert.equal((await look()).todo, false, label + ': 현장을 마친 뒤 한 동작 금빛 없음');
    } else {
      // 움직임 줄이기: 처음부터 개구리가 멈춰 있다 (0초 자세). 그림이 그려지는 쪽이라 화면 사진은 여기서 남긴다.
      await missTwice();
      if (plan.shot) await p.screenshot({path:path.join(out, 'young-frog-frame.jpg'), quality:86});
      await tick(); // 0.25: h 0
      await expectLead('한 동작 (0.25, 땅)', true);
      await tick(); // 0.5: h 약 0.42
      await expectLead('두 동작 (0.5, 아직 낮음)', true);
      await tick(); // 0.75: h 약 0.94
      await expectLead('세 동작 (0.75, 공중)', false);
      if (plan.shot) await p.screenshot({path:path.join(out, 'young-frog-shutter.jpg'), quality:86});
      await shutter(/도약 한 장/);
      assert.deepEqual((await road()).flags, {F:true}, label + ': 강가 개구리 기록');
      const next = await look();
      assert.equal(next.todo, false, label + ': 찍은 뒤 한 동작 금빛 없음 ' + JSON.stringify(next));
      assert.notEqual(next.frameBg, GOLD, label + ': 찍은 뒤 한 동작 색');
      // 다음 개구리로 가는 길 안내는 고침 49 그대로 (8~10세는 북쪽 방향 단추 금빛)
      assert.deepEqual(next.pads, young ? ['n'] : [], label + ': 찍은 뒤 방향 단추 ' + JSON.stringify(next));
      assert.equal(next.plain, young, label + ': 찍은 뒤 셔터 색 표시');
    }
    assert.equal(sizes.act.size, 1, label + ': 셔터 크기 그대로 (금빛·보통 색) ' + [...sizes.act]);
    assert.equal(sizes.frame.size, 1, label + ': 한 동작 크기 그대로 (금빛·보통 색) ' + [...sizes.frame]);
    assert.deepEqual(errors, [], label + ': 페이지 오류');
    return {name:label, tier, size:size.width + '×' + size.height};
  } finally { await p.close(); }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const plans = [
      {name:'8~10세 390', tier:0, size:{width:390, height:844}, shot:true},
      {name:'8~10세 320', tier:0, size:{width:320, height:568}},
      {name:'11~13세 390', tier:1, size:{width:390, height:844}},
      {name:'14~19세 390', tier:2, size:{width:390, height:844}},
      {name:'나이 고르지 않음 390', tier:null, size:{width:390, height:844}}
    ];
    const results = [];
    for (const plan of plans) {
      for (const reduced of [false, true]) {
        const r = await play(browser, origin, plan, reduced);
        results.push(r);
        console.log('PASS', r.name);
      }
    }
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(results, null, 2));
    console.log('road-frog-frame-young: ' + results.length + '/10 no errors');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
