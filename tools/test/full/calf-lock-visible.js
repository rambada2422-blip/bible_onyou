// 크리스마스 최종판 (12-18) · 출 32 금송아지 둘째 현장 '산 아래 깨진 두 돌판': 필름이 다 이어진 그때 금빛 '필름 고정하고 온우 부르기'가
// 화면 안에 온다 (고침 92). 새 문구 없음.
// 아이 흉내 117판 (8~10세, 360×740)에서 찾음: 세 필름(한 칸 177px) 아래의 고정 단추가 화면 밖이라 필름을 다 맞춘 뒤
// 진한 장면 탭('진영에서')과 원정 화면만 오가며 약 140초를 헤매다 화면을 아래로 밀어 찾았다.
// 1) 360×740 8~10세 · 375×667 11~13세 · 360×740 14~19세 · 360×640 8~10세 · 844×390 가로 8~10세:
//    필름 [1,2,0]을 두 번 바꿔 [0,1,2]로 이으면 그때 고정 단추가 화면 안에 있고 맨 위에 보인다 (가려지지 않음). 누르면 셋째 현장.
// 2) 360×740 8~10세 키보드: 필름 칸을 Tab으로 옮겨 Enter로 이으면 화면을 움직이지 않는다 (고른 칸이 위로 가려지지 않게, 고침 90과 같다).
// 셋째 현장 '현장 수첩에 보관'이 셋째 사진을 끼운 그때 화면 안인지도 적는다 (8~10세는 고침 41이 올린다. 11세 이상은 참고로 적기만).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/calf-lock-visible');
const AGES = ['8~10세', '11~13세', '14~19세'];
const notes = [];

async function play(browser, origin, {tier, width, height, keyboard = false}) {
  const name = AGES[tier] + ' ' + width + '×' + height + (keyboard ? ' 키보드' : '');
  const p = await browser.newPage({viewport:{width, height}, isMobile:!keyboard, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const title = () => p.locator('.sf-scene-title strong').innerText();
  const stop = () => p.evaluate(() => { const w = BO.app2d.state.wilderness; return w.stops[w.index]; });
  const settle = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120)))));
  // 단추가 화면 안에 다 들어오고, 가운데를 짚으면 그 단추가 맞는가
  const seen = sel => p.evaluate(sel => {
    const b = Array.from(document.querySelectorAll(sel)).find(x => !x.hidden);
    const r = b.getBoundingClientRect();
    const inside = r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; // 1px 여유 (3차 ridge.js와 같다)
    const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    return {inside, top:Math.round(r.top), bottom:Math.round(r.bottom), screen:innerHeight, topmost:!!hit && b.contains(hit),
      color:getComputedStyle(b).backgroundColor, scroll:Math.round(scrollY + (document.scrollingElement?.scrollTop || 0) * 0)};
  }, sel);
  const scrollTops = () => p.evaluate(() => {
    const list = [document.scrollingElement, ...document.querySelectorAll('*')].filter(e => e && e.scrollTop > 0);
    return list.map(e => (e.className || e.tagName) + ':' + Math.round(e.scrollTop)).join(' ');
  });
  try {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#calf');
    await p.locator('.cf-game').waitFor();
    assert.equal(await title(), '백성이 가져온 금고리');
    await btn('금고리가 모인 자리 확대').click();
    for (const side of ['왼쪽', '가운데', '오른쪽']) await btn(side + ' 관찰창 문지르기').click();
    await btn('기록하고 휴 부르기').click();
    await p.locator('.sf-scene-title strong', {hasText:'산 아래 깨진 두 돌판'}).waitFor();
    assert.deepEqual((await stop()).filmOrder ?? [1, 2, 0], [1, 2, 0], name + ' 처음 필름 순서');
    const strip = i => p.locator('.cf-strip').nth(i);
    if (!keyboard) {
      // 아이처럼 필름을 짚는다 (Playwright가 칸을 화면 안으로 밀어 짚는다: 아이도 밀어 본다)
      for (const i of [0, 2, 1]) await strip(i).tap();
      await settle();
      const before = await seen('.cf-bar .sf-shutter');
      await strip(2).tap(); // 마지막으로 바꿔 다 이어짐
      await settle();
      assert.deepEqual((await stop()).filmOrder, [0, 1, 2], name + ' 다 이어짐');
      const lock = await seen('.cf-bar .sf-shutter');
      console.log('  ' + name + ': 잇기 전 고정 단추 ' + (before.inside ? '화면 안' : '화면 밖 (위 ' + before.top + ', 아래 ' + before.bottom + ' / ' + before.screen + ')') +
        ' → 이은 그때 ' + (lock.inside ? '화면 안' : '화면 밖') + ' (위 ' + lock.top + ', 아래 ' + lock.bottom + ' / ' + lock.screen + ') · 색 ' + lock.color);
      assert.ok(lock.inside, name + ' 필름을 다 이은 그때 고정 단추가 화면 안 ' + JSON.stringify(lock));
      assert.ok(lock.topmost, name + ' 고정 단추가 가려지지 않음 ' + JSON.stringify(lock));
      assert.equal(lock.color, 'rgb(244, 203, 134)', name + ' 고정 단추 금빛');
      await fs.mkdir(out, {recursive:true});
      await p.screenshot({path:path.join(out, 't' + tier + '-' + width + 'x' + height + '-이은그때.jpg'), quality:84});
      await btn('필름 고정하고 온우 부르기').tap();
      await p.locator('.sf-scene-title strong', {hasText:'다시 나아가는 모세'}).waitFor();
      // 셋째 현장: 셋째 사진을 끼운 그때 '현장 수첩에 보관'이 화면 안인가 (참고로 적기)
      for (const card of ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세']) await btn(card).tap();
      await settle();
      const keep = await seen('.cf-bar .sf-shutter');
      notes.push(name + ': 셋째 사진을 끼운 그때 \'현장 수첩에 보관\' ' + (keep.inside ? '화면 안' : '화면 밖') + ' (위 ' + keep.top + ', 아래 ' + keep.bottom + ' / ' + keep.screen + ')');
      if (tier === 0) assert.ok(keep.inside, name + ' 8~10세는 고침 41로 보관 단추가 화면 안 ' + JSON.stringify(keep));
    } else {
      // 키보드: 칸에 초점을 두고 Enter. 마지막 Enter로 다 이어져도 화면은 그대로다.
      for (const i of [0, 2, 1]) { await strip(i).focus(); await p.keyboard.press('Enter'); }
      await strip(2).focus();
      await settle();
      const before = await scrollTops();
      const box0 = await strip(2).boundingBox();
      await p.keyboard.press('Enter');
      await settle();
      assert.deepEqual((await stop()).filmOrder, [0, 1, 2], name + ' 다 이어짐');
      const after = await scrollTops(), box1 = await strip(2).boundingBox();
      console.log('  ' + name + ': 굴린 곳 ' + (before || '없음') + ' → ' + (after || '없음') + ' · 고른 칸 위 ' + Math.round(box0.y) + ' → ' + Math.round(box1.y));
      assert.equal(after, before, name + ' 키보드로 이으면 화면을 움직이지 않음');
      assert.equal(Math.round(box1.y), Math.round(box0.y), name + ' 고른 칸 자리 그대로');
      assert.ok(await strip(2).evaluate(b => b === document.activeElement), name + ' 초점은 고른 칸에 그대로');
    }
    assert.deepEqual(errors, [], name + ' 페이지 오류');
  } finally {
    await p.close();
  }
}

(async () => {
  await fs.rm(out, {recursive:true, force:true});
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  let n = 0;
  try {
    for (const plan of [
      {tier:0, width:360, height:740}, {tier:1, width:375, height:667}, {tier:2, width:360, height:740},
      {tier:0, width:360, height:640}, {tier:0, width:844, height:390}, {tier:0, width:360, height:740, keyboard:true}
    ]) { await play(browser, origin, plan); n++; }
  } finally {
    await browser.close();
  }
  for (const line of notes) console.log('  ' + line);
  console.log('금송아지 필름: 다 이은 그때 고정 단추를 화면 안으로 (고침 92) · ' + n + '건 · no errors');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
