// 크리스마스 최종판 (12-18, 고침 83) · 출 16 광야 '여섯째 날과 일곱째 날' (11세 이상): 온우가 언덕에서 장비 창을 연 뒤,
// 이미 찍은 날의 관찰창에 머물러 있으면 찍을 날의 관찰창 단추('일곱째 날')를 가리킨다. 새 문구 없음.
// 아이 흉내 92·94·95·96판 (11~13세·14~19세, 원정 길)에서 찾음: 네 판 모두 휴·최온 차례 동안 관찰창 띠의 '사진 찍기 · 거두는 사람들'을
// 먼저 눌러 여섯째 날 사진을 붙여 두었다. 온우 차례에는 '일곱째 날' 사진만 남았고 안내 글은 "다른 날의 관찰창을 열어 보세요."인데,
// 11~13세 2단계(30초)에는 금빛이 하나도 없고 (3단계 45초에야 '일곱째 날'에 테), 풍경에 보이는 표시 '거두는 사람들 관찰'은
// 이미 찍은 날의 표시라 눌러도 아무 일이 없었다. 봇은 온우를 부른 뒤 진한 기록 이름 단추·말씀 단추·'동료에게 묻기'와 걷기 사이를 59~91초 맴돌았다.
// 1) 11~13세 바로 들어간 안식일 390×844: 처음에는 금빛·테 없음. '동료에게 묻기'를 두 번 누르면 (2단계) '일곱째 날'만 금빛.
//    '일곱째 날'을 누르면 금빛을 거두고 '진영의 장막' 표시가 나오며, 누르면 두 사진이 다 붙고 이름표가 나온다.
// 2) 11~13세 390×844: 이미 찍은 날의 표시 '거두는 사람들 관찰'을 누르면 곧바로 '일곱째 날'에 테, 화면 안. 사진·차례는 그대로.
//    '일곱째 날'을 누르면 테를 거둔다.
// 3) 14~19세 가로 844×390: 2)와 같다.
// 4) 8~10세 390×844: 전과 같다 (이미 찍은 날의 표시를 눌러도 아무 일 없음, 금빛·테 없음).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/wilderness-day-hint');

async function play(browser, origin, plan) {
  const {name, tier, size} = plan;
  const ctx = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const open = async () => { await p.goto('about:blank'); await p.goto(origin + '/index.html#manna-rest'); };
  // 금빛(wf-glow)·테(wf-ring)가 어디에 있는가, '일곱째 날' 단추가 화면 안인가, 보이는 풍경 표시, 저장된 사진·차례
  const look = () => p.evaluate(() => {
    const name = e => e.classList.contains('wf-landmark') ? e.getAttribute('aria-label') :
      (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ');
    const inView = e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
    const days = [...document.querySelectorAll('.wf-days button')];
    const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return {top:Math.round(r.top), bottom:Math.round(r.bottom)}; };
    const w = BO.app2d.state.wilderness, stop = w.stops[w.index];
    return {
      glow: [...document.querySelectorAll('.wf-glow')].map(name),
      ring: [...document.querySelectorAll('.wf-ring')].map(name),
      seventhInView: inView(days[1]), seventhBox: box(days[1]), h: innerHeight, scrollY: Math.round(scrollY),
      marks: [...document.querySelectorAll('.wf-landmark')].filter(b => !b.hidden).map(b => b.getAttribute('aria-label')),
      tags: !!document.querySelector('.wf-tags:not([hidden])'),
      prompt: (document.querySelector('.wf-prompt')?.textContent || '').trim(),
      phase: stop.phase, actor: w.actor, observed: stop.observed, mapped: stop.mapped, frame: stop.frame
    };
  });

  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(tier).tap();
  await btn('출발 준비 완료').tap();
  await open();
  await p.locator('.wf-pin').first().waitFor();
  // 온우 차례, 두 날을 보는 언덕에 서서 장비 창을 연 때. 여섯째 날 사진은 앞 차례에 이미 붙였고, 관찰창은 여섯째 날 (봇 92·94·95·96판과 같은 자리).
  await p.evaluate(() => {
    const w = BO.app2d.state.wilderness, stages = BO.wildField.stages;
    const st = stages.find(s => s.id === 'sabbath'), stop = w.stops[stages.indexOf(st)];
    w.actor = 2;
    Object.assign(stop, {phase:2, pos:st.spots[1], dial:st.aim, observed:1, mapped:1, frame:0});
    BO.app2d.save();
  });
  await open();
  await btn('일곱째 날').waitFor();
  let v = await look();
  assert.deepEqual([v.phase, v.actor, v.observed, v.mapped, v.frame], [2, 2, 1, 1, 0], name + ': 온우 차례 · 여섯째 날 사진만 붙임 ' + JSON.stringify(v));
  assert.deepEqual(v.marks, ['거두는 사람들 관찰'], name + ': 풍경에 보이는 표시는 이미 찍은 날의 표시 하나');
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': 처음에는 금빛·테 없음 (처음 모습 그대로)');

  if (plan.ask) {
    // 2단계 도움 ('동료에게 묻기' 두 번): 찍을 날의 관찰창 단추만 금빛
    await btn('동료에게 묻기').tap();
    await btn('동료에게 묻기').tap();
    v = await look();
    assert.deepEqual(v.glow, ['일곱째 날'], name + ': 2단계에 \'일곱째 날\'만 금빛 (전에는 금빛 없음) ' + JSON.stringify(v.glow));
    assert.deepEqual(v.ring, [], name + ': 2단계에는 테 없음');
    await shot('wild-day-' + plan.key + '-glow.jpg');
  }
  if (plan.dead) {
    // 풍경을 보려고 맨 위로 올린 뒤 이미 찍은 날의 표시를 누른다.
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(100);
    await btn('거두는 사람들 관찰').tap();
    await p.waitForTimeout(200);
    v = await look();
    assert.deepEqual([v.observed, v.mapped, v.frame, v.phase], [1, 1, 0, 2], name + ': 사진·차례는 그대로');
    if (plan.young) {
      assert.deepEqual([v.glow, v.ring], [[], []], name + ': 8~10세는 전과 같음 (금빛·테 없음)');
    } else {
      assert.deepEqual(v.ring, ['일곱째 날'], name + ': 이미 찍은 날의 표시를 누르면 \'일곱째 날\'에 테 (전에는 아무 일 없음) ' + JSON.stringify(v.ring));
      assert.deepEqual(v.glow, [], name + ': 금빛은 그대로 없음 (1단계 전)');
      assert.equal(v.seventhInView, true, name + ': \'일곱째 날\'이 화면 안 ' + JSON.stringify(v.seventhBox) + ' / ' + v.h);
      await shot('wild-day-' + plan.key + '-ring.jpg');
    }
  }
  await btn('일곱째 날').tap();
  await p.waitForTimeout(150);
  v = await look();
  assert.equal(v.frame, 1, name + ': 일곱째 날 관찰창');
  assert.deepEqual([v.glow, v.ring], [[], []], name + ': \'일곱째 날\'을 누르면 금빛·테를 거둠');
  assert.deepEqual(v.marks, ['진영의 장막 관찰'], name + ': 일곱째 날 풍경의 표시가 나옴');
  await btn('진영의 장막 관찰').tap();
  await p.locator('.wf-tags:not([hidden])').waitFor();
  v = await look();
  assert.deepEqual([v.observed, v.mapped, v.tags], [3, 2, true], name + ': 두 날 사진이 다 붙고 이름표가 나옴');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'11~13세 안식일 390 도움을 기다리는 아이', key:'t1-ask-390', tier:1, size:{width:390, height:844}, ask:true, shots:true},
      {name:'11~13세 안식일 390 이미 찍은 날의 표시를 누르는 아이', key:'t1-dead-390', tier:1, size:{width:390, height:844}, dead:true, shots:true},
      {name:'14~19세 안식일 가로 844 이미 찍은 날의 표시를 누르는 청소년', key:'t2-dead-844', tier:2, size:{width:844, height:390}, dead:true, shots:true},
      {name:'8~10세 안식일 390 이미 찍은 날의 표시', key:'t0-dead-390', tier:0, size:{width:390, height:844}, dead:true, young:true}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('광야 안식일 11세 이상 이미 찍은 날의 관찰창에 머물면 \'일곱째 날\' 2단계 금빛, 이미 찍은 날의 표시를 누르면 테 (고침 83) · 4건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
