// 크리스마스 최종판 (12-18, 고침 60) · 모세와 바로의 대화 '어떻게 될지 예상하기': 예상을 고르기 전에 누르면 예상 답 둘이 진행 줄 위로 오고 잠깐 깜빡인다.
// 아이 흉내 57판 (11~13세)에서 찾음: 여덟째 재앙 장 '해를 가린 메뚜기 떼'의 영상 대목에서 진한 '어떻게 될지 예상하기'를 눌러도
// 첫 답에 초점만 옮겨 화면이 그대로였고, 둘째 답은 아래 진행 줄 밑에 가려져 봇이 이 단추만 거듭 누르다 바람 단추로 맴돌았다
// (8~10세 52판도 장마다 세 번씩 헛누름). 고친 뒤에는 누르면 질문과 답 둘이 진행 줄 위에 오고 답 단추가 잠깐 깜빡인다. 새 문구 없음.
// 1) 11~13세 390×844 메뚜기 장: 누르기 전 둘째 답이 진행 줄 밑(이 크기에서 가려지는지 기록) → 누르면 질문·답 둘이 진행 줄 위,
//    답 두 단추에 깜빡임 표시, 아직 영상이 열리지 않음 → 답을 누르면 그 답이 눌리고 단추가 영상 보기로 바뀜.
// 2) 8~10세 390×844 메뚜기 장, 3) 14~19세 360×740 파리 장: 같은 확인.
// 4) 11~13세 390×844 메뚜기 장에서 예상을 고른 채 다시 열기: 단추는 영상 보기이고, 누르면 영상이 열린다 (예상 단계를 다시 거치지 않음).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/palace-predict-press');
const FLIES = 3, LOCUST = 7;
const ASK = '어떻게 될지 예상하기';

async function page(browser, width, height) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  p.setDefaultTimeout(20000);
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  return p;
}
// 따로 읽기: 저장에 왕궁 대화 자리를 넣고 #palace로 연다 (탐험 지도의 '모세와 바로의 대화'와 같은 화면).
async function openPalace(p, origin, {age, chapter, beat, guess}) {
  await p.goto(origin + '/index.html');
  await p.evaluate(({age, chapter, beat, guess}) => {
    const tier = BO.content.tiers[age];
    const palace = {chapter, beat, readChapters:{}};
    if (Number.isInteger(guess)) { palace.filmGuesses = []; palace.filmGuesses[chapter] = guess; }
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:true, palace}));
  }, {age, chapter, beat, guess});
  await p.goto('about:blank');
  await p.goto(origin + '/index.html#palace');
  await p.locator('.palace-screen').waitFor();
  await p.waitForTimeout(400);
}
// 예상을 먼저 묻는 영상 대목 (앞 대목이 단서 맞추기가 아닌 것).
const filmBeat = (p, chapter) => p.evaluate(chapter => {
  const beats = BO.palaceChapters[chapter].beats;
  const at = beats.findIndex((b, i) => b.film && !beats[i - 1]?.options);
  return {at, question:BO.palaceWatchScenes[chapter].question, guesses:BO.palaceWatchScenes[chapter].guesses};
}, chapter);
const geometry = p => p.evaluate(() => {
  const box = n => { const b = n.getBoundingClientRect(); return {top:Math.round(b.top), bottom:Math.round(b.bottom)}; };
  const scroll = document.querySelector('.palace-scroll'), foot = document.querySelector('.palace-foot');
  const question = document.querySelector('.palace-panel .palace-question');
  const options = [...document.querySelectorAll('.palace-panel .palace-options .palace-option')];
  return {scroll:box(scroll), scrollTop:Math.round(scroll.scrollTop), foot:box(foot), question:question && box(question),
    words:question && question.textContent, options:options.map(box), nudged:options.map(n => n.classList.contains('nudge')),
    hit:options.map(n => {
      const b = n.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return !!at && n.contains(at);
    })};
});
// 이 장의 영상 재생기 (aria-label '장 제목 영상')에 걸린 주소들. 예상을 고르기 전에는 비어 있어야 한다.
const filmSrc = (p, chapter) => p.evaluate(chapter => {
  const label = BO.palaceChapters[chapter].title + ' 영상';
  return [...document.querySelectorAll('video')].filter(v => v.getAttribute('aria-label') === label).map(v => v.getAttribute('src') || '');
}, chapter);
const above = (g, o) => o.top >= g.scroll.top - 0.5 && o.bottom <= Math.min(g.scroll.bottom, g.foot.top) + 0.5;
const play = p => p.locator('.palace-foot .palace-film-play');
const option = (p, i) => p.locator('.palace-panel .palace-options .palace-option').nth(i);
async function touch(p, locator) {
  const b = await locator.boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await p.waitForTimeout(300);
}

async function pressAsk(browser, origin, {age, chapter, width, height, name, shot}) {
  const what = name + ' ' + width + '×' + height;
  const p = await page(browser, width, height);
  await p.goto(origin + '/index.html');
  const f = await filmBeat(p, chapter);
  assert.ok(f.at > 0, what + ': 예상을 묻는 영상 대목이 없음');
  await openPalace(p, origin, {age, chapter, beat:f.at});
  assert.equal((await play(p).textContent()).trim(), ASK, what + ': 진행 줄 단추가 예상하기가 아님');
  const before = await geometry(p);
  assert.equal(before.words, f.question, what + ': 예상 질문이 아님');
  const hiddenBefore = before.options.filter(o => !above(before, o)).length;
  await touch(p, play(p));
  await p.waitForTimeout(200);
  const g = await geometry(p);
  assert.equal(g.options.length, 2, what + ': 예상 답이 둘이 아님');
  g.options.forEach((o, i) => {
    assert.ok(above(g, o), what + ": '" + ASK + "'를 누른 뒤 답 " + (i + 1) + '이 진행 줄 위 읽는 칸 밖 ' + JSON.stringify({option:o, scroll:g.scroll, foot:g.foot, scrollTop:g.scrollTop}));
    assert.equal(g.hit[i], true, what + ': 답 ' + (i + 1) + '의 가운데를 누르면 다른 것이 눌림');
  });
  assert.ok(above(g, g.question), what + ': 예상 질문이 화면 밖 ' + JSON.stringify(g.question));
  assert.deepEqual(g.nudged, [true, true], what + ': 답 단추가 깜빡이지 않음');
  assert.deepEqual((await filmSrc(p, chapter)).filter(Boolean), [], what + ': 예상 전에 영상이 열림');
  assert.equal((await play(p).textContent()).trim(), ASK, what + ': 답을 고르기 전에 단추가 바뀜');
  if (shot) await p.screenshot({path:path.join(out, shot), quality:86});
  await touch(p, option(p, 1));
  assert.equal(await option(p, 1).getAttribute('aria-pressed'), 'true', what + ': 고른 예상이 표시되지 않음');
  const label = (await play(p).textContent()).trim();
  assert.notEqual(label, ASK, what + ': 예상을 고른 뒤에도 단추가 예상하기');
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + ' 누르기 전 진행 줄 밑 답 ' + hiddenBefore + '개 → 누르면 질문·답 둘 진행 줄 위 (읽는 칸 ' + (g.scrollTop - before.scrollTop) + 'px 밂), 깜빡임 → 답 고르면 \'' + label + "'";
}

async function pickedReopen(browser, origin) {
  const what = '11~13세 390×844 메뚜기 장 예상을 고른 채 다시 열기';
  const p = await page(browser, 390, 844);
  await p.goto(origin + '/index.html');
  const f = await filmBeat(p, LOCUST);
  await openPalace(p, origin, {age:1, chapter:LOCUST, beat:f.at, guess:0});
  const label = (await play(p).textContent()).trim();
  assert.notEqual(label, ASK, what + ': 예상을 고른 기록이 있는데 단추가 예상하기');
  assert.equal(await option(p, 0).getAttribute('aria-pressed'), 'true', what + ': 고른 예상이 표시되지 않음');
  assert.deepEqual((await filmSrc(p, LOCUST)).filter(Boolean), [], what + ': 누르기 전에 영상이 열림');
  await touch(p, play(p));
  await p.waitForFunction(chapter => {
    const label = BO.palaceChapters[chapter].title + ' 영상';
    return [...document.querySelectorAll('video')].some(v => v.getAttribute('aria-label') === label && v.getAttribute('src'));
  }, LOCUST, {timeout:10000});
  assert.equal(await p.locator('.palace-panel .palace-option.nudge').count(), 0, what + ': 영상 단추를 눌렀는데 답 단추가 깜빡임');
  assert.deepEqual(p.errors, []);
  await p.close();
  return what + ": '" + label + "' → 영상 열림";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  const lines = [];
  try {
    lines.push(await pressAsk(browser, origin, {age:1, chapter:LOCUST, width:390, height:844, name:'11~13세 메뚜기 장', shot:'1-메뚜기-390-11~13세-예상하기.jpg'}));
    lines.push(await pressAsk(browser, origin, {age:0, chapter:LOCUST, width:390, height:844, name:'8~10세 메뚜기 장', shot:'2-메뚜기-390-8~10세-예상하기.jpg'}));
    lines.push(await pressAsk(browser, origin, {age:2, chapter:FLIES, width:360, height:740, name:'14~19세 파리 장', shot:'3-파리-360-14~19세-예상하기.jpg'}));
    lines.push(await pickedReopen(browser, origin));
  } finally {
    await browser.close();
  }
  lines.forEach((line, i) => console.log(i + 1 + ' ' + line));
  console.log("왕궁 대화 '어떻게 될지 예상하기' 누르면 예상 답 둘 진행 줄 위·깜빡임 (11~13세 · 8~10세 · 14~19세) · " + lines.length + '건 · no errors');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
