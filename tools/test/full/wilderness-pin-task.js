// 크리스마스 최종판 (12-18, 고침 78) · 출 15 광야 '마라의 물가' (11세 이상): 이미 선 자리의 표시를 누르면 창 속 할 일을 가리키고,
// 풍경에서 두 곳을 다 찾은 그때 고를 이름표가 화면 아래에 가려져 있으면 보이게 올린다. 새 문구 없음.
// 아이 흉내 90판 (11~13세, 원정 길, 고침 77 판)에서 찾음:
// - 휴 차례에서 밀대를 맞춘 뒤 봇은 '장비 고정' 대신 풍경의 자리 표시 '물가의 좁은 홈'을 세 번 눌렀다. 이미 선 자리라 아무 일도 없었다.
// - 온우 차례에서 두 곳을 다 찾자 안내 글은 "수첩에 붙일 이름표를 골라 보세요."인데 이름표 단추 둘은 390×844 화면 아래에 있었다.
//   화면에 보이는 진한 단추는 자리 표시 '파문 관찰대'(누르면 아무 일 없음)와 관찰경 세 칸뿐이라 봇은 2분 넘게 그 사이를 맴돌았다.
// 1) 11~13세 원정 길 390×844: 처음 모습은 그대로 (금빛·테 없음). 휴 차례에서 자리 표시를 누르면 밀대에 테·화면 안,
//    밀대를 맞추면 테가 '장비 고정'으로 옮겨 가고, 누르면 테를 거둔다. 온우 차례: 자리 표시는 아직 먼 곳이면 전처럼 그리로 걷는다.
//    두 곳을 다 찾은 그때 이름표 둘이 화면 안 (금빛·테는 없음). 화면 위로 올려 자리 표시를 누르면 이름표 묶음에 테·화면 안.
// 2) 14~19세 바로 들어간 마라 360×740: 자리 표시를 누르지 않고 차례대로 하면, 두 곳을 다 찾은 그때 이름표 둘이 화면 안.
// 3) 11~13세 바로 들어간 마라 390×844: 최온 차례에서 자리 표시를 누르면 '접사 렌즈로 살펴보기'에 테. 다음 차례로 넘어가면 테를 거둔다.
// 4) 11~13세 바로 들어간 마라 390×844: 장비 창이 닫힌 동안 (다른 친구를 부름) 자리 표시를 눌러도 전과 같이 아무 일 없음.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-pin-task');
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function play(browser, origin, plan) {
  const {name, tier, size, via} = plan;
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const role = label => p.locator('.wf-role', {hasText:label});
  const pin = p.locator('.wf-pin');
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 금빛(wf-glow)·테(wf-ring)가 어디에 있는가, 할 일 단추가 화면 안인가, 저장된 차례·자리
  const look = () => p.evaluate(() => {
    const name = e => e.classList.contains('wf-adjust') ? '밀대' : e.classList.contains('wf-tags') ? '이름표' :
      e.classList.contains('wf-pin') ? '자리 표시' : e.classList.contains('wf-landmark') ? e.getAttribute('aria-label') :
      (e.textContent || '').trim().replace(/\s+/g, ' ');
    const inView = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    const tool = label => [...document.querySelectorAll('.wf-tool button')].find(b => b.textContent.trim() === label);
    const tags = [...document.querySelectorAll('.wf-tags:not([hidden]) button')];
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    return {
      glow: [...document.querySelectorAll('.wf-glow')].map(name),
      ring: [...document.querySelectorAll('.wf-ring')].map(name),
      fixInView: inView(tool('장비 고정')), lensInView: inView(tool('접사 렌즈로 살펴보기')),
      dialInView: inView(document.querySelector('.wf-adjust input')),
      tags: tags.length, tagsInView: tags.length ? tags.every(inView) : null,
      scrollY: Math.round(scrollY), status: (document.querySelector('.wf-status')?.textContent || '').trim(),
      phase: stop.phase, pos: stop.pos, actor: w.actor, mapped: stop.mapped
    };
  });
  // 아이 손가락처럼 바늘을 잡아 끝까지 끈다 (왼쪽 끝 = '낮게').
  async function dragLow() {
    const dial = p.locator('.wf-adjust input[type=range]');
    await dial.evaluate(e => { const r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({block:'nearest'}); });
    const box = await dial.boundingBox();
    const y = box.y + box.height / 2, from = box.x + box.width / 2, to = box.x + 2;
    await p.mouse.move(from, y); await p.mouse.down();
    for (let k = 1; k <= 6; k++) await p.mouse.move(from + (to - from) * k / 6, y);
    await p.mouse.up();
    await p.waitForTimeout(150);
  }
  // 아이가 풍경을 보려고 화면 맨 위로 올린 뒤 풍경의 자리 표시를 누른다.
  async function tapPinFromTop() {
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(100);
    await pin.tap();
    await p.waitForTimeout(150);
  }

  if (via === 'road') {
    // 원정 길: 열 재앙과 홍해를 마친 저장으로 수르 광야에 들어가 금빛을 따라 마라에 닿는다 (봇 90판과 같은 길).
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
    assert.equal((await pin.innerText()).trim(), '그늘막', name + ': 먼저 그늘막');
    await pin.tap();
    await btn('그늘막에서 쉬어 가기').tap();
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto('about:blank'); await p.goto(origin + '/index.html#marah');
  }
  await p.locator('.wf-pin', {hasText:'물가의 좁은 홈'}).waitFor();
  await pin.tap();
  let v = await look();
  const spot = v.pos;

  if (plan.closed) {
    // 장비 창이 닫힌 동안: 이 자리에서 일할 친구(최온)가 아니라 온우를 불렀다. 자리 표시를 눌러도 전처럼 아무 일 없음.
    await role('온우 · 16세').tap();
    v = await look();
    assert.equal(await p.locator('.wf-tool').isHidden(), true, name + ': 다른 친구를 부르면 장비 창이 닫혀 있음');
    const before = {ring:v.ring, glow:v.glow, pos:v.pos, phase:v.phase};
    await tapPinFromTop();
    v = await look();
    assert.deepEqual({ring:v.ring, glow:v.glow, pos:v.pos, phase:v.phase}, before, name + ': 창이 닫힌 동안 자리 표시를 눌러도 전과 같음');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  await role('최온 · 10세').tap();
  if (plan.lens) {
    // 최온 차례: 창이 열린 채 자리 표시를 누르면 '접사 렌즈로 살펴보기'에 테, 화면 안
    v = await look();
    assert.deepEqual([v.glow, v.ring], [[], []], name + ': 최온 차례 처음에는 금빛·테 없음');
    await tapPinFromTop();
    v = await look();
    assert.deepEqual(v.ring, ['접사 렌즈로 살펴보기'], name + ': 최온 차례에 자리 표시를 누르면 테는 \'접사 렌즈로 살펴보기\'');
    assert.equal(v.lensInView, true, name + ': \'접사 렌즈로 살펴보기\'가 화면 안');
    assert.equal(v.pos, spot, name + ': 자리는 그대로');
    await shot('wild-pin-' + plan.key + '-0-lens.jpg');
  }
  await btn('접사 렌즈로 살펴보기').tap();
  await role('휴 · 13세').tap();
  await p.locator('.wf-adjust').waitFor();
  v = await look();
  assert.equal(v.phase, 1, name + ': 휴 차례');
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 휴 차례 처음에는 금빛·테 없음 (처음 모습 그대로)');

  if (plan.dialPin) {
    // 휴 차례: 자리 표시를 누르면 밀대에 테, 밀대가 화면 안
    await tapPinFromTop();
    v = await look();
    assert.deepEqual(v.ring, ['밀대'], name + ': 휴 차례에 자리 표시를 누르면 테는 밀대 (전에는 아무 일 없음)');
    assert.equal(v.dialInView, true, name + ': 밀대가 화면 안');
    assert.equal(v.pos, spot, name + ': 자리는 그대로');
    await shot('wild-pin-' + plan.key + '-1-dial.jpg');
    await dragLow();
    v = await look();
    assert.equal(v.fixInView, true, name + ': 눈금을 맞춘 뒤 \'장비 고정\'이 화면 안');
    assert.deepEqual(v.ring, ['장비 고정'], name + ': 눈금을 맞추면 테가 \'장비 고정\'으로');
    await shot('wild-pin-' + plan.key + '-2-fix.jpg');
  } else await dragLow();
  await btn('장비 고정').tap();
  await p.locator('.wf-tags').waitFor({state:'attached'});
  v = await look();
  assert.equal(v.phase, 2, name + ': 온우 차례로 넘어감');
  assert.deepEqual(v.ring, [], name + ': 다음 차례로 넘어가면 테를 거둠');

  // 온우 차례: 아직 먼 자리 표시는 전처럼 그리로 걷는다.
  await tapPinFromTop();
  v = await look();
  assert.notEqual(v.pos, spot, name + ': 먼 자리 표시를 누르면 그리로 걸음 (전과 같음)');
  await role('온우 · 16세').tap();
  await p.getByRole('button', {name:'물가에 선 사람들 관찰'}).tap();
  await p.getByRole('button', {name:'물결 속 나무 관찰'}).tap();
  await p.locator('.wf-tags:not([hidden])').waitFor();
  await p.waitForTimeout(150);
  v = await look();
  assert.equal(v.tags, 2, name + ': 이름표 둘');
  assert.equal(v.tagsInView, true, name + ': 두 곳을 다 찾은 그때 이름표 둘이 화면 안 (전에는 화면 아래)');
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 이름표에 금빛·테 없음 (도움은 기다린 뒤나 헛누름 뒤에만)');
  await shot('wild-pin-' + plan.key + '-3-tags.jpg');

  if (plan.tagPin) {
    // 풍경을 보려고 맨 위로 올린 뒤 자리 표시를 누르면 이름표 묶음에 테, 화면 안
    await tapPinFromTop();
    v = await look();
    assert.deepEqual(v.ring, ['이름표'], name + ': 이름표를 고를 때 자리 표시를 누르면 테는 이름표 묶음');
    assert.equal(v.tagsInView, true, name + ': 이름표 둘이 다시 화면 안');
    await shot('wild-pin-' + plan.key + '-4-tagpin.jpg');
  }
  await btn('물에 번지는 파문').tap();
  await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 3; });
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 원정 길 390 자리 표시를 누르는 아이', key:'t1-road-390', tier:1, size:{width:390, height:844}, via:'road', dialPin:true, tagPin:true, shots:true},
      {name:'14~19세 바로 들어간 마라 360 두 곳을 다 찾은 청소년', key:'t2-360', tier:2, size:{width:360, height:740}, via:'direct', shots:true},
      {name:'11~13세 바로 들어간 마라 390 최온 차례에 자리 표시를 누르는 아이', key:'t1-lens-390', tier:1, size:{width:390, height:844}, via:'direct', lens:true, shots:true},
      {name:'11~13세 바로 들어간 마라 390 창이 닫힌 동안 자리 표시', key:'t1-closed-390', tier:1, size:{width:390, height:844}, via:'direct', closed:true}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 마라 11세 이상 이미 선 자리 표시를 누르면 창 속 할 일에 테, 두 곳을 다 찾으면 이름표가 화면 안 (고침 78) · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
