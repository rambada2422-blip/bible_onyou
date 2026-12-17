// 크리스마스 최종판 (12-17, 고침 58) · 엔딩 뒤 '열두 기록 복원'은 하던 자리를 잃지 않는다. 새 문구 없음.
// 아이 흉내 52판에서 찾음: 완성한 수첩에서 열두 기록을 두 장 꽂다가 위 '홍해 본편'으로 나가 홍해 → 마라 → 시내산을 지나
// 금송아지 현장의 '시내산 수첩으로'로 돌아오자, 수첩 단추가 '열두 기록 복원하기'라 누르면 0 / 12부터 다시 꽂았다.
// (같은 수첩을 처음 화면의 '세 친구의 길 잇기 계속하기'로 열면 하던 자리로 바로 갔다. 수첩 단추만 하던 자리를 보지 않았다.)
// 고친 뒤에는 그 단추가 이미 있던 '복원 이어 하기 · 2 / 12'이고, 누르면 꽂은 두 장이 그대로 있다.
// 1) 8~10세 390×844: '열두 기록 복원하기' → 두 장 꽂기 → '홍해 본편' → 금송아지 세 현장 → '시내산 수첩으로'
//    → '복원 이어 하기 · 2 / 12' → 누르면 꽂은 두 장 그대로 → 셋째 장 '소고를 든 미리암'을 꽂으면 3 / 12. 저장의 길 잇기 기록은 그대로.
// 2) 11~13세 360×740: 같은 길 (나이와 상관없이 잇는다).
// 3) '내 수첩' 책갈피는 그대로: 한 장 꽂고 '내 수첩' → '복원 이어 하기 · 1 / 12' → 새로 고쳐도 같음 → 누르면 한 장 그대로.
// 4) 꽂다 만 자리가 없으면 그대로: 복원을 마친 수첩은 '열두 기록 다시 섞기', 처음 수첩은 '열두 기록 복원하기'.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/trail-restore-resume');
const SEA = ['바다 앞에 갇히다', '바다 사이의 마른 길', '소고를 든 미리암'];

async function begin(browser, origin, {age, size, trail}) {
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.setDefaultTimeout(20000);
  // 길 잇기 네 장을 다 맞춘 저장 (열두 기록이 다 모인 완성한 수첩).
  await p.goto(origin + '/index.html');
  await p.evaluate(({age, trail}) => {
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:true, roadTier:t.id,
      exodusTrail:Object.assign({index:3, pages:[], best:[0, 0, 0, 0], book:true}, trail)}));
  }, {age, trail});
  await p.goto('about:blank');
  return {context, p};
}
const btn = (p, label) => p.getByRole('button', {name:label, exact:true});
const head = p => p.locator('.xt-head p').first().innerText();
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).exodusTrail);
const placed = p => p.locator('.xt-placed > li').allInnerTexts();

// 금송아지 세 현장을 본문 순서대로 지나 '시내산 수첩으로' (탐험 입구 쪽 길, calf-exit-young.js와 같은 손놀림).
async function calf(p) {
  await p.goto(p.origin + '/index.html#calf');
  await p.locator('.cf-game').waitFor();
  await btn(p, '금고리가 모인 자리 확대').tap();
  for (const side of ['왼쪽', '가운데', '오른쪽']) await btn(p, side + ' 관찰창 문지르기').click();
  await btn(p, '기록하고 휴 부르기').click();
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
  await btn(p, '필름 고정하고 온우 부르기').click();
  for (const title of ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세']) await btn(p, title).tap();
  await btn(p, '현장 수첩에 보관').tap();
  await p.locator('.sf-task-title', {hasText:'모은 세 장의 기록'}).waitFor();
  await btn(p, '시내산 수첩으로').tap();
  await p.waitForFunction(() => location.hash === '#exodus');
  await p.locator('.xt-book').waitFor();
}

async function awayAndBack(browser, origin, {name, age, size, shots}) {
  const {context, p} = await begin(browser, origin, {age, size, trail:{}});
  p.origin = origin;
  await p.goto(origin + '/index.html#exodus');
  await p.getByRole('heading', {name:'완성한 출애굽기 수첩', level:1}).waitFor();
  await btn(p, '열두 기록 복원하기').tap();
  await btn(p, SEA[0]).tap();
  await btn(p, SEA[1]).tap();
  assert.match(await head(p), /기록 복원 · 2 \/ 12$/, name + ' 두 장 꽂음');
  assert.deepEqual(await placed(p), SEA.slice(0, 2), name + ' 꽂은 두 장');
  const before = await saved(p);
  // 봇처럼 위의 '홍해 본편'으로 나갔다가, 시내산 금송아지 현장의 '시내산 수첩으로'로 돌아온다.
  await btn(p, '홍해 본편').tap();
  await p.waitForFunction(() => location.hash === '#redsea');
  await calf(p);
  await p.getByRole('heading', {name:'완성한 출애굽기 수첩', level:1}).waitFor();
  const resume = btn(p, '복원 이어 하기 · 2 / 12');
  assert.equal(await btn(p, '열두 기록 복원하기').count(), 0, name + ' 처음부터 하는 단추가 아님');
  await resume.waitFor({timeout:3000});
  if (shots) {
    await resume.scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(out, '1-시내산수첩-이어하기.jpg'), quality:86});
  }
  await resume.tap();
  assert.match(await head(p), /기록 복원 · 2 \/ 12$/, name + ' 하던 자리');
  assert.deepEqual(await placed(p), SEA.slice(0, 2), name + ' 꽂은 두 장 그대로');
  await btn(p, SEA[2]).tap();
  assert.match(await head(p), /기록 복원 · 3 \/ 12$/, name + ' 셋째 장을 꽂아 이어 감');
  const after = await saved(p);
  for (const key of ['best', 'pages']) assert.deepEqual(after[key], before[key], name + ' 길 잇기 기록 ' + key + ' 그대로');
  assert.equal(after.review, 3, name + ' 저장된 자리');
  if (shots) await p.screenshot({path:path.join(out, '2-셋째장.jpg'), quality:86});
  assert.deepEqual(p.errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

async function bookmark(browser, origin) {
  const name = '8~10세 내 수첩 책갈피';
  const {context, p} = await begin(browser, origin, {age:0, size:{width:390, height:844}, trail:{}});
  await p.goto(origin + '/index.html#exodus');
  await btn(p, '열두 기록 복원하기').tap();
  await btn(p, SEA[0]).tap();
  await btn(p, '내 수첩').tap();
  await btn(p, '복원 이어 하기 · 1 / 12').waitFor();
  await p.reload();
  await btn(p, '복원 이어 하기 · 1 / 12').tap();
  assert.deepEqual(await placed(p), SEA.slice(0, 1), name + ' 한 장 그대로');
  assert.deepEqual(p.errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

async function nothingToResume(browser, origin) {
  for (const [name, trail, label] of [['복원을 마친 수첩', {restored:true}, '열두 기록 다시 섞기'], ['처음 수첩', {}, '열두 기록 복원하기']]) {
    const {context, p} = await begin(browser, origin, {age:0, size:{width:390, height:844}, trail});
    await p.goto(origin + '/index.html#exodus');
    await p.getByRole('heading', {name:'완성한 출애굽기 수첩', level:1}).waitFor();
    await btn(p, label).waitFor();
    assert.equal(await p.getByRole('button', {name:/^복원 이어 하기/}).count(), 0, name + ' 이어 할 자리 없음');
    assert.deepEqual(p.errors, [], name + ' 페이지 오류');
    await context.close();
    console.log(name + ' 통과 (' + label + ')');
  }
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await awayAndBack(browser, origin, {name:'8~10세 홍해로 나갔다 시내산 수첩으로', age:0, size:{width:390, height:844}, shots:true});
    await awayAndBack(browser, origin, {name:'11~13세 홍해로 나갔다 시내산 수첩으로', age:1, size:{width:360, height:740}});
    await bookmark(browser, origin);
    await nothingToResume(browser, origin);
    console.log('엔딩 뒤 열두 기록 복원은 하던 자리를 잃지 않는다 · 5건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
