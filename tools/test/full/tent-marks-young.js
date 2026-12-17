// 크리스마스 최종판 (12-17) · 출 40:34–38 성막의 마지막 장 '구름이 떠오르면': 8~10세는 지금 할 일 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 33판에서 찾음: 성막에 들어오면 선택 활동 '선택 · 돗자리 말고 펴기'의 머리가 가장 큰 금빛이고, 꼭 찍을 두 표식의
// ＋는 어두운 단추였다. 봇은 선택 활동과 선택 장면 (구름 관찰경 96초, 두 돌판 170초)부터 열고 4분이 지나도 표식을 찍지 않았다.
// 1) 8~10세 (탐험 입구의 #tabernacle): 처음 (머문 진영이 보임) ＋만 금빛. 그림을 가운데로 밀면 ＋가 숨고 '머문 때'가 금빛.
//    '떠난 때'를 먼저 눌러도 그 자리의 ＋가 금빛 (어느 표식부터 찍어도 된다). 머문 진영을 찍으면 '떠난 때'가 금빛 (새로 고쳐도 같음),
//    길 위의 행렬까지 찍으면 '타임머신 타고 돌아갈 준비'만 금빛. 그동안 선택 활동 머리, 눌린 때 단추, '수첩 열기'는 금빛이 아니다.
//    연구실에 다녀온 뒤 (trip.arrived)에는 표시를 거두고 원래 색. 단추는 색만 바뀐다 (크기·테·굵기 그대로).
//    34판에서 찾음 (고침 34): 두 번째 ＋를 찍은 뒤 금빛 타임머신 준비 단추가 도장 사진 아래 화면 밖이라 봇이 찾지 못했다.
//    8~10세는 두 표식을 다 찍은 그때 그 단추가 화면 안에 들어오고, 방금 찍은 도장 사진도 보인다
//    (34판처럼 ＋가 화면 가운데쯤일 때 찍는다. 그대로 두면 단추가 화면 아래 밖이다).
// 2) 8~10세 원정 (#road-tent): 같은 차례. 원정 화면으로 나가는 단추는 원래부터 어두운 단추다.
// 3) 11~13세: 금빛 표시 없음 (원래 색: 선택 활동 머리 금빛, 눌린 때 단추 옅은 금빛, ＋ 어두운 색).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/tent-marks-young');
const GOLD = 'rgb(246, 189, 91)', PLAIN = 'rgb(229, 219, 192)', DARK = 'rgb(24, 53, 61)';
const PRIMARY = 'rgb(255, 209, 110)', PRESSED = 'rgb(248, 213, 154)', HEAD = 'rgb(244, 204, 132)';
const PIN = 'rgb(41, 75, 76)', MARKED = 'rgb(116, 86, 58)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const sizes = new Map();

async function play(browser, origin, plan) {
  const {name, tier, tour} = plan;
  const young = tier === 0;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const saved = () => p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord);
  if (tour) {
    // 원정 구간 시험 (road-return.js와 같은 심기): 광야까지 마친 저장으로 성막 구간을 바로 연다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{
        sea:{route:'shelf', light:true, traveler:true, back:0, slips:0},
        desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age:tier});
    await p.goto(origin + '/index.html#road-tent');
  } else {
    await p.goto(origin + '/index.html');
    await btn('소리 끄기').tap().catch(() => {});
    await btn('탐험 시작').tap();
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(origin + '/index.html#tabernacle');
  }
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  const exitLabel = tour ? null : '수첩 열기';
  // 지금 무엇이 금빛인가: 할 일 표시, ＋, '머문 때', '떠난 때', 선택 활동 머리, 타임머신 단추, 수첩으로 나가는 단추.
  const look = () => p.evaluate(async exitLabel => {
    await document.fonts.ready;
    const page = document.querySelector('.tent-page'), pin = page.querySelector('.tent-pin');
    const byText = t => Array.from(page.querySelectorAll('button')).find(b => b.textContent.trim() === t);
    const [still, move] = ['머문 때', '떠난 때'].map(byText);
    const voyage = page.querySelector('.tent-links .xt-primary'), exit = exitLabel && byText(exitLabel);
    const summary = page.querySelector('.tent-packing summary');
    const shown = e => !!e && !e.hidden && e.checkVisibility();
    const part = e => e && {
      text: (e.getAttribute('aria-label') || e.textContent).trim(), shown: shown(e),
      color: getComputedStyle(e).backgroundColor,
      size: ['width', 'height'].map(k => Math.round(e.getBoundingClientRect()[k])).join('x'),
      box: ['borderTopWidth', 'paddingLeft', 'fontWeight'].map(k => getComputedStyle(e)[k]).join(' ')
    };
    // 보이는 단추 가운데 금빛 (지금 할 일 금빛, 원래 금빛 단추, 옅은 금빛 머리·눌린 단추).
    const golds = Array.from(page.querySelectorAll('button,summary')).filter(shown)
      .filter(e => ['rgb(246, 189, 91)', 'rgb(255, 209, 110)', 'rgb(248, 213, 154)', 'rgb(244, 204, 132)'].includes(getComputedStyle(e).backgroundColor))
      .map(e => (e.getAttribute('aria-label') || e.textContent).trim());
    return {
      todo: page.dataset.todo || null, marked: Array.from(page.querySelectorAll('[data-todo]'), e => (e.getAttribute('aria-label') || e.textContent).trim()),
      pin: part(pin), still: part(still), move: part(move), voyage: part(voyage), exit: part(exit), summary: part(summary), golds
    };
  }, exitLabel);
  // 색만 바뀌고 크기·테·굵기는 그대로다 (나이와 할 일에 상관없이 같은 단추는 같은 크기).
  const keep = (v, tag) => {
    for (const k of ['pin', 'still', 'move', 'voyage', 'exit', 'summary']) {
      const e = v[k];
      if (!e || !e.shown) continue;
      const key = (tour ? 'tour ' : '') + e.text;
      const now = e.size + ' / ' + e.box;
      if (!sizes.has(key)) sizes.set(key, now);
      else assert.equal(now, sizes.get(key), tag + e.text + ' 단추 크기·테·굵기 그대로');
    }
  };
  // want: 'pin'(＋), 'camp'('머문 때'), 'road'('떠난 때'), 'voyage'(타임머신 준비), ''(연구실에 다녀옴).
  async function only(want, where, pressed) {
    const v = await look(), tag = name + ' ' + where + ': ';
    const cue = young && want ? want : null;
    assert.equal(v.todo, cue, tag + '할 일 표시 ' + v.todo);
    const label = {pin:v.pin.text, camp:'머문 때', road:'떠난 때', voyage:v.voyage.text}[cue];
    assert.deepEqual(v.marked, cue ? [label] : [], tag + '금빛 표시');
    if (v.pin.shown) assert.equal(v.pin.color, cue === 'pin' ? GOLD : v.pin.text.endsWith('확인') ? MARKED : PIN, tag + v.pin.text + ' 색');
    else assert.notEqual(cue, 'pin', tag + '＋가 숨었는데 ＋가 할 일');
    for (const [k, key] of [['still', 'camp'], ['move', 'road']]) {
      const e = v[k], down = pressed === key;
      const want = cue === key ? GOLD : down ? (cue ? PLAIN : PRESSED) : DARK;
      assert.equal(e.color, want, tag + e.text + ' 색' + (down ? ' (눌림)' : ''));
    }
    assert.equal(v.summary.color, cue ? PLAIN : HEAD, tag + '선택 · 돗자리 말고 펴기 색');
    if (v.voyage.shown) assert.equal(v.voyage.color, PRIMARY, tag + v.voyage.text + ' 색');
    else assert.notEqual(cue, 'voyage', tag + '타임머신 단추가 숨었는데 할 일');
    if (v.exit) assert.equal(v.exit.color, cue ? DARK : PRIMARY, tag + v.exit.text + ' 색');
    // 8~10세: 금빛은 하나뿐이다.
    if (cue) assert.deepEqual(v.golds, [label], tag + '금빛은 하나 ' + JSON.stringify(v.golds));
    keep(v, tag);
    return v;
  }
  const slide = async value => {
    await p.locator('.tent-page > input[type=range]').evaluate((s, value) => {
      s.value = String(value); s.dispatchEvent(new Event('input', {bubbles:true}));
    }, value);
  };
  const pin = () => p.locator('.tent-pin');

  await only('pin', '처음 (머문 진영)', 'camp');
  await shot('1-처음-표식.jpg');
  // 그림을 가운데로 밀면 ＋가 숨는다: 머문 진영으로 돌아갈 '머문 때'.
  await slide(50);
  await only('camp', '그림 가운데');
  // '떠난 때'를 먼저 눌러도 그 자리의 ＋를 찍을 수 있다.
  await btn('떠난 때').tap();
  await only('pin', '떠난 때 먼저', 'road');
  await btn('머문 때').tap();
  await only('pin', '다시 머문 때', 'camp');
  await pin().tap();
  assert.equal((await saved()).campMark, true, name + ' 머문 진영 표식');
  await only('road', '머문 진영을 찍은 뒤', 'camp');
  await shot('2-떠난때.jpg');
  // 새로 고쳐도 같은 할 일이다.
  await p.reload();
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await only('road', '새로 고친 뒤', 'camp');
  await btn('떠난 때').tap();
  await only('pin', '길 위의 행렬', 'road');
  // 34판처럼 그림의 ＋가 화면 가운데쯤일 때 찍는다 (첫 도장 사진은 화면 아래쪽에 보이고, 그 아래는 화면 밖).
  await pin().evaluate(e => e.scrollIntoView({block:'center'}));
  await pin().tap();
  assert.equal((await saved()).roadMark, true, name + ' 길 위의 행렬 표식');
  // 두 표식을 다 찍은 그때 (8~10세): 금빛 타임머신 준비 단추가 스크롤 화면 안에 다 보이고, 방금 찍은 도장 사진도 보인다.
  const view = await p.evaluate(() => {
    const box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
    const page = document.querySelector('.tent-page'), voyage = page.querySelector('.tent-links .xt-primary');
    const print = Array.from(page.querySelectorAll('.tent-print')).find(b => b.textContent.includes('떠난 행렬'));
    return {screen:box(voyage.closest('.xt-scroll')), voyage:box(voyage), print:box(print)};
  });
  if (young) {
    const [top, bottom] = view.screen;
    assert.ok(view.voyage[0] >= top && view.voyage[1] <= bottom, name + ' 두 표식 뒤 타임머신 단추가 화면 안 ' + JSON.stringify(view));
    assert.ok(view.print[1] > top && view.print[0] < bottom, name + ' 두 표식 뒤 방금 찍은 도장 사진이 보임 ' + JSON.stringify(view));
  }
  const both = await only('voyage', '두 표식 뒤', 'road');
  await btn(both.voyage.text).scrollIntoViewIfNeeded();
  await shot('3-돌아갈-준비.jpg');
  if (!tour) {
    // 연구실에 다녀온 뒤 (trip.arrived): 표시를 거두고 원래 색이다.
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.bo_demo_v1);
      s.exodusTrail.tentRecord.trip = {arrived:true};
      localStorage.bo_demo_v1 = JSON.stringify(s);
    });
    await p.reload();
    await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
    const after = await only('', '연구실에 다녀온 뒤', 'road');
    assert.notEqual(after.voyage.text, both.voyage.text, name + ' 연구실에 다녀온 뒤 타임머신 단추 글');
  }
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await p.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await play(browser, origin, {name:'8~10세', tier:0, shots:true});
    await play(browser, origin, {name:'8~10세 원정', tier:0, tour:true});
    await play(browser, origin, {name:'11~13세', tier:1});
    console.log('성막의 마지막 장 8~10세 지금 할 일 하나만 금빛 · 3건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
