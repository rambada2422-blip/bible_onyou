// 크리스마스 최종판 (12-18, 고침 80) · 출 15~16 광야 답사 (11세 이상): 맡은 친구를 이미 불렀는데 자리에서 떨어져 있으면
// 2단계 금빛을 이미 누른 친구 단추 대신 자리 쪽 방향 단추 하나 ('왼쪽 한 칸'/'오른쪽 한 칸')에 둔다. 3단계 테는 전처럼 자리 표시에.
// 이미 선 자리의 표시는 눌러도 아무 일이 없으므로, 그 자리에 선 동안은 자리 표시에 테를 두르지 않는다 (부를 친구 단추의 금빛은 그대로).
// 새 문구 없음 (금빛과 테가 놓이는 단추만 바뀐다).
// 아이 흉내 93판 (11~13세, 원정 길, 고침 78 판)에서 찾음: '여섯째 날과 일곱째 날'에서 최온 일을 마친 뒤 오른쪽 끝까지 걸어 나간 봇이
// '동료에게 묻기'로 금빛이 된 휴를 불렀는데, 휴를 부른 뒤에도 휴 단추에 금빛이 남아 ('먼저 들판 관찰점에 가 보세요.') 그 단추만 거듭 누르다
// 원정 화면으로 나갔다 (529.6~566초, 그 단계를 끝내지 못함).
// 1) 11~13세 바로 들어간 마라 390×844: 최온 일을 마친 뒤 두 칸 걸어 나가 묻기 두 번 → 금빛은 부를 휴 (전과 같음).
//    휴를 부르면 금빛이 '왼쪽 한 칸'으로 (전에는 휴 단추에 남음). 묻기 한 번 더 → 테는 자리 표시. 한 칸 걸어도 금빛은 '왼쪽 한 칸'.
//    자리에 닿으면 장비 창이 열리고 방향 단추의 금빛과 자리 표시의 테를 거둔다.
// 2) 14~19세 바로 들어간 엘림 360×740: 자리에 걸어 닿은 뒤 최온을 부르기 전 묻기 세 번 → 금빛은 최온 단추, 자리 표시에 테 없음 (전에는 테).
//    최온을 부른 뒤 한 칸 지나치면 금빛은 '왼쪽 한 칸'·테는 자리 표시, 돌아오면 거둔다.
// 3) 11~13세 원정 길 마라 390×844: 그늘막에서 쉬어 가야 하는 동안은 전과 같다 (금빛은 최온 단추, 테는 그늘막 표시).
// 4) 8~10세 바로 들어간 마라 390×844: 전과 같다 (기다리면 금빛 없이 자리 표시에 테, 방향 단추 없음).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-away-hint');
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
  const ask = () => btn('동료에게 묻기').tap();
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  // 금빛(wf-glow)·테(wf-ring)가 놓인 단추의 글, 금빛 단추가 화면 안인가, 안내 글, 장비 창, 저장된 차례·자리·부른 친구
  const look = () => p.evaluate(() => {
    const text = e => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    const inView = e => { const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    const glowing = [...document.querySelectorAll('.wf-glow')];
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    return {
      glow: glowing.map(text), glowInView: glowing.length ? glowing.every(inView) : null,
      ring: [...document.querySelectorAll('.wf-ring')].map(text),
      status: (document.querySelector('.wf-status')?.textContent || '').trim().replace(/\s+/g, ' '),
      panel: !!document.querySelector('.wf-tool:not([hidden])'),
      moves: [...document.querySelectorAll('button')].filter(e => ['왼쪽 한 칸', '오른쪽 한 칸', '동료에게 묻기'].includes(e.textContent.trim()) && e.getClientRects().length).length,
      phase: stop.phase, pos: stop.pos, actor: w.actor
    };
  });

  if (via === 'road') {
    // 원정 길: 열 재앙과 홍해를 마친 저장으로 수르 광야에 들어가 마라에 닿는다 (봇 91·93판과 같은 길). 지친 세 친구는 그늘막에서 먼저 쉰다.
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
    // 쉬어 가야 하는 동안 (전과 같음): 금빛은 최온 단추, 테는 그늘막 표시. 방향 단추에는 금빛 없음.
    await ask(); await ask();
    let v = await look();
    assert.deepEqual(v.glow, ['최온 · 10세'], name + ': 쉬기 전 묻기 두 번 뒤 금빛은 최온 (전과 같음)');
    await ask();
    v = await look();
    assert.deepEqual(v.ring, ['그늘막'], name + ': 쉬기 전 묻기 세 번 뒤 테는 그늘막 표시 (전과 같음)');
    await pin.tap();
    v = await look();
    assert.equal(v.pos, 0, name + ': 그늘막으로 걸음');
    assert.deepEqual(v.glow, ['최온 · 10세'], name + ': 그늘막에 닿아도 금빛은 최온 (전과 같음)');
    assert.deepEqual(v.ring, ['그늘막'], name + ': 그늘막에 닿아도 테는 그늘막 표시 (쉬는 동안은 전과 같음)');
    await btn('그늘막에서 쉬어 가기').tap();
    await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return !!w.stops[w.index].rested; });
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  // 바로 들어감: 나이만 정한 새 기록으로 그 답사 장소를 연다.
  await p.goto(origin + '/index.html#home');
  await p.evaluate(t => {
    const tier = BO.content.tiers[t], app = BO.app2d;
    app.state.tier = tier.id; app.state.char = tier.char; delete app.state.wilderness; app.save();
  }, tier);
  await p.goto('about:blank'); await p.goto(origin + '/index.html#' + plan.stage);
  await p.locator('.wf-heading h1').waitFor();
  const spotName = (await pin.innerText()).trim();
  let v = await look();

  if (tier === 0) {
    // 8~10세 (전과 같음): 방향 단추와 묻기 단추가 없다. 기다리면 3단계에서 자리 표시에 테, 금빛 단추는 없다.
    assert.equal(v.moves, 0, name + ': 방향·묻기 단추 없음');
    await p.waitForFunction(() => document.querySelectorAll('.wf-ring').length > 0, null, {timeout:45000});
    v = await look();
    assert.deepEqual(v.ring, [spotName], name + ': 기다린 뒤 테는 자리 표시 (전과 같음)');
    assert.deepEqual(v.glow, [], name + ': 금빛 단추 없음 (전과 같음)');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  const target = await p.evaluate(() => { const w = BO.app2d.state.wilderness; return BO.wildField.stages[w.index].spots[0]; });
  await pin.tap();
  v = await look();
  assert.equal(v.pos, target, name + ': 자리 표시를 눌러 ' + spotName + '에 닿음');
  assert.match(v.status, /최온을 불러 봐요\.$/, name + ': 닿으면 \'최온을 불러 봐요.\' (전과 같음)');

  if (plan.check === 'spot') {
    // 자리에 선 채 맡은 친구를 아직 안 불렀을 때: 금빛은 부를 친구, 이미 선 자리 표시에는 테 없음.
    await ask(); await ask(); await ask();
    v = await look();
    assert.deepEqual(v.glow, ['최온 · 10세'], name + ': 묻기 세 번 뒤 금빛은 부를 최온 (전과 같음)');
    assert.deepEqual(v.ring, [], name + ': 이미 선 자리 표시에는 테 없음 (전에는 테)');
    await shot('wild-away-' + plan.key + '-1-spot.jpg');
    await role('최온 · 10세').tap();
    v = await look();
    assert.equal(v.panel, true, name + ': 최온을 부르면 장비 창');
    assert.equal(v.glow.includes('최온 · 10세'), false, name + ': 부른 최온 단추의 금빛을 거둠');
    // 한 칸 지나치면 (맡은 친구는 이미 부름) 금빛은 돌아갈 쪽 '왼쪽 한 칸', 테는 자리 표시.
    await btn('오른쪽 한 칸').tap();
    v = await look();
    assert.equal(v.pos, target + 1, name + ': 한 칸 지나침');
    assert.deepEqual(v.glow, ['왼쪽 한 칸'], name + ': 지나친 뒤 금빛은 \'왼쪽 한 칸\' (전에는 최온 단추)');
    assert.deepEqual(v.ring, [spotName], name + ': 지나친 뒤 테는 자리 표시');
    assert.equal(v.glowInView, true, name + ': 금빛 \'왼쪽 한 칸\'이 화면 안');
    await shot('wild-away-' + plan.key + '-2-left.jpg');
    await btn('왼쪽 한 칸').tap();
    v = await look();
    assert.equal(v.pos, target, name + ': 자리로 돌아옴');
    assert.equal(v.panel, true, name + ': 돌아오면 장비 창');
    assert.equal(v.glow.some(x => /한 칸/.test(x)), false, name + ': 돌아오면 방향 단추의 금빛을 거둠');
    assert.equal(v.ring.includes(spotName), false, name + ': 돌아오면 자리 표시의 테를 거둠');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await ctx.close(); console.log(name + ' 통과');
    return;
  }

  // 93판과 같은 차례: 최온 일을 마친 뒤 (휴 차례, 같은 자리) 두 칸 걸어 나가고 묻기 두 번 → 금빛은 부를 휴.
  await role('최온 · 10세').tap();
  await btn('접사 렌즈로 살펴보기').tap();
  await p.waitForFunction(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index].phase === 1; });
  await btn('오른쪽 한 칸').tap();
  await btn('오른쪽 한 칸').tap();
  await ask(); await ask();
  v = await look();
  assert.equal(v.pos, target + 2, name + ': 두 칸 걸어 나감');
  assert.deepEqual(v.glow, ['휴 · 13세'], name + ': 묻기 두 번 뒤 금빛은 부를 휴 (전과 같음)');
  await role('휴 · 13세').tap();
  v = await look();
  assert.equal(v.actor, 1, name + ': 휴를 부름');
  assert.match(v.status, new RegExp('^먼저 ' + spotName + '에 가 보세요\\.$'), name + ': \'먼저 … 가 보세요.\' (전과 같음)');
  assert.deepEqual(v.glow, ['왼쪽 한 칸'], name + ': 휴를 부른 뒤 금빛은 \'왼쪽 한 칸\' (전에는 휴 단추에 남음)');
  assert.equal(v.glowInView, true, name + ': 금빛 \'왼쪽 한 칸\'이 화면 안');
  await shot('wild-away-' + plan.key + '-1-left.jpg');
  await ask();
  v = await look();
  assert.deepEqual(v.ring, [spotName], name + ': 묻기 세 번 뒤 테는 자리 표시 (전과 같음)');
  assert.deepEqual(v.glow, ['왼쪽 한 칸'], name + ': 3단계에서도 금빛은 \'왼쪽 한 칸\'');
  await btn('왼쪽 한 칸').tap();
  v = await look();
  assert.equal(v.pos, target + 1, name + ': 한 칸 돌아옴');
  assert.deepEqual(v.glow, ['왼쪽 한 칸'], name + ': 아직 떨어져 있으면 금빛은 \'왼쪽 한 칸\'');
  await btn('왼쪽 한 칸').tap();
  await p.locator('.wf-adjust').waitFor();
  v = await look();
  assert.equal(v.pos, target, name + ': 자리에 닿음');
  assert.equal(v.panel, true, name + ': 닿으면 휴의 장비 창');
  assert.equal(v.glow.some(x => /한 칸|휴 · 13세/.test(x)), false, name + ': 닿으면 방향 단추·휴 단추의 금빛을 거둠 ' + JSON.stringify(v.glow));
  assert.equal(v.ring.includes(spotName), false, name + ': 닿으면 자리 표시의 테를 거둠');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 바로 들어간 마라 390', key:'t1-marah-390', tier:1, size:{width:390, height:844}, via:'direct', stage:'marah', shots:true},
      {name:'14~19세 바로 들어간 엘림 360', key:'t2-elim-360', tier:2, size:{width:360, height:740}, via:'direct', stage:'elim', check:'spot', shots:true},
      {name:'11~13세 원정 길 390 마라 그늘막', key:'t1-road-390', tier:1, size:{width:390, height:844}, via:'road'},
      {name:'8~10세 바로 들어간 마라 390', key:'t0-marah-390', tier:0, size:{width:390, height:844}, via:'direct', stage:'marah'}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 11세 이상 맡은 친구를 부른 뒤 자리에서 떨어져 있으면 금빛은 자리 쪽 방향 단추, 선 자리 표시에는 테 없음 (고침 80) · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
