// 크리스마스 최종판 (12-18, 고침 79) · 출 15~16 광야 답사 (11세 이상): 앞 친구의 일을 마친 자리가 다음 친구의 자리이기도 하면
// (최온 → 휴), 걸어서 그 자리에 닿았을 때처럼 '휴를 불러 봐요.'와 '휴 · 13세' 단추의 테를 보인다.
// 새 문구 없음 (걸어서 자리에 닿을 때 쓰던 '…를 불러 봐요.'를 같은 자리에서 차례가 바뀔 때도 쓴다).
// 아이 흉내 91·93판 (11~13세, 원정 길, 고침 78 판)에서 찾음: 최온의 '접사 렌즈로 살펴보기'를 누른 뒤 휴 차례가 되어도 알림이 없어,
// 봇은 이미 선 자리 표시를 세 번 누르고 (아무 일 없음) 옆 칸으로 걸어 나갔다가 돌아와서야 ('불러 봐요' 테가 그때 뜸) 휴를 불렀다.
// 마라·엘림·만나에서 저마다 약 10초. 여섯째 날과 일곱째 날 단계에서는 오른쪽 끝까지 걸어 나갔다.
// 1) 11~13세 원정 길 390×844 (마라): 최온 일을 마친 그때 휴 단추에 테, '휴를 불러 봐요.', 휴 단추가 화면 안. 금빛·도움 테는 없음.
//    휴를 부르면 테를 거둔다. 휴 일을 마치면 온우 자리는 다른 곳이라 알림이 없다 (전과 같음).
//    그 자리에 걸어 닿으면 전처럼 '온우를 불러 봐요.'와 온우 단추의 테.
// 2) 14~19세 바로 들어간 마라 360×740: 최온 일을 마친 그때 1)과 같은 알림, 휴 단추가 화면 안.
// 3) 11~13세 바로 들어간 엘림 390×844: 최온 일을 마친 그때 1)과 같은 알림.
// 4) 8~10세 바로 들어간 마라 390×844: 전과 같음 (동료 호출 단추가 없고 '불러 봐요' 알림도 없음, 두 친구 몫은 저절로 채워짐).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-call-next');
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
  // 부를 친구 테(wf-called)·금빛(wf-glow)·도움 테(wf-ring)가 어디에 있는가, 테 두른 친구 단추가 화면 안인가, 안내 글, 저장된 차례·자리
  const look = () => p.evaluate(() => {
    const text = e => (e.textContent || '').trim().replace(/\s+/g, ' ');
    const inView = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    const called = [...document.querySelectorAll('.wf-called')];
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    return {
      called: called.map(text), calledInView: called.length ? called.every(inView) : null,
      glow: [...document.querySelectorAll('.wf-glow')].map(text), ring: [...document.querySelectorAll('.wf-ring')].map(text),
      roles: [...document.querySelectorAll('.wf-role')].filter(e => e.getClientRects().length).length,
      status: (document.querySelector('.wf-status')?.textContent || '').trim().replace(/\s+/g, ' '),
      panel: !!document.querySelector('.wf-tool:not([hidden])'),
      phase: stop.phase, pos: stop.pos, actor: w.actor
    };
  });

  if (via === 'road') {
    // 원정 길: 열 재앙과 홍해를 마친 저장으로 수르 광야에 들어가 금빛을 따라 마라에 닿는다 (봇 91·93판과 같은 길).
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
    // 바로 들어감: 나이만 정한 새 기록으로 그 답사 장소를 연다.
    await p.goto(origin + '/index.html#home');
    await p.evaluate(t => {
      const tier = BO.content.tiers[t], app = BO.app2d;
      app.state.tier = tier.id; app.state.char = tier.char; delete app.state.wilderness; app.save();
    }, tier);
    await p.goto('about:blank'); await p.goto(origin + '/index.html#' + plan.stage);
  }
  await p.locator('.wf-heading h1').waitFor();
  const first = (await pin.innerText()).trim();
  await pin.tap();
  let v = await look();
  const spot = v.pos;

  if (tier === 0) {
    // 8~10세: 전과 같음. 동료 호출 단추가 없고, 최온 일을 마치면 두 친구 몫이 저절로 채워진다.
    assert.equal(v.roles, 0, name + ': 동료 호출 단추 없음');
    await btn('접사 렌즈로 살펴보기').tap();
    await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 3; });
    v = await look();
    assert.deepEqual(v.called, [], name + ': 부를 친구 테 없음 (전과 같음)');
    assert.equal(/불러 봐요/.test(v.status), false, name + ': \'불러 봐요\' 알림 없음 (전과 같음)');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  // 걸어서 닿으면 전처럼 이 자리에서 일할 친구(최온)를 불러 보라고 한다.
  assert.deepEqual(v.called, ['최온 · 10세'], name + ': ' + first + '에 걸어 닿으면 최온 단추에 테 (전과 같음)');
  assert.match(v.status, /최온을 불러 봐요\.$/, name + ': 걸어 닿으면 \'최온을 불러 봐요.\' (전과 같음)');
  await role('최온 · 10세').tap();
  v = await look();
  assert.deepEqual(v.called, [], name + ': 최온을 부르면 테를 거둠');
  await btn('접사 렌즈로 살펴보기').tap();
  await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 1; });
  await p.waitForTimeout(150);
  v = await look();
  assert.equal(v.pos, spot, name + ': 휴 차례도 같은 자리');
  assert.equal(v.panel, false, name + ': 휴를 부르기 전에는 장비 창이 닫혀 있음');
  assert.deepEqual(v.called, ['휴 · 13세'], name + ': 최온 일을 마친 그때 휴 단추에 테 (전에는 없음)');
  assert.equal(v.status, '휴를 불러 봐요.', name + ': 최온 일을 마친 그때 \'휴를 불러 봐요.\' (전에는 빈 글)');
  assert.equal(v.calledInView, true, name + ': 테 두른 휴 단추가 화면 안');
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 금빛·도움 테는 없음 (도움은 기다린 뒤나 헛누름 뒤에만)');
  await shot('wild-call-' + plan.key + '-1-hu.jpg');
  if (plan.short) { assert.deepEqual(errors, [], name + ': 페이지 오류'); await ctx.close(); console.log(name + ' 통과'); return; }

  await role('휴 · 13세').tap();
  await p.locator('.wf-adjust').waitFor();
  v = await look();
  assert.deepEqual(v.called, [], name + ': 휴를 부르면 테를 거둠');
  assert.equal(v.panel, true, name + ': 휴를 부르면 장비 창');
  // 기준 눈금으로 맞춘다 (자판 Home = 왼쪽 끝, End = 오른쪽 끝).
  const aim = await p.evaluate(() => { const w = BO.app2d.state.wilderness; return BO.wildField.stages[w.index].aim; });
  await p.locator('.wf-adjust input[type=range]').focus();
  await p.keyboard.press(aim === 0 ? 'Home' : 'End');
  await btn('장비 고정').tap();
  await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 2; });
  await p.waitForTimeout(150);
  v = await look();
  assert.deepEqual(v.called, [], name + ': 온우 자리는 다른 곳이라 테 없음 (전과 같음)');
  assert.equal(/불러 봐요/.test(v.status), false, name + ': 온우 자리는 다른 곳이라 \'불러 봐요\' 없음 (전과 같음)');
  await pin.tap();
  v = await look();
  assert.notEqual(v.pos, spot, name + ': 온우 자리로 걸음');
  assert.deepEqual(v.called, ['온우 · 16세'], name + ': 걸어 닿으면 온우 단추에 테 (전과 같음)');
  assert.match(v.status, /온우를 불러 봐요\.$/, name + ': 걸어 닿으면 \'온우를 불러 봐요.\' (전과 같음)');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 원정 길 390 마라', key:'t1-road-390', tier:1, size:{width:390, height:844}, via:'road', shots:true},
      {name:'14~19세 바로 들어간 마라 360', key:'t2-marah-360', tier:2, size:{width:360, height:740}, via:'direct', stage:'marah', shots:true},
      {name:'11~13세 바로 들어간 엘림 390', key:'t1-elim-390', tier:1, size:{width:390, height:844}, via:'direct', stage:'elim', short:true, shots:true},
      {name:'8~10세 바로 들어간 마라 390', key:'t0-marah-390', tier:0, size:{width:390, height:844}, via:'direct', stage:'marah'}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 11세 이상 앞 친구 일을 마친 자리가 다음 친구 자리이면 \'…를 불러 봐요\'와 부를 친구 테 (고침 79) · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
