// 크리스마스 최종판 (12-18, 고침 96) · 금송아지 사건 셋째 현장 '장절에 현장 기록 끼우기' (11세 이상, 작은 휴대폰과 가로):
// 셋째 사진을 끼운 그때, 다음 할 일인 금빛 '현장 수첩에 보관'이 화면 안에 들어오도록 화면을 그만큼만 내린다.
// 8~10세에만 있던 움직임을 11세 이상에도 똑같이 한다. 단추 색(원래 금빛)과 글은 그대로, 새 문구 없음.
// 아이 흉내 127판 (14~19세 360×740, 원정 광야부터)이 이 칸에서 같은 화면을 맴돌다 화면을 아래로 민 뒤에야 지나가 재 보니,
// 11세 이상은 셋째 사진을 끼운 그때 보관 단추가 끼운 사진들 아래 화면 밖이었다 (375×667에서 776~820, 360×740에서 846~890,
// 390×844에서 862~906, 가로 568×320에서 418~462). 보관한 뒤의 나가는 단추는 고침 81이 이미 화면 안으로 올린다.
// 1) 11~13세 375×667: 셋째 사진을 끼운 그때 보관 단추가 화면 안 (화면을 옮기지 않았다면 화면 밖), 금빛 사진·할 일 표시 없음.
//    그 자리에서 손가락으로 눌러 보관하면 나가는 단추가 화면 안 (고침 81).
// 2) 14~19세 360×740 (127판의 화면 크기): 같다.
// 3) 11~13세 568×320 가로: 같다.
// 4) 8~10세 375×667: 전과 같이 보관 단추가 화면 안 (할 일 표시 'keep').
// 390×844의 11~13세는 calf-verse-young.js (4-46)가 본다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/calf-keep-older');
const KEEP = 'rgb(244, 203, 134)';
// 본문 순서: 금고리(32:3) → 깨진 두 돌판(32:19) → 다시 나아가는 모세(32:30)
const ORDER = ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세'];

async function play(browser, origin, plan) {
  const {name, age, size} = plan;
  const young = age === 0;
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const stop = () => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });
  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(age).tap();
  await btn('출발 준비 완료').tap();
  await p.goto(origin + '/index.html#calf');
  await p.locator('.cf-game').waitFor();

  // 보관 단추·나가는 단추가 화면 안인지 (화면과, 스크롤되는 조상 상자 모두 안), 화면이 얼마나 내려가 있는지.
  const look = () => p.evaluate(async () => {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const clip = b => {
      let top = 0, bottom = innerHeight;
      for (let a = b.parentElement; a; a = a.parentElement) {
        if (a.scrollHeight > a.clientHeight && /(auto|scroll)/.test(getComputedStyle(a).overflowY)) {
          const q = a.getBoundingClientRect();
          top = Math.max(top, q.top); bottom = Math.min(bottom, q.bottom);
        }
      }
      return {top, bottom};
    };
    const info = b => {
      if (!b || b.hidden) return null;
      const r = b.getBoundingClientRect(), c = clip(b);
      return {top:Math.round(r.top), bottom:Math.round(r.bottom), clipBottom:Math.round(c.bottom),
        seen:r.height > 0 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1, color:getComputedStyle(b).backgroundColor,
        x:Math.round(r.left + r.width / 2), y:Math.round(r.top + r.height / 2)};
    };
    const named = text => Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === text);
    const box = document.querySelector('.sf-scroll');
    return {todo:document.querySelector('.cf-game')?.dataset.todo || null,
      golds:Array.from(document.querySelectorAll('.cf-card[data-todo]'), b => b.textContent.trim()),
      keep:info(named('현장 수첩에 보관')),
      exit:info(named('시내산 수첩으로') || named('성막으로 떠나기')),
      scroll:Math.round(scrollY) + Math.round(box ? box.scrollTop : 0)};
  });

  // 금고리 → 깨진 두 돌판(필름) → 셋째 현장 (calf-verse-young.js와 같은 길).
  await btn('금고리가 모인 자리 확대').tap();
  for (const side of ['왼쪽', '가운데', '오른쪽']) await btn(side + ' 관찰창 문지르기').click();
  await btn('기록하고 휴 부르기').click();
  const strips = p.locator('.cf-strip');
  await strips.first().waitFor();
  const frames = ['왼쪽 풍경', '가운데 풍경', '오른쪽 풍경'];
  for (let i = 0; i < 3; i++) {
    const labels = await strips.evaluateAll(list => list.map(b => b.getAttribute('aria-label')));
    if (labels[i].endsWith(frames[i])) continue;
    const from = labels.findIndex(text => text.endsWith(frames[i]));
    await strips.nth(i).tap();
    await strips.nth(from).tap();
  }
  await btn('필름 고정하고 온우 부르기').click();
  await p.locator('.sf-scene-title strong', {hasText:'다시 나아가는 모세'}).waitFor();
  assert.equal((await stop()).phase, 2, name + ' 셋째 현장');
  await btn(ORDER[0]).tap();
  await btn(ORDER[1]).tap();
  assert.equal((await stop()).mapped, 2, name + ' 두 칸을 끼움');
  assert.equal((await look()).keep, null, name + ' 보관 단추는 아직 없다');

  // 아이가 셋째 사진 카드가 보이게 화면을 내린 뒤 그 카드를 짚는다.
  const third = btn(ORDER[2]);
  await third.scrollIntoViewIfNeeded();
  const before = (await look()).scroll;
  await third.tap();
  assert.equal((await stop()).mapped, 3, name + ' 셋째 칸을 끼움');
  const v = await look();
  const tag = name + ' ' + JSON.stringify({before, after:v.scroll, keep:v.keep});
  console.log(name, '셋째 사진을 끼운 그때', JSON.stringify({before, after:v.scroll, keep:v.keep}));
  assert(v.keep, tag + ' 보관 단추가 나타남');
  assert.equal(v.keep.seen, true, tag + ' 셋째 사진을 끼운 그때 보관 단추가 화면 안' + (young ? '' : ' (고침 96)'));
  assert.equal(v.keep.color, KEEP, tag + ' 보관 단추 색 그대로 (원래 금빛)');
  assert.equal(v.todo, young ? 'keep' : null, tag + ' 할 일 표시');
  assert.deepEqual(v.golds, [], tag + ' 금빛 사진 없음');
  // 화면을 옮기지 않았다면 (고침 96 전 11세 이상) 보관 단추는 화면 아래 밖이었다.
  assert(v.keep.bottom + (v.scroll - before) > v.keep.clipBottom + 1, tag + ' 화면을 옮기지 않았다면 보관 단추가 화면 밖');
  if (plan.shots) await p.screenshot({path:path.join(out, name + '-보관단추.jpg'), quality:86});

  // 보이는 그 자리를 손가락으로 눌러 보관한다. 나가는 단추도 화면 안 (고침 81).
  await p.touchscreen.tap(v.keep.x, v.keep.y);
  await p.locator('.sf-task-title', {hasText:'모은 세 장의 기록'}).waitFor();
  assert.equal((await stop()).phase, 3, name + ' 보관함');
  const w = await look();
  assert(w.exit && w.exit.seen, name + ' 보관한 뒤 나가는 단추가 화면 안 ' + JSON.stringify(w.exit));
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'t1-375', age:1, size:{width:375, height:667}, shots:true});
    await play(browser, origin, {name:'t2-360', age:2, size:{width:360, height:740}, shots:true});
    await play(browser, origin, {name:'t1-568', age:1, size:{width:568, height:320}});
    await play(browser, origin, {name:'t0-375', age:0, size:{width:375, height:667}});
    console.log("금송아지 셋째 현장 셋째 사진을 끼운 그때 11세 이상도 '현장 수첩에 보관'이 화면 안 (고침 96) · 4건 · no errors");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
