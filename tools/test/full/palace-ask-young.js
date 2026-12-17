// 크리스마스 최종판 (12-17, 고침 57 · 12-18, 고침 59) · 모세와 바로의 대화 '단서 맞추기': 맞는 답을 아직 고르지 않았으면 답 단추가 진행 줄 위에 보인다.
// 고침 57은 8~10세만 밀었다. 고침 59 (아이 흉내 55·56판: 11~13세·14~19세 봇도 같은 자리에서 고른 탭만 거듭 누르다 선택 놀이로 빠짐)로 모든 나이로 넓혔다.
// 아이 흉내 51판에서 찾음: 본편 길(벽돌 일터 → 호렙 → '모세를 따라 왕궁으로')로 개구리 장 단서 맞추기에 오자, 390×844에서 질문만 보이고
// 답 단추 둘은 아래 진행 줄 밑에 가려져 잠긴 '다음'만 보였다 (봇은 다른 단추를 맴돌다 나일강 물길 탐험으로 빠졌다).
// 원정의 '떠나라고 한 밤'도 320×568에서 같았다. 고친 뒤에는 읽는 칸을 밀어 답 둘이 진행 줄 위에 오고 질문도 화면 안에 남는다. 새 문구 없음.
// 1) 8~10세 390×844 따로 읽기 개구리 장: 앞 대목에서 '다음' → 질문·답 둘이 화면 안(그 자리를 누르면 그 답), '다음' 잠김
//    → 틀린 답을 누르면 잠긴 채, 맞는 답을 누르면 풀림.
// 2) 8~10세 360×740 틀린 답을 고른 채 그 자리를 다시 열기: 답 둘이 진행 줄 위, '다음' 잠김.
// 3) 8~10세 390×844 맞는 답을 고른 채 다시 열기: 읽는 칸을 밀지 않는다 ('다음'이 풀려 있음).
// 4) 8~10세 390×844 첫째 장 '피로 변한 나일강' 단서 맞추기: 답이 이미 보이므로 읽는 칸을 밀지 않는다.
// 5) 8~10세 320×568 원정 '떠나라고 한 밤' 단서 맞추기: 답 둘이 진행 줄 위 → 맞는 답이면 가족 사진.
// 6) 11~13세 390×844 개구리 장, 7) 14~19세 390×844 개구리 장: 앞 대목에서 '다음' → 질문·답 둘이 진행 줄 위, '다음' 잠김
//    → 틀린 답이면 잠긴 채, 맞는 답이면 풀림 (고침 59. 고침 57 때는 '11~13세는 그대로'를 확인했다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-ask-young');
const DOOR = ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식'];
const FROGS = 1, BLOOD = 0;

async function page(browser, width, height) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  p.setDefaultTimeout(20000);
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
// 따로 읽기: 저장에 왕궁 대화 자리를 넣고 #palace로 연다 (탐험 지도의 '모세와 바로의 대화'와 같은 화면).
async function openPalace(p, origin, {age, chapter, beat, choice}) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({age, chapter, beat, choice}) => {
    const tier = BO.content.tiers[age];
    const palace = {chapter, beat, readChapters:{}};
    if (Number.isInteger(choice)) palace.choice = choice;
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:true, palace}));
  }, {age, chapter, beat, choice});
  await p.goto('about:blank');
  await p.goto(origin + '/index.html#palace');
  await p.locator('.palace-screen').waitFor();
  await p.waitForTimeout(300);
}
const ask = (p, chapter) => p.evaluate(chapter => {
  const beats = BO.palaceChapters[chapter].beats, at = beats.findIndex(b => b.options);
  return {at, words:beats[at].words, answer:beats[at].answer};
}, chapter);
// 읽는 칸·진행 줄·질문·답 단추의 자리와, 답 단추 가운데를 누르면 그 답이 눌리는지.
const geometry = p => p.evaluate(() => {
  const box = n => { const b = n.getBoundingClientRect(); return {top:b.top, bottom:b.bottom}; };
  const scroll = document.querySelector('.palace-scroll'), foot = document.querySelector('.palace-foot');
  const question = document.querySelector('.palace-panel .palace-words');
  const options = [...document.querySelectorAll('.palace-panel .palace-options .palace-option')];
  return {scroll:box(scroll), scrollTop:Math.round(scroll.scrollTop), foot:box(foot), question:box(question), words:question.textContent,
    options:options.map(box), hit:options.map(n => {
      const b = n.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return !!at && n.contains(at);
    })};
});
function seen(g, what) {
  const top = g.scroll.top, bottom = Math.min(g.scroll.bottom, g.foot.top);
  assert.equal(g.options.length, 2, what + ': 답 단추가 둘이 아님');
  g.options.forEach((o, i) => {
    assert.ok(o.top >= top - 0.5 && o.bottom <= bottom + 0.5,
      what + ': 답 ' + (i + 1) + '이 진행 줄 위 읽는 칸 밖 ' + JSON.stringify({option:o, scroll:g.scroll, foot:g.foot, scrollTop:g.scrollTop}));
    assert.equal(g.hit[i], true, what + ': 답 ' + (i + 1) + '의 가운데를 누르면 다른 것이 눌림');
  });
  assert.ok(g.question.top >= top - 0.5 && g.question.bottom <= bottom + 0.5, what + ': 질문이 화면 밖 ' + JSON.stringify(g.question));
}
const option = (p, i) => p.locator('.palace-panel .palace-options .palace-option').nth(i);
// 화면에 보이는 자리 그대로 손가락으로 누른다 (가려진 단추를 끌어올려 누르지 않는다).
async function touch(p, i) {
  const b = await option(p, i).boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await p.waitForTimeout(250);
}

async function frogsArrive(browser, origin) {
  const what = '8~10세 390 개구리 장';
  const p = await page(browser, 390, 844);
  await openPalace(p, origin, {age:0, chapter:FROGS, beat:5});
  const q = await ask(p, FROGS);
  assert.equal(q.at, 6, what + ': 단서 맞추기 자리가 바뀜');
  assert.equal(await p.locator('.palace-panel .palace-options').count(), 0, what + ': 앞 대목에 답 단추가 있음');
  await S.palaceNext(p).tap();
  await p.locator('.palace-panel .palace-options').waitFor();
  await p.waitForTimeout(300);
  const g = await geometry(p);
  assert.equal(g.words, q.words, what + ': 단서 맞추기 질문이 아님');
  seen(g, what);
  assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": 답을 고르기 전에 '다음'이 풀림");
  await p.screenshot({path:path.join(out, '1-개구리-390-단서맞추기.jpg'), quality:86});
  const wrong = q.answer === 0 ? 1 : 0;
  await touch(p, wrong);
  assert.equal(await option(p, wrong).getAttribute('aria-pressed'), 'true', what + ': 틀린 답이 눌리지 않음');
  assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": 틀린 답 뒤 '다음'이 풀림");
  await touch(p, q.answer);
  assert.equal(await option(p, q.answer).getAttribute('aria-pressed'), 'true', what + ': 맞는 답이 눌리지 않음');
  assert.equal(await S.palaceNext(p).isEnabled(), true, what + ": 맞는 답 뒤 '다음'이 잠김");
  await p.screenshot({path:path.join(out, '1-개구리-390-맞는답.jpg'), quality:86});
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + " 앞 대목에서 '다음' → 질문·답 둘 진행 줄 위(읽는 칸 " + g.scrollTop + 'px 밂) → 틀린 답 잠김 → 맞는 답 풀림';
}

async function frogsReopen(browser, origin, {width, height, right}) {
  const what = '8~10세 ' + width + ' 개구리 장 ' + (right ? '맞는' : '틀린') + ' 답을 고른 채 다시 열기';
  const p = await page(browser, width, height);
  await p.goto(origin + '/index.html');
  const q = await ask(p, FROGS);
  const choice = right ? q.answer : q.answer === 0 ? 1 : 0;
  await openPalace(p, origin, {age:0, chapter:FROGS, beat:q.at, choice});
  const g = await geometry(p);
  assert.equal(g.words, q.words, what + ': 단서 맞추기 질문이 아님');
  assert.equal(await option(p, choice).getAttribute('aria-pressed'), 'true', what + ': 고른 답이 표시되지 않음');
  if (right) {
    assert.equal(g.scrollTop, 0, what + ': 읽는 칸을 밂');
    assert.equal(await S.palaceNext(p).isEnabled(), true, what + ": '다음'이 잠김");
  } else {
    seen(g, what);
    assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": '다음'이 풀림");
  }
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + (right ? ' 그대로' : ' 답 둘 진행 줄 위');
}

async function bloodArrive(browser, origin) {
  const what = '8~10세 390 첫째 장';
  const p = await page(browser, 390, 844);
  await p.goto(origin + '/index.html');
  const q = await ask(p, BLOOD);
  await openPalace(p, origin, {age:0, chapter:BLOOD, beat:q.at - 1});
  await S.palaceNext(p).tap();
  await p.locator('.palace-panel .palace-options').waitFor();
  await p.waitForTimeout(300);
  const g = await geometry(p);
  assert.equal(g.words, q.words, what + ': 단서 맞추기 질문이 아님');
  seen(g, what);
  assert.equal(g.scrollTop, 0, what + ': 답이 이미 보이는데 읽는 칸을 밂');
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + ' 답이 이미 보여 그대로';
}

async function midnightTour(browser, origin) {
  const what = '8~10세 320 원정 떠나라고 한 밤';
  const p = await page(browser, 320, 568);
  await p.goto(origin + '/index.html');
  await p.evaluate(() => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true, hail:true, locusts:true, darkness:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:0, sound:false, slots:{0:{done, note:{}, at:'passover', departed:false}}}));
    const tier = BO.content.tiers[0];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  });
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
  await S.passoverRoom(p);
  await S.chapterTitle(p, '떠나라고 한 밤');
  await p.locator('[data-midnight-view=door]').waitFor();
  for (const label of DOOR) await S.button(p, label).tap();
  await S.turn(p);
  if (!(await p.locator('[data-midnight-view=mourn]').count())) {
    await p.locator('.palace-panel .palace-option').first().tap();
    await S.palaceNext(p).tap();
    await p.locator('[data-midnight-view=mourn]').waitFor();
  }
  await S.palaceNext(p).tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
  await S.turn(p); await S.turn(p);
  await p.locator('.palace-panel .palace-options').waitFor();
  await p.waitForTimeout(300);
  const q = await ask(p, 9);
  const g = await geometry(p);
  assert.equal(g.words, q.words, what + ': 단서 맞추기 질문이 아님');
  seen(g, what);
  assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": 답을 고르기 전에 '다음'이 풀림");
  await p.screenshot({path:path.join(out, '2-떠나라고한밤-320-단서맞추기.jpg'), quality:86});
  await touch(p, q.answer);
  await p.locator('[data-midnight-view=family]').waitFor();
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + ' 질문·답 둘 진행 줄 위(읽는 칸 ' + g.scrollTop + 'px 밂) → 맞는 답이면 가족 사진';
}

async function olderFrogs(browser, origin, age) {
  const what = ['8~10세', '11~13세', '14~19세'][age] + ' 390 개구리 장';
  const p = await page(browser, 390, 844);
  await p.goto(origin + '/index.html');
  const q = await ask(p, FROGS);
  await openPalace(p, origin, {age, chapter:FROGS, beat:q.at - 1});
  assert.equal(await p.locator('.palace-panel .palace-options').count(), 0, what + ': 앞 대목에 답 단추가 있음');
  await S.palaceNext(p).tap();
  await p.locator('.palace-panel .palace-options').waitFor();
  await p.waitForTimeout(300);
  const g = await geometry(p);
  assert.equal(g.words, (await ask(p, FROGS)).words, what + ': 단서 맞추기 질문이 아님');
  seen(g, what);
  assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": 답을 고르기 전에 '다음'이 풀림");
  await p.screenshot({path:path.join(out, '3-개구리-390-' + ['', '11-13세', '14-19세'][age] + '-단서맞추기.jpg'), quality:86});
  const wrong = q.answer === 0 ? 1 : 0;
  await touch(p, wrong);
  assert.equal(await option(p, wrong).getAttribute('aria-pressed'), 'true', what + ': 틀린 답이 눌리지 않음');
  assert.equal(await S.palaceNext(p).isDisabled(), true, what + ": 틀린 답 뒤 '다음'이 풀림");
  await touch(p, q.answer);
  assert.equal(await option(p, q.answer).getAttribute('aria-pressed'), 'true', what + ': 맞는 답이 눌리지 않음');
  assert.equal(await S.palaceNext(p).isEnabled(), true, what + ": 맞는 답 뒤 '다음'이 잠김");
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + " 앞 대목에서 '다음' → 질문·답 둘 진행 줄 위(읽는 칸 " + g.scrollTop + 'px 밂) → 틀린 답 잠김 → 맞는 답 풀림';
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    lines.push(await frogsArrive(browser, origin));
    lines.push(await frogsReopen(browser, origin, {width:360, height:740, right:false}));
    lines.push(await frogsReopen(browser, origin, {width:390, height:844, right:true}));
    lines.push(await bloodArrive(browser, origin));
    lines.push(await midnightTour(browser, origin));
    lines.push(await olderFrogs(browser, origin, 1));
    lines.push(await olderFrogs(browser, origin, 2));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('왕궁 대화 단서 맞추기 답 단추 진행 줄 위 (8~10세 · 11~13세 · 14~19세) · 7건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
