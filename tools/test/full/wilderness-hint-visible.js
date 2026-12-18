// 크리스마스 최종판 (12-18, 고침 93) · 출 16 광야 '여섯째 날과 일곱째 날' (11세 이상, 작은 휴대폰): 나이마다 가장 센 자동 도움
// (11~13세는 30초 2단계 금빛, 14~19세는 25초 1단계)이 뜰 때 지금 할 일 단추가 스크롤 상자 밖이면 보이게 올린다. 색과 글은 그대로, 새 문구 없음.
// 아이 흉내 119판 (11~13세 375×667)과 121판 (14~19세 360×740, 둘 다 원정 길)에서 찾음: 안식일 답사에 들어와 그림 위 진한 장면 이름표
// '여섯째 날 · 두 배를 거둔 날'을 누르자 화면이 장면 안내로 내려가, 방향 단추·부를 친구 단추가 위 띠 아래로 가려졌다.
// 보이는 것은 장면 안내·말씀 단추뿐이었다. 11~13세는 30초 뒤 2단계 금빛이 가려진 '오른쪽 한 칸'에만 켜졌고,
// 14~19세는 자동 도움이 25초 혼잣말 하나뿐이라 보이는 변화가 없었다. 두 봇 모두 친구 단추·말씀 단추·'앞 대목/뒤 대목' 사이를 맴돌다
// 원정 화면으로 나갔고, 그 판은 광야 여정 기록을 받지 못했다. (같은 자리를 390×844에서 걸은 109판은 방향 단추가 화면 안이라 지나갔다.)
// 1) 11~13세 375×667 (기다리는 아이): 최온을 부른 채 들판 관찰점에서 두 칸 떨어져, 봇처럼 진한 '사진 찍기 · 거두는 사람들'로
//    여섯째 날 사진을 먼저 붙이고 장면 이름표를 누르면 방향 단추는 상자 위로 가려진다. 15초 1단계에서는 화면이 그대로이고,
//    30초 2단계에서 금빛은 '오른쪽 한 칸' 하나이고 상자 안에 보인다 (전에는 가려진 채). 눌러 걸으면 들판 관찰점에 닿고 장비 창이 열린다.
// 2) 11~13세 375×667 (다른 친구를 부른 아이): 온우를 부른 채 들판 관찰점에 서서 장면 이름표를 누르면 '최온' 단추가 위 띠 아래로 가려진다.
//    30초 뒤 금빛 '최온' 단추가 상자 안에 보이고, 누르면 장비 창이 열린다.
// 3) 11~13세 390×844: 1)과 같은 차례에서 방향 단추는 장면 이름표를 누른 뒤에도 보인다. 30초 뒤 금빛만 켜지고 화면은 움직이지 않는다.
// 4) 14~19세 360×740 (121판의 화면): 1)과 같은 차례. 25초 1단계에는 금빛·테가 없고, '오른쪽 한 칸'이 상자 안에 보인다. 눌러 걸으면 장비 창이 열린다.
// 5) 14~19세 360×740: 2)와 같은 차례. 25초 뒤 '최온' 단추가 상자 안에 보이고 (금빛 없음), 누르면 장비 창이 열린다.
// 6) 8~10세 360×740: 전과 같다 (장면 이름표는 단추가 아니고, 도움 단계가 화면을 움직이지 않는다).
// 고침 94 (12-18 밤, wilderness-frame-task.js)부터 장면 이름표는 할 일 단추를 상자 안에 남긴다. 그래서 1)·2)·4)·5)의 가려진 화면은
// 아이가 손으로 장면 안내 머리까지 내린 화면으로 만든다 (방향·친구 단추가 위 띠 밑으로 가려진 같은 화면). 3)은 전처럼 이름표를 누른다. 단언은 그대로다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-hint-visible');

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  await p.clock.install();
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const open = async () => { await p.goto('about:blank'); await p.goto(origin + '/index.html#manna-rest'); };
  // 금빛(wf-glow)·테(wf-ring)가 어디에 있는가, 그 단추와 방향 단추·친구 단추가 스크롤 상자 안에 다 보이는가, 상자의 스크롤 위치, 저장된 차례
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.wf-scroll'), b = box.getBoundingClientRect();
    const name = e => e.classList.contains('wf-pin') ? '자리 표시' : (e.textContent || '').trim().replace(/\s+/g, ' ');
    const inBox = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= b.top - .5 && r.bottom <= b.bottom + .5; };
    const button = label => [...document.querySelectorAll('.wf-screen button')].find(e => (e.textContent || '').trim().replace(/\s+/g, ' ') === label);
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    const lit = [...document.querySelectorAll('.wf-glow, .wf-ring')];
    return {
      glow: [...document.querySelectorAll('.wf-glow')].map(name),
      ring: [...document.querySelectorAll('.wf-ring')].map(name),
      litInBox: lit.map(inBox),
      rightInBox: inBox(button('오른쪽 한 칸')), roleInBox: inBox([...document.querySelectorAll('.wf-role')][0]),
      frameButton: !!document.querySelector('.wf-read-frame'),
      top: Math.round(box.scrollTop), status: (document.querySelector('.wf-status')?.textContent || '').trim(),
      panel: !document.querySelector('.wf-tool')?.hidden,
      phase: stop.phase, actor: w.actor, pos: stop.pos
    };
  });

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await open();
  await p.locator('.wf-pin').first().waitFor();
  // 안식일 첫째 일 (최온 차례). 119판처럼 앞 장소를 마치고 들어와, plan의 친구를 부르고 plan의 자리에 서 있는 때.
  await p.evaluate(({actor, pos}) => {
    const w = BO.app2d.state.wilderness, stages = BO.wildField.stages;
    const st = stages.find(s => s.id === 'sabbath'), stop = w.stops[stages.indexOf(st)];
    w.actor = actor;
    Object.assign(stop, {phase:0, pos, observed:0, mapped:0, frame:0});
    BO.app2d.save();
  }, plan.start);
  await open();
  await p.locator('.wf-pin').first().waitFor();
  let v = await look();
  assert.deepEqual([v.phase, v.actor, v.pos], [0, plan.start.actor, plan.start.pos], name + ': 첫째 일 · 정한 친구와 자리 ' + JSON.stringify(v));
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 처음에는 금빛·테 없음');

  if (plan.young) {
    // 8~10세: 장면 이름표는 단추가 아니다. 상자를 맨 아래로 내린 뒤 도움 단계가 지나도 화면은 그대로.
    assert.equal(v.frameButton, false, name + ': 장면 이름표는 단추가 아님 (전과 같음)');
    await p.evaluate(() => { const box = document.querySelector('.wf-scroll'); box.scrollTop = box.scrollHeight; });
    await p.waitForTimeout(100);
    const before = (await look()).top;
    await p.clock.runFor(31000);
    v = await look();
    assert.equal(v.top, before, name + ': 도움 단계가 화면을 움직이지 않음 (전과 같음) ' + before + ' → ' + v.top);
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  // 119판·121판의 봇과 같은 손: 진한 '사진 찍기 · 거두는 사람들'로 여섯째 날 사진을 먼저 붙인다. 봇은 그다음 장면 이름표를 눌러 장면 안내로 내려갔다.
  // 고침 94부터 이름표는 할 일 단추를 남기므로, 가려진 화면은 손으로 장면 안내 머리까지 내려 만든다. 큰 화면(3)은 전처럼 이름표를 누른다.
  await btn('사진 찍기 · 거두는 사람들').tap();
  await p.waitForTimeout(150);
  if (plan.shown) await p.locator('.wf-read-frame').tap();
  else await p.evaluate(() => document.querySelector('.wf-record').scrollIntoView({block:'start'}));
  await p.waitForTimeout(250);
  v = await look();
  const before = v.top;
  if (plan.hidden === 'right') assert.equal(v.rightInBox, false, name + ': 장면 안내까지 내리면 \'오른쪽 한 칸\'이 상자 위로 가려짐 (봇이 본 화면과 같음) ' + JSON.stringify(v));
  if (plan.hidden === 'role') assert.equal(v.roleInBox, false, name + ': 장면 안내까지 내리면 \'최온\' 단추가 위 띠 아래로 가려짐 (봇이 본 화면과 같음) ' + JSON.stringify(v));
  if (plan.shown) assert.equal(v.rightInBox, true, name + ': 큰 화면에서는 장면 이름표를 누른 뒤에도 방향 단추가 보임');
  await shot('wild-hint-' + plan.key + '-1-read.jpg');

  // 기다리는 아이: 나이마다 가장 센 자동 도움까지 (11~13세 30초 2단계 금빛, 14~19세 25초 1단계)
  if (tier === 1) {
    await p.clock.runFor(16000);
    await p.waitForTimeout(150);
    v = await look();
    assert.deepEqual(v.glow, [], name + ': 15초 1단계에는 금빛 없음');
    assert.equal(v.top, before, name + ': 15초 1단계에는 화면이 움직이지 않음 (2단계 금빛과 함께 올린다) ' + before + ' → ' + v.top);
    await p.clock.runFor(15000);
  } else await p.clock.runFor(26000);
  await p.waitForTimeout(250);
  v = await look();
  if (plan.glow) {
    assert.deepEqual(v.glow, [plan.glow], name + ': 30초 뒤 금빛은 ' + plan.glow + ' 하나 ' + JSON.stringify(v.glow));
    assert.deepEqual(v.litInBox, [true], name + ': 금빛 단추가 스크롤 상자 안에 다 보임 (전에는 가려진 채) ' + JSON.stringify(v));
  } else assert.deepEqual([v.glow, v.ring], [[], []], name + ': 14~19세 25초 1단계에는 금빛·테 없음 (전과 같음)');
  const needInBox = plan.need === 'right' ? v.rightInBox : v.roleInBox;
  assert.equal(needInBox, true, name + ': 할 일 단추(' + (plan.need === 'right' ? '오른쪽 한 칸' : '최온') + ')가 스크롤 상자 안에 다 보임 (전에는 가려진 채) ' + JSON.stringify(v));
  if (plan.shown) assert.equal(v.top, before, name + ': 이미 보이면 화면은 움직이지 않음 ' + before + ' → ' + v.top);
  await shot('wild-hint-' + plan.key + '-2-shown.jpg');

  if (plan.need === 'right') {
    for (let k = 0; k < 4 && v.pos !== 2; k++) { await btn('오른쪽 한 칸').tap(); await p.waitForTimeout(150); v = await look(); }
    assert.equal(v.pos, 2, name + ': 보이게 된 방향 단추로 들판 관찰점에 닿음');
    assert.match(v.status, /들판 관찰점에 도착했어요/, name + ': 도착 안내');
  } else {
    await p.locator('.wf-role').first().tap();
    await p.waitForTimeout(150);
    v = await look();
    assert.equal(v.actor, 0, name + ': 보이게 된 최온을 부름');
    assert.equal(v.status, '도구를 쓸 준비가 됐어요.', name + ': 도구 준비 안내');
  }
  assert.equal(v.panel, true, name + ': 최온의 장비 창이 열림');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const plans = [
    {name:'11~13세 안식일 375×667 최온을 부르고 떨어져 기다리는 아이', key:'t1-way-375', tier:1, size:{width:375, height:667},
      start:{actor:0, pos:0}, hidden:'right', need:'right', glow:'오른쪽 한 칸', shots:true},
    {name:'11~13세 안식일 375×667 온우를 부르고 기다리는 아이', key:'t1-role-375', tier:1, size:{width:375, height:667},
      start:{actor:2, pos:2}, hidden:'role', need:'role', glow:'최온 · 10세', shots:true},
    {name:'11~13세 안식일 390×844 최온을 부르고 떨어져 기다리는 아이', key:'t1-way-390', tier:1, size:{width:390, height:844},
      start:{actor:0, pos:0}, shown:true, need:'right', glow:'오른쪽 한 칸'},
    {name:'14~19세 안식일 360×740 최온을 부르고 떨어져 기다리는 아이', key:'t2-way-360', tier:2, size:{width:360, height:740},
      start:{actor:0, pos:0}, hidden:'right', need:'right', shots:true},
    {name:'14~19세 안식일 360×740 온우를 부르고 기다리는 아이', key:'t2-role-360', tier:2, size:{width:360, height:740},
      start:{actor:2, pos:2}, hidden:'role', need:'role'},
    {name:'8~10세 안식일 360×740 기다리는 아이', key:'t0-360', tier:0, size:{width:360, height:740},
      start:{actor:0, pos:0}, young:true}
  ];
  try {
    const origin = await gameOrigin(browser);
    for (const plan of plans) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 안식일 11세 이상 가장 센 자동 도움 때 가려진 할 일 단추를 보이게 (고침 93) · ' + plans.length + '건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
