// 크리스마스 최종판 (12-17) · 원정을 마친 뒤 금빛 '출애굽기 수첩 열기'로 들어가는 『탐험대 이야기』 길 잇기 판:
// 8~10세는 지금 돌릴 조각(발자국 표시가 있는 다음 조각) 하나만 금빛 테. 새 문구 없음, 색만 바꾼다.
// 아이 흉내 32·40·41판에서 찾음: 원정 끝 카드의 금빛 단추로 들어온 이 판에는 금빛이 없고 다음 조각에는 작은 발자국 표시뿐이라,
// 봇은 '손으로 길 잇기'·'끊긴 조각 찾기' 같은 모드 단추만 오가다 멈췄다 (세 판 모두).
// 1) 8~10세 (390×844, 360×740): 판을 열면 금빛 테는 발자국 조각 하나. 그 조각을 손가락으로 눌러 이으면 금빛이 다음 조각으로 간다.
//    이어진 조각을 눌러 길을 끊으면 끊긴 그 조각이 금빛, '한 수 되돌리기'로 되돌리면 다시 앞의 조각. 새로 고쳐도 같은 조각.
//    판을 다 이으면 금빛 테는 없고 '다음 장 펼치기'가 나오며, 다음 장에서도 첫 끊긴 조각 하나만 금빛이다.
// 2) 11~13세: 금빛 테가 없다 (원래대로). 조각 크기는 나이와 상관없이 같다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/trail-young');
const GOLD = 'rgb(246, 189, 91)';

async function play(browser, origin, plan) {
  const {name, age, size, full} = plan;
  const young = age === 0;
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  await p.goto(origin + '/index.html#pillar');
  await p.locator('.tier').nth(age).tap();
  await btn('출발 준비 완료').tap();
  // 원정을 마친 뒤처럼 길 잇기 첫 장을 연다 (수첩 첫 장, 판 화면).
  await p.evaluate(() => { BO.app2d.state.exodusTrail = {index:0, pages:[], book:false}; BO.app2d.save(); });
  await p.goto(origin + '/index.html#exodus');
  await p.locator('.xt-grid .xt-cell').first().waitFor();
  // 판의 조각들: 순서(n), 칸, 이어짐, 발자국 표시, 금빛 표시, 테 색·모양, 크기.
  const board = () => p.evaluate(() => {
    const s = BO.app2d.state.exodusTrail, page = s.pages[s.index];
    const cells = Array.from(document.querySelectorAll('.xt-grid > *'));
    const tiles = cells.map((c, cell) => ({c, cell})).filter(x => x.c.matches('.xt-cell')).map(({c, cell}) => {
      const st = getComputedStyle(c), r = c.getBoundingClientRect();
      return {cell, joined:c.classList.contains('joined'), start:!!c.querySelector('.xt-gate.enter'), mark:!!c.querySelector('.xt-mark:not([hidden])'), todo:c.hasAttribute('data-todo'),
        outline:st.outlineStyle + ' ' + st.outlineColor, w:Math.round(r.width), h:Math.round(r.height)};
    });
    return {index:s.index, title:document.querySelector('.xt-head h1')?.textContent, rotation:page ? page.rotation.slice() : null,
      next:page ? page.rotation.findIndex(r => r !== 0) : null, tiles,
      primary:Array.from(document.querySelectorAll('.xt-actions .xt-primary'), b => b.textContent.trim())};
  });
  const golden = b => b.tiles.filter(t => t.todo || t.outline.includes(GOLD));
  // 금빛 테가 있다면 그 조각 하나뿐이고, 발자국 조각과 같아야 한다 (8~10세). 11~13세는 금빛 테가 없어야 한다.
  const check = (b, why) => {
    const gold = golden(b), marked = b.tiles.filter(t => t.mark);
    if (!young) { assert.deepEqual(gold, [], name + ' ' + why + ': 11~13세는 금빛 테가 없다 ' + JSON.stringify(gold)); return null; }
    if (b.next < 0) { assert.deepEqual(gold, [], name + ' ' + why + ': 다 이은 판에는 금빛 테가 없다 ' + JSON.stringify(gold)); return null; }
    assert.equal(gold.length, 1, name + ' ' + why + ': 금빛 테는 조각 하나 ' + JSON.stringify(b.tiles));
    assert.equal(gold[0].outline, 'solid ' + GOLD, name + ' ' + why + ': 금빛 테 ' + gold[0].outline);
    assert.equal(marked.length, 1, name + ' ' + why + ': 발자국 조각 하나 ' + JSON.stringify(marked));
    assert.equal(gold[0].cell, marked[0].cell, name + ' ' + why + ': 금빛 테는 발자국 조각에 ' + JSON.stringify({gold, marked}));
    return gold[0].cell;
  };
  const tile = cell => p.locator('.xt-grid > *').nth(cell);
  let b = await board();
  assert.equal(b.title, '홍해 건너편', name + ' 첫 장');
  const sizes = b.tiles.map(t => [t.w, t.h]);
  let at = check(b, '처음 연 판');
  const result = {name, sizes, start:at};
  if (!young) { await context.close(); assert.deepEqual(errors, [], name + ' 오류'); return result; }
  await p.screenshot({path:path.join(out, name + '-1-처음.jpg'), quality:80, type:'jpeg'});
  // 금빛 조각을 이어질 때까지 손가락으로 누른다 (한 번 누르면 오른쪽으로 한 칸). 이으면 금빛이 다음 조각으로 간다.
  const joinGold = async why => {
    const before = await board(), cell = check(before, why);
    for (let k = 0; k < 4; k++) {
      await tile(cell).tap();
      const now = await board();
      if (now.next !== before.next) { check(now, why + ' 뒤'); return now; }
      assert.equal(check(now, why + ' 누르는 중'), cell, name + ' ' + why + ': 이어지기 전에는 금빛이 그 조각에 머문다');
    }
    throw new Error(name + ' ' + why + ': 금빛 조각을 네 번 눌러도 이어지지 않음');
  };
  b = await joinGold('첫 금빛 조각');
  assert.notEqual(check(b, '하나 이은 뒤'), at, name + ' 하나 이으면 금빛이 다음 조각으로');
  at = check(b, '하나 이은 뒤');
  // 이어진 첫 조각(시작)을 눌러 길을 끊으면 그 조각이 금빛, 되돌리면 다시 앞의 조각.
  const startCell = b.tiles.find(t => t.start).cell;
  await tile(startCell).tap();
  b = await board();
  assert.equal(b.next, 0, name + ' 시작 조각을 돌리면 길이 끊긴다');
  assert.equal(check(b, '길을 끊은 뒤'), startCell, name + ' 끊긴 시작 조각이 금빛');
  await btn('한 수 되돌리기').tap();
  b = await board();
  assert.equal(check(b, '한 수 되돌린 뒤'), at, name + ' 되돌리면 다시 앞의 금빛 조각');
  // 새로 고쳐도 같은 조각이 금빛이다.
  await p.reload();
  await p.locator('.xt-grid .xt-cell').first().waitFor();
  b = await board();
  assert.equal(check(b, '새로 고친 뒤'), at, name + ' 새로 고쳐도 같은 조각');
  if (full) await p.screenshot({path:path.join(out, name + '-2-이은-뒤.jpg'), quality:80, type:'jpeg'});
  // 나머지를 금빛만 따라 다 잇는다.
  for (let guard = 0; b.next >= 0 && guard < 12; guard++) b = await joinGold('금빛 따라 잇기 ' + guard);
  assert.equal(b.next, -1, name + ' 금빛만 따라 판을 다 이음');
  check(b, '다 이은 판');
  assert.deepEqual(b.primary, ['다음 장 펼치기'], name + ' 다 이으면 다음 장 펼치기');
  if (full) {
    await p.screenshot({path:path.join(out, name + '-3-다-이은-판.jpg'), quality:80, type:'jpeg'});
    await btn('다음 장 펼치기').tap();
    await p.waitForFunction(() => BO.app2d.state.exodusTrail.index === 1);
    b = await board();
    assert.equal(b.title, '광야의 샘', name + ' 다음 장');
    result.second = check(b, '다음 장');
    await p.screenshot({path:path.join(out, name + '-4-다음-장.jpg'), quality:80, type:'jpeg'});
  }
  await context.close();
  assert.deepEqual(errors, [], name + ' 오류');
  return result;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  const plans = [
    {name:'8~10세-390', age:0, size:{width:390, height:844}, full:true},
    {name:'8~10세-360', age:0, size:{width:360, height:740}},
    {name:'11~13세-390', age:1, size:{width:390, height:844}},
  ];
  const results = [];
  try {
    for (const plan of plans) results.push(await play(browser, origin, plan));
  } finally { await browser.close(); }
  // 조각 크기는 나이와 상관없이 같다 (금빛은 테 색만 바꾼다).
  assert.deepEqual(results[0].sizes, results[2].sizes, '8~10세와 11~13세 조각 크기 ' + JSON.stringify([results[0].sizes, results[2].sizes]));
  for (const r of results) console.log(r.name + ': ' + (r.start === null ? '금빛 없음' : '처음 금빛 칸 ' + r.start + (r.second !== undefined ? ', 다음 장 금빛 칸 ' + r.second : '')));
  console.log('수첩 길 잇기 8~10세 지금 돌릴 조각 하나만 금빛 · ' + results.length + '건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
