// 크리스마스 최종판 고침 113 (12-19) · 출 17 르비딤 반석 현장: 가로 화면에서 단계를 연 그때 그림 속 누를 곳이 보이는 칸 안에 있다.
// 아이 흉내 157판 넷째 (11~13세, 가로 844×390)·158판 넷째 (14~19세)에서 찾음: 반석 첫 단계를 열면 그림의 위쪽만 보여 '빈 항아리'·'마른 물길'·
// '진영의 가족' 세 표식이 모두 보이는 칸 아래였다. 두 봇은 아래 끝에 걸친 '마른 물길'·'진영의 가족'만 세 번씩 누르고 원정 화면으로 나가
// 홍해 일지 다시 보기를 맴돌다 '같은 화면 10번'으로 멈췄다.
// 고치기 전 측정 (11 크기 × 세 나이, 세 단계에서 누를 곳 9곳): 보이는 칸 밖이거나 걸침 135곳 → 고친 뒤 49곳. 남은 것은 둘째 단계를 연 그때의
// 밀대·'녹음하고 온우 부르기' (그림을 눌러도 집음기 방향을 맞출 수 있고, 맞추면 고침 110이 단추를 보인다), 844×340 셋째 단계를 연 그때의
// 셋째 표식 (앞의 두 곳을 이으면 보인다), 세로 375×553 녹음 단추 걸침.
// 새 문구 없음. 그만큼만 굴리고, 이미 보이면 그대로다 (세로 화면).
// 1) 첫 단계를 연 그때 세 표식이 보이는 칸 안 (844×390 11~13세, 844×340 8~10세, 667×375 11~13세, 568×320 14~19세).
// 2) 항아리를 고른 채 나갔다 다시 열면 '기록하고 휴 부르기'도 보이는 칸 안 (844×390 14~19세).
// 3) 셋째 단계를 연 그때 지금 이을 '물을 뜨는 자리'가 보이는 칸 안. 한 곳을 이을 때마다 다음 곳이 보이고, 셋째 곳을 이은 그때
//    '물길을 수첩에 보관'이 보인다 (고침 110). 한 번 누를 때 한 곳씩만 이어진다.
// 4) 표식에 손가락을 댄 채로는 화면이 움직이지 않고 손을 뗀 뒤에 다음 곳까지 굴린다 (844×340 8~10세 '자갈 사이 여울'을 0.25초 누름).
//    손을 떼기 전에 굴리면 손을 뗄 때 브라우저가 보내는 누름이 밀려온 다음 표식에 떨어질 수 있다 (고침 112와 같은 까닭).
// 5) 세로 360×740은 첫 단계·셋째 단계를 열 때 굴리지 않는다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/rock-open-landscape');
const CAMP = ['빈 항아리', '마른 물길', '진영의 가족'], STREAM = ['물을 뜨는 자리', '자갈 사이 여울', '반석의 물줄기'];

async function open(browser, origin, plan) {
  const ctx = await browser.newContext({viewport:{width:plan.w, height:plan.h}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(plan.tier).tap();
  await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
  await reopen(p, origin);
  return {ctx, p, errors};
}
async function reopen(p, origin) {
  await p.goto('about:blank'); await p.goto(origin + '/index.html#rock');
  await p.locator('.rp-board').waitFor();
  await settle(p);
}
// 단계를 연 뒤 한 장면 그린 다음에 굴리므로 두 장면을 기다린다.
const settle = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const stop = p => p.evaluate(() => { const s = BO.app2d.state.wilderness, st = s.stops[s.index]; return {phase:st.phase, mapped:st.mapped || 0}; });
const scrollTop = p => p.evaluate(() => Math.round(document.querySelector('.wf-scroll').scrollTop));
// 이름 (표식은 aria-label '… 살피기', 단추는 글자)으로 찾은 단추가 스크롤 상자(.wf-scroll)의 보이는 칸 안에 다 들어 있는가
function where(p, name) {
  return p.evaluate(name => {
    const e = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent.trim()) === name && b.getClientRects().length);
    if (!e) return {missing:true};
    const box = e.closest('.wf-scroll').getBoundingClientRect(), r = e.getBoundingClientRect();
    const top = Math.max(box.top, 0), bottom = Math.min(box.bottom, innerHeight);
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {inside:r.top >= top - 0.5 && r.bottom <= bottom + 0.5, shown:!!hit && e.contains(hit), disabled:e.disabled,
      at:Math.round(r.top) + '~' + Math.round(r.bottom), view:Math.round(top) + '~' + Math.round(bottom)};
  }, name);
}
async function seen(p, name, what) {
  const r = await where(p, name);
  assert(!r.missing, what + ': \'' + name + '\' 있음');
  assert(r.inside && r.shown, what + ': \'' + name + '\'가 보이는 칸 안 ' + JSON.stringify(r));
  return r;
}
const btn = (p, name) => p.getByRole('button', {name, exact:true});

// 첫 단계 (최온): 연 그때 세 표식
async function campOpen(p, name) {
  assert.equal((await stop(p)).phase, 0, name + ': 첫 단계');
  for (const spot of CAMP) await seen(p, spot + ' 살피기', name + ' 첫 단계를 연 그때');
}
// 셋째 단계 (온우): 연 그때 지금 이을 곳, 한 곳씩 이을 때마다 다음 곳, 다 이으면 보관 단추
async function stream(p, name, plan) {
  assert.deepEqual(await stop(p), {phase:2, mapped:0}, name + ': 셋째 단계를 엶');
  await seen(p, STREAM[0] + ' 살피기', name + ' 셋째 단계를 연 그때');
  if (plan.allThree) for (const spot of STREAM.slice(1)) await seen(p, spot + ' 살피기', name + ' 셋째 단계를 연 그때 (세 곳이 다 들어감)');
  for (let i = 0; i < 3; i++) {
    const label = STREAM[i] + ' 살피기';
    await seen(p, label, name + ' ' + (i + 1) + '번째 곳을 이을 때');
    if (plan.hold === i) {
      // 손가락을 댄 채로 0.25초: 표식은 이어지지만 화면은 그대로, 손을 뗀 뒤에 다음 곳까지 굴린다
      const box = await btn(p, label).boundingBox(), cdp = await p.context().newCDPSession(p);
      const before = await scrollTop(p);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x + box.width / 2, y:box.y + box.height / 2}]});
      await p.waitForTimeout(250);
      const during = await scrollTop(p);
      assert.equal((await stop(p)).mapped, i + 1, name + ': 손가락이 닿은 그때 이어짐');
      assert.equal(during, before, name + ': 손가락을 댄 채로는 화면이 움직이지 않음 ' + before + ' → ' + during);
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await p.waitForTimeout(700);
      plan.holdMoved = (await scrollTop(p)) - before;
      assert.notEqual(plan.holdMoved, 0, name + ': 손을 뗀 뒤 다음 곳까지 굴림');
      await cdp.detach();
    } else {
      await btn(p, label).tap();
      await p.waitForTimeout(700);
    }
    assert.deepEqual(await stop(p), {phase:2, mapped:i + 1}, name + ': 한 번 누를 때 한 곳씩만 이어짐 (' + (i + 1) + '번째)');
    if (i < 2) await seen(p, STREAM[i + 1] + ' 살피기', name + ' ' + (i + 1) + '번째 곳을 이은 뒤 다음 곳');
  }
  const keep = await seen(p, '물길을 수첩에 보관', name + ' 세 곳을 다 이은 그때');
  assert.equal(keep.disabled, false, name + ': 보관 단추가 켜짐');
  await btn(p, '물길을 수첩에 보관').tap();
  assert.equal((await stop(p)).phase, 3, name + ': 현장 기록 끝');
}

async function play(browser, origin, plan) {
  const name = `${['8~10', '11~13', '14~19'][plan.tier]}세 ${plan.w}×${plan.h}`;
  const {ctx, p, errors} = await open(browser, origin, plan);
  const portrait = plan.h > plan.w;
  await campOpen(p, name);
  if (portrait) assert.equal(await scrollTop(p), 0, name + ': 세로 화면은 첫 단계를 열 때 굴리지 않음');
  if (plan.shots) await p.screenshot({path:path.join(out, `1-${plan.w}x${plan.h}-첫단계.jpg`), quality:86});
  // 항아리를 고르고 기록한다 (항아리를 고른 그때 '기록하고 휴 부르기'가 보이는 것은 고침 110)
  await btn(p, '빈 항아리 살피기').tap();
  if (plan.reopen) {
    // 항아리를 고른 채 나갔다가 다시 연다
    await reopen(p, origin);
    const r = await seen(p, '기록하고 휴 부르기', name + ' 항아리를 고른 채 다시 연 그때');
    assert.equal(r.disabled, false, name + ': 다시 연 그때 기록 단추가 켜져 있음');
  }
  await seen(p, '기록하고 휴 부르기', name + ' 항아리를 고른 그때');
  await btn(p, '기록하고 휴 부르기').tap();
  if (plan.tier === 0) {
    // 8~10세는 최온의 일로 현장 기록이 끝나고, 온우를 골라 다시 한다
    assert.equal((await stop(p)).phase, 3, name + ': 8~10세는 최온의 일로 끝');
    if (plan.stream) {
      const again = btn(p, '다른 친구로 다시 하기'); await again.scrollIntoViewIfNeeded(); await again.tap();
      const onwoo = btn(p, '온우 · 물길 그리기'); await onwoo.scrollIntoViewIfNeeded(); await onwoo.tap();
      await p.locator('.rp-board').waitFor(); await settle(p);
    }
  } else if (plan.stream) {
    // 휴: 집음기 밀대를 물소리 자리로 (밀대는 그림 아래에 있어 아이가 내려 본다) → '녹음하고 온우 부르기'
    assert.equal((await stop(p)).phase, 1, name + ': 휴의 차례');
    const slider = p.getByRole('slider', {name:'집음기 방향'});
    await slider.scrollIntoViewIfNeeded();
    await slider.evaluate(e => { e.value = '11'; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); });
    await seen(p, '녹음하고 온우 부르기', name + ' 물소리 자리에 맞춘 그때');
    await btn(p, '녹음하고 온우 부르기').tap();
    await p.locator('.rp-board').waitFor(); await settle(p);
  }
  if (plan.stream) {
    if (portrait) assert.equal(await scrollTop(p), 0, name + ': 세로 화면은 셋째 단계를 열 때 굴리지 않음');
    if (plan.shots) await p.screenshot({path:path.join(out, `3-${plan.w}x${plan.h}-셋째단계.jpg`), quality:86});
    await stream(p, name, plan);
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await ctx.close();
  console.log(name + ' 통과' + (plan.reopen ? ' · 다시 연 그때 기록 단추' : '') + (plan.stream ? ' · 셋째 단계' + (plan.hold !== undefined ? ' (손을 뗀 뒤 굴림 ' + plan.holdMoved + 'px)' : '') : ''));
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  let n = 0;
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {w:844, h:390, tier:1, stream:true, allThree:true, shots:true},
      {w:844, h:340, tier:0, stream:true, hold:1, shots:true},
      {w:844, h:390, tier:2, reopen:true},
      {w:667, h:375, tier:1, stream:true},
      {w:568, h:320, tier:2},
      {w:360, h:740, tier:0, stream:true}
    ]) { await play(browser, origin, plan); n++; }
  } finally { await browser.close(); }
  console.log(`르비딤 반석 현장 가로 화면에서 단계를 연 그때 그림 속 누를 곳이 보이는 칸 안 (고침 113) · ${n}경우 · no errors`);
})().catch(e => { console.error(e); process.exit(1); });
