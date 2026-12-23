// 크리스마스 최종판 (12-18, 고침 77) · 출 15 광야 '마라의 물가' (11세 이상): 맡은 친구를 불러 장비 창이 열린 뒤에는
// 도움 2단계 금빛과 3단계 테가 창 속 할 일을 가리킨다. 새 문구 없음.
// 아이 흉내 88판 (11~13세, 원정 길)에서 찾음: 그늘막에서 쉬고 '물가의 좁은 홈'에서 최온 차례를 마친 뒤 휴를 불렀다.
// 할 일은 밀대를 '기준 눈금 · 낮게'에 맞추고 '장비 고정'을 누르는 것인데, 도움 2단계 금빛은 이미 누른 '휴 · 13세' 단추,
// 3단계 테는 이미 서 있는 자리 표시('물가의 좁은 홈')에 갔다. '장비 고정'은 390×844 원정 길 화면에서 화면 아래에 가려져 있다.
// 봇은 '휴'·자리 표시·동료 단추만 4분 넘게 눌렀다.
// 1) 11~13세 원정 길 390×844 (묻는 아이): 처음 모습은 그대로 (금빛·테 없음, '장비 고정'은 화면 아래).
//    '동료에게 묻기' 두 번이면 금빛은 밀대 하나 ('휴' 단추 아님), 세 번째에 테도 밀대 (자리 표시 아님).
//    밀대를 '낮게'로 끌어 손을 떼면 '장비 고정'이 화면 안에 들어오고 금빛·테가 '장비 고정'으로 옮겨 간다. 누르면 온우 차례.
// 2) 11~13세 원정 길 390×844 (먼저 누르는 아이): 눈금을 맞추지 않고 '장비 고정'을 누르면 안내 글이 화면 안에 있고 밀대에 테.
//    밀대를 움직이면 테를 거둔다. '낮게'로 맞추면 '장비 고정'이 화면 안, 눌러서 온우 차례.
// 3) 14~19세 바로 들어간 마라 360×740 (묻는 청소년): 휴 차례는 1)과 같다. 온우 차례에서 표시를 찾는 동안 묻기 세 번이면
//    테는 찾을 표시 (전과 같음), '온우' 단추는 금빛이 아니다. 이름표를 고를 때 묻기 세 번이면 금빛·테는 이름표 묶음 (자리 표시 아님).
// 4) 11~13세 바로 들어간 마라 360×740 (기다리는 아이): 시계를 30초 돌리면 금빛은 밀대, 45초면 테도 밀대.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-task-hint');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function play(browser, origin, plan) {
  const {name, tier, size, via} = plan;
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  if (plan.clock) await p.clock.install();
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const role = label => p.locator('.wf-role', {hasText:label});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 지금 금빛(wf-glow)과 테(wf-ring)가 어디에 있는가, '장비 고정'과 안내 글이 화면 안인가, 저장된 차례와 눈금
  const look = () => p.evaluate(() => {
    const name = e => e.classList.contains('wf-adjust') ? '밀대' : e.classList.contains('wf-tags') ? '이름표' :
      e.classList.contains('wf-pin') ? '자리 표시' : e.classList.contains('wf-landmark') ? e.getAttribute('aria-label') :
      (e.textContent || '').trim().replace(/\s+/g, ' ');
    const inView = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    const fix = [...document.querySelectorAll('.wf-tool button')].find(b => b.textContent.trim() === '장비 고정');
    const status = document.querySelector('.wf-status');
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    return {
      glow: [...document.querySelectorAll('.wf-glow')].map(name),
      ring: [...document.querySelectorAll('.wf-ring')].map(name),
      fixInView: inView(fix), status: status ? status.textContent.trim() : '', statusInView: inView(status),
      dialInView: inView(document.querySelector('.wf-adjust input')),
      phase: stop.phase, dial: stop.dial, actor: w.actor
    };
  });
  async function ask(times) { for (let k = 0; k < times; k++) await btn('동료에게 묻기').tap(); }
  // 아이 손가락처럼 바늘을 잡아 끝까지 끈다 (왼쪽 끝 = '낮게', 오른쪽 끝 = '높게').
  async function drag(toLeft) {
    const dial = p.locator('.wf-adjust input[type=range]');
    // 밀대가 화면 밖이면 아이처럼 밀대가 보일 만큼만 화면을 옮긴다.
    await dial.evaluate(e => { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({block:'nearest'}); });
    const box = await dial.boundingBox();
    const y = box.y + box.height / 2, from = box.x + box.width / 2, to = toLeft ? box.x + 2 : box.x + box.width - 2;
    await p.mouse.move(from, y); await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(from + (to - from) * k / 6, y);
    await p.mouse.up();
    await p.waitForTimeout(150);
  }

  if (via === 'road') {
    // 원정 길: 열 재앙과 홍해를 마친 저장으로 수르 광야에 들어가 금빛을 따라 마라에 닿는다 (봇 88판과 같은 길).
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, tier}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const slot = {done, note:{}, at:'passover', departed:true, road:{done:{sea:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier, sound:false, slots:{[tier]:slot}}));
      const t = BO.content.tiers[tier];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, tier});
    await p.reload();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.locator('#road-gate-go').tap();
    await p.waitForURL(/expedition\.html#desert-campaign$/);
    const act = p.locator('#rd-act'), plan2 = p.locator('.rd-plan-button');
    await act.waitFor();
    await act.tap();
    await p.waitForFunction(() => /볕이 든 자리|그늘에 서 있다/.test(document.querySelector('#rd-toast').textContent));
    await plan2.tap();
    await p.locator('.rd-plan button.rd-follow').tap();
    await p.waitForFunction(() => document.querySelector('#rd-act').textContent === '물가에 닿기', null, {timeout:15000});
    await act.tap();
    await p.locator('#rd-dialog').getByRole('heading', {name:'마라의 물가가 보인다'}).waitFor();
    await btn('마라의 물가로').tap();
    await p.getByRole('heading', {name:'마라의 물가', level:1}).waitFor();
    // 볕길로 와서 지친 세 친구는 먼저 그늘막에서 쉰다.
    assert.equal((await p.locator('.wf-pin').innerText()).trim(), '그늘막', name + ': 먼저 그늘막');
    await p.locator('.wf-pin').tap();
    await btn('그늘막에서 쉬어 가기').tap();
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto('about:blank'); await p.goto(origin + '/index.html#marah');
  }
  await p.locator('.wf-pin', {hasText:'물가의 좁은 홈'}).waitFor();
  await p.locator('.wf-pin').tap();
  await role('최온 · 10세').tap();
  await btn('접사 렌즈로 살펴보기').tap();
  await role('휴 · 13세').tap();
  await p.locator('.wf-adjust').waitFor();
  let v = await look();
  assert.equal(v.phase, 1, name + ': 휴 차례');
  assert.equal(v.actor, 1, name + ': 휴를 부름');
  // 처음 모습은 그대로: 금빛·테 없음
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 처음에는 금빛·테 없음');
  if (plan.below) assert.equal(v.fixInView, false, name + ': 처음에는 \'장비 고정\'이 화면 아래 (봇이 본 화면)');
  await shot('wild-task-' + plan.key + '-1-first.jpg');

  if (plan.clock) {
    // 기다리는 아이: 30초 뒤 2단계, 45초 뒤 3단계
    await p.clock.runFor(31000);
    v = await look();
    assert.deepEqual(v.glow, ['밀대'], name + ': 30초 뒤 금빛은 밀대 하나 (이미 누른 \'휴\' 단추 아님)');
    await p.clock.runFor(15000);
    v = await look();
    assert.deepEqual(v.ring, ['밀대'], name + ': 45초 뒤 테는 밀대 하나 (이미 선 자리 표시 아님)');
    assert.deepEqual(v.glow, ['밀대'], name + ': 45초 뒤 금빛도 밀대');
    assert.equal(v.dialInView, true, name + ': 밀대가 화면 안');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  if (plan.press) {
    // 먼저 누르는 아이: 화면을 '장비 고정'이 아래 끝에 보일 만큼만 내려, 눈금을 맞추지 않고 누른다.
    await btn('장비 고정').evaluate(b => b.scrollIntoView({block:'end'}));
    await btn('장비 고정').tap();
    v = await look();
    assert.equal(v.status, '기준 눈금은 낮게예요. 다시 맞춰 보세요.', name + ': 안내 글 그대로');
    assert.equal(v.statusInView, true, name + ': 안내 글이 화면 안');
    assert.deepEqual(v.ring, ['밀대'], name + ': 틀린 \'장비 고정\' 뒤 밀대에 테');
    assert.equal(v.phase, 1, name + ': 아직 휴 차례');
    await shot('wild-task-' + plan.key + '-2-missed.jpg');
    await drag(false);
    v = await look();
    assert.equal(v.dial, 2, name + ': 밀대를 높게로');
    assert.deepEqual(v.ring, [], name + ': 밀대를 움직이면 테를 거둔다');
  } else {
    // 묻는 아이: 두 번이면 2단계, 세 번이면 3단계
    await ask(2);
    v = await look();
    assert.deepEqual(v.glow, ['밀대'], name + ': 묻기 두 번 뒤 금빛은 밀대 하나 (이미 누른 \'휴\' 단추 아님)');
    assert(v.ring.every(x => x === '밀대'), name + ': 자리 표시에 테 없음 ' + JSON.stringify(v.ring));
    await shot('wild-task-' + plan.key + '-2-ask2.jpg');
    await ask(1);
    v = await look();
    assert.deepEqual(v.ring, ['밀대'], name + ': 묻기 세 번 뒤 테는 밀대 하나 (이미 선 자리 표시 아님)');
    assert.deepEqual(v.glow, ['밀대'], name + ': 묻기 세 번 뒤 금빛도 밀대');
    assert.equal(v.dialInView, true, name + ': 밀대가 화면 안');
  }
  // 밀대를 '낮게'로 끌어 손을 떼면 '장비 고정'이 화면 안
  await drag(true);
  v = await look();
  assert.equal(v.dial, 0, name + ': 밀대를 낮게로');
  assert.equal(v.fixInView, true, name + ': 눈금을 맞춘 뒤 \'장비 고정\'이 화면 안');
  if (!plan.press) {
    assert.deepEqual(v.glow, ['장비 고정'], name + ': 눈금을 맞춘 뒤 금빛은 \'장비 고정\'');
    assert.deepEqual(v.ring, ['장비 고정'], name + ': 눈금을 맞춘 뒤 테도 \'장비 고정\'');
  } else assert.deepEqual(v.ring, [], name + ': 맞춘 뒤 테 없음 (도움을 기다리지 않았다)');
  await shot('wild-task-' + plan.key + '-3-aimed.jpg');
  await btn('장비 고정').tap();
  await p.locator('.wf-tags').waitFor({state:'attached'});
  v = await look();
  assert.equal(v.phase, 2, name + ': 온우 차례로 넘어감');

  if (plan.tags) {
    await p.locator('.wf-pin', {hasText:'파문 관찰대'}).tap();
    await role('온우 · 16세').tap();
    // 표시를 찾는 동안: 테는 찾을 표시 (전과 같음), '온우' 단추는 금빛 아님
    await ask(3);
    v = await look();
    assert.deepEqual(v.ring, ['물가에 선 사람들 관찰'], name + ': 표시를 찾는 동안 테는 찾을 표시');
    assert.deepEqual(v.glow, [], name + ': 이미 부른 \'온우\' 단추는 금빛 아님');
    await p.getByRole('button', {name:'물가에 선 사람들 관찰'}).tap();
    await p.getByRole('button', {name:'물결 속 나무 관찰'}).tap();
    await p.locator('.wf-tags:not([hidden])').waitFor();
    v = await look();
    assert.deepEqual([v.glow, v.ring], [[], []], name + ': 이름표를 고를 때 처음에는 금빛·테 없음');
    await ask(3);
    v = await look();
    assert.deepEqual(v.ring, ['이름표'], name + ': 이름표를 고를 때 묻기 세 번 뒤 테는 이름표 묶음 (자리 표시 아님)');
    assert.deepEqual(v.glow, ['이름표'], name + ': 금빛도 이름표 묶음 (\'온우\' 단추 아님)');
    await shot('wild-task-' + plan.key + '-4-tags.jpg');
    await btn('물에 번지는 파문').tap();
    await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 3; });
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 원정 길 390 묻는 아이', key:'t1-road-390', tier:1, size:{width:390, height:844}, via:'road', below:true, shots:true},
      {name:'11~13세 원정 길 390 먼저 누르는 아이', key:'t1-press-390', tier:1, size:{width:390, height:844}, via:'road', below:true, press:true, shots:true},
      {name:'14~19세 바로 들어간 마라 360 묻는 청소년', key:'t2-360', tier:2, size:{width:360, height:740}, via:'direct', below:true, tags:true, shots:true},
      {name:'11~13세 바로 들어간 마라 360 기다리는 아이', key:'t1-clock-360', tier:1, size:{width:360, height:740}, via:'direct', clock:true}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 마라 11세 이상 장비 창이 열린 뒤 도움이 창 속 할 일을 가리킴 (고침 77) · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
