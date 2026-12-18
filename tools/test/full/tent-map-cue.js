// 크리스마스 최종판 (12-18, 고침 87) · 출 40:34–38 성막의 마지막 장 '구름이 떠오르면'. 새 문구 없음.
// 아이 흉내 99판 (14~19세, 원정 길)에서 찾음: 구름 관찰경에서 두 때를 찍은 뒤 금빛 '지도에서 두 때 찾기'를 누르면 창이 닫히고
// 관찰경 단추로 돌아와, 봇은 그 단추로 관찰경을 네 번 다시 열었다. 그 뒤 선택 장면 (두 돌판 약 6분)과 '머문 때'·'떠난 때'만 오가며
// 꼭 찍을 두 표식 중 하나만 찍은 채, 성막에 들어온 지 약 8분 뒤 멈췄다. 11세 이상은 지도의 ＋·때 단추·타임머신 단추에 표시가 없다.
// 1) 14~19세 원정 (#road-tent, 390×844): '지도 보기'로 닫으면 전과 같다 (관찰경 단추로, 표시 없음). 두 때를 찍어 둔 관찰경에서
//    '지도에서 두 때 찾기'를 누르면 창이 닫히고 지도의 ＋가 화면 안 (위 띠에 가리지 않음), 초점은 ＋, 그때부터 8~10세와 같은 표시
//    (＋ 금빛 → '떠난 때' → ＋ → '타임머신 귀환 준비', 금빛 표시는 늘 하나). 두 표식을 다 찍은 그때 타임머신 단추가 화면 안.
// 2) 11~13세 (#tabernacle, 360×740): 처음은 원래 색. 머문 진영에서 '떠난 때'를 누르면 (자리를 옮김) 그대로이고,
//    길 위의 행렬 ＋가 보이는데 '떠난 때'를 다시 누르면 그 ＋가 금빛.
// 3) 11~13세 (#tabernacle, 390×844): 돗자리 짝 찾기의 답으로 '머문 때'를 누르면 표시를 켜지 않는다. 짝 찾기 창을 닫은 뒤
//    머문 진영의 ＋가 보이는데 '머문 때'를 누르면 ＋가 금빛.
// 4) 14~19세 (#tabernacle, 360×740): 표시 없이 (밀대로 옮겨) 두 표식을 다 찍으면 그때 '타임머신 귀환 준비'가 화면 안.
//    표시는 켜지지 않는다 (원래 색).
// 5) 8~10세 (#tabernacle, 360×740): '지도에서 두 때 찾기'를 누르면 금빛 ＋가 화면 안, 초점은 ＋ (전에는 관찰경 단추).
// 6) 14~19세 가로 844×390 (#tabernacle): '지도에서 두 때 찾기' 뒤 ＋가 화면 안, 초점은 ＋.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/tent-map-cue');
const GOLD = 'rgb(246, 189, 91)', PIN = 'rgb(41, 75, 76)', PRIMARY = 'rgb(255, 209, 110)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function start(browser, origin, plan) {
  const {tier, tour, width = 360, height = 740} = plan;
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  if (tour) {
    // 원정 구간 시험 (tent-marks-young.js와 같은 심기): 광야까지 마친 저장으로 성막 구간을 바로 연다.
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
    await p.getByRole('button', {name:'소리 끄기', exact:true}).tap().catch(() => {});
    await p.getByRole('button', {name:'탐험 시작', exact:true}).tap();
    await p.locator('.tier').nth(tier).tap();
    await p.getByRole('button', {name:'출발 준비 완료', exact:true}).tap();
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(origin + '/index.html#tabernacle');
  }
  const heading = () => p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await heading();
  const t = {
    p, errors,
    btn: label => p.getByRole('button', {name:label, exact:true}),
    pin: () => p.locator('.tent-pin'),
    saved: () => p.evaluate(() => JSON.parse(localStorage.bo_demo_v1).exodusTrail.tentRecord),
    // 성막 기록에 심고 새로 연다 (구름 관찰경의 두 때, 돗자리에서 살핀 사람들).
    async seed(record) {
      await p.evaluate(record => {
        const s = JSON.parse(localStorage.bo_demo_v1);
        s.exodusTrail.tentRecord = Object.assign(s.exodusTrail.tentRecord || {}, record);
        localStorage.bo_demo_v1 = JSON.stringify(s);
      }, record);
      await p.reload(); await heading();
    },
    async slide(value) {
      await p.locator('.tent-page > input[type=range]').evaluate((s, value) => {
        s.value = String(value); s.dispatchEvent(new Event('input', {bubbles:true}));
      }, value);
    },
    // 지금 표시와 ＋·타임머신 단추가 화면 안에 보이는지 (위 띠에 가리지 않고 그 자리에서 눌리는지).
    look: () => p.evaluate(() => {
      const page = document.querySelector('.tent-page'), pin = page.querySelector('.tent-pin');
      const voyage = page.querySelector('.tent-links .xt-primary');
      const seen = e => {
        if (!e || e.hidden || !e.checkVisibility()) return false;
        const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.top >= 0 && r.bottom <= innerHeight && !!hit && e.contains(hit);
      };
      const a = document.activeElement;
      return {
        todo: page.dataset.todo || null,
        marked: Array.from(page.querySelectorAll('[data-todo]'), e => (e.getAttribute('aria-label') || e.textContent).trim()),
        pin: (pin.getAttribute('aria-label') || '').trim(), pinColor: getComputedStyle(pin).backgroundColor, pinSeen: seen(pin),
        voyage: voyage.hidden ? '' : voyage.textContent.trim(), voyageColor: getComputedStyle(voyage).backgroundColor, voyageSeen: seen(voyage),
        focus: a === pin ? 'pin' : a?.classList.contains('cl-open') ? 'cl-open' : (a?.textContent || a?.tagName || '').trim().slice(0, 24)
      };
    }),
    // 구름 관찰경을 열고 (두 때를 심어 둔 경우 영상이 두 장을 다시 그릴 때까지) 기다린다.
    async observe() {
      await p.locator('.cl-open').tap();
      await p.locator('.cl-view').waitFor();
      await p.locator('.cl-snap:enabled').waitFor();
    },
    async closeBy(label) {
      await p.getByRole('button', {name:label, exact:true}).tap();
      await p.locator('.cl-view').waitFor({state:'detached'});
      await p.waitForTimeout(250);
    },
    async shot(file) { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:84}); },
    async end(name) { assert.deepEqual(errors, [], name + ' 페이지 오류'); await p.close(); console.log(name + ' 통과'); }
  };
  return t;
}

// 1) 14~19세 원정: '지도 보기'는 전과 같고, '지도에서 두 때 찾기'부터 지도의 할 일 표시.
async function tourObserve(browser, origin) {
  const name = '14~19세 원정 390×844';
  const t = await start(browser, origin, {tier:2, tour:true, width:390, height:844, shots:true});
  await t.seed({cloudCuts:[0.5, 4]});
  let v = await t.look();
  assert.equal(v.todo, null, name + ' 처음은 표시 없음');
  assert.equal(v.pinColor, PIN, name + ' 처음 ＋는 원래 색');
  await t.observe();
  await t.closeBy('지도 보기');
  v = await t.look();
  assert.equal(v.focus, 'cl-open', name + " '지도 보기'로 닫으면 관찰경 단추로 (전과 같음) " + v.focus);
  assert.equal(v.todo, null, name + " '지도 보기' 뒤에도 표시 없음");
  await t.observe();
  assert.equal((await t.btn('지도에서 두 때 찾기').textContent()).trim(), '지도에서 두 때 찾기');
  await t.closeBy('지도에서 두 때 찾기');
  v = await t.look();
  assert.equal(v.focus, 'pin', name + " '지도에서 두 때 찾기' 뒤 초점은 지도의 ＋ (고침 87) " + v.focus);
  assert.ok(v.pinSeen, name + " '지도에서 두 때 찾기' 뒤 ＋가 화면 안 " + JSON.stringify(v));
  assert.equal(v.todo, 'pin', name + " '지도에서 두 때 찾기' 뒤 할 일 표시 (고침 87)");
  assert.deepEqual(v.marked, [v.pin], name + ' 금빛 표시는 ＋ 하나');
  assert.equal(v.pinColor, GOLD, name + ' ＋ 금빛');
  await t.shot('1-지도에서두때찾기-뒤.jpg');
  await t.pin().tap();
  assert.equal((await t.saved()).campMark, true, name + ' 머문 진영 표식');
  v = await t.look();
  assert.deepEqual([v.todo, v.marked], ['road', ['떠난 때']], name + " 머문 진영 뒤 '떠난 때' 금빛");
  await t.btn('떠난 때').tap();
  v = await t.look();
  assert.deepEqual([v.todo, v.marked], ['pin', [v.pin]], name + ' 떠난 때 뒤 길 위의 ＋ 금빛');
  await t.pin().evaluate(e => e.scrollIntoView({block:'center'}));
  await t.pin().tap();
  assert.equal((await t.saved()).roadMark, true, name + ' 길 위의 행렬 표식');
  v = await t.look();
  assert.equal(v.voyage, '타임머신 귀환 준비', name + ' 타임머신 단추 글');
  assert.deepEqual([v.todo, v.marked], ['voyage', ['타임머신 귀환 준비']], name + ' 두 표식 뒤 타임머신 단추에 표시');
  assert.ok(v.voyageSeen, name + ' 두 표식을 다 찍은 그때 타임머신 단추가 화면 안 ' + JSON.stringify(v));
  await t.shot('2-두표식-뒤.jpg');
  await t.end(name);
}

// 2) 11~13세: 같은 때 단추를 다시 누르면 (그 ＋가 보이고 아직 안 찍음) 표시.
async function pressAgain(browser, origin) {
  const name = '11~13세 360×740';
  const t = await start(browser, origin, {tier:1});
  let v = await t.look();
  assert.deepEqual([v.todo, v.pinColor], [null, PIN], name + ' 처음은 원래 색');
  await t.btn('떠난 때').tap();
  v = await t.look();
  assert.equal(v.todo, null, name + " 머문 진영에서 '떠난 때' (자리를 옮김)는 표시 없음");
  assert.match(v.pin, /길 위의 행렬/);
  await t.btn('떠난 때').tap();
  v = await t.look();
  assert.equal(v.todo, 'pin', name + " 길 위의 ＋가 보이는데 '떠난 때'를 다시 누르면 할 일 표시 (고침 87)");
  assert.deepEqual(v.marked, [v.pin], name + ' 금빛 표시는 ＋ 하나');
  assert.equal(v.pinColor, GOLD, name + ' ＋ 금빛');
  await t.end(name);
}

// 3) 11~13세: 돗자리 짝 찾기의 답은 세지 않는다.
async function matchAnswer(browser, origin) {
  const name = '11~13세 짝 찾기 390×844';
  const t = await start(browser, origin, {tier:1, width:390, height:844});
  await t.seed({people:{camp:true}});
  await t.p.locator('.tent-packing summary').tap();
  await t.p.locator('[data-sample=camp]').tap();
  await t.p.locator('.tent-match').waitFor();
  await t.btn('머문 때').tap();
  assert.match(await t.p.locator('.tent-match').innerText(), /장막 곁 그림과 맞아요/, name + ' 짝 찾기 답');
  let v = await t.look();
  assert.equal(v.todo, null, name + " 짝 찾기의 답으로 누른 '머문 때'는 표시를 켜지 않음");
  await t.btn('그림 고르기').tap();
  await t.p.locator('.tent-match').waitFor({state:'hidden'});
  await t.btn('머문 때').tap();
  v = await t.look();
  assert.equal(v.todo, 'pin', name + " 짝 찾기 창을 닫은 뒤 머문 진영 ＋가 보이는데 '머문 때' → 할 일 표시 (고침 87)");
  assert.equal(v.pinColor, GOLD, name + ' ＋ 금빛');
  await t.end(name);
}

// 4) 14~19세: 표시 없이 두 표식을 다 찍은 그때 타임머신 단추가 화면 안 (모든 나이).
async function bothMarks(browser, origin) {
  const name = '14~19세 360×740';
  const t = await start(browser, origin, {tier:2});
  await t.pin().tap();
  assert.equal((await t.saved()).campMark, true, name + ' 머문 진영 표식');
  await t.slide(100);
  await t.pin().evaluate(e => e.scrollIntoView({block:'center'}));
  await t.pin().tap();
  assert.equal((await t.saved()).roadMark, true, name + ' 길 위의 행렬 표식');
  const v = await t.look();
  assert.equal(v.todo, null, name + ' 밀대와 ＋만 쓰면 표시 없음 (원래 색)');
  assert.equal(v.voyageColor, PRIMARY, name + ' 타임머신 단추 원래 색');
  assert.ok(v.voyageSeen, name + ' 두 표식을 다 찍은 그때 타임머신 귀환 준비가 화면 안 (고침 87) ' + JSON.stringify(v));
  await t.end(name);
}

// 5) 8~10세, 6) 14~19세 가로: '지도에서 두 때 찾기' 뒤 지도의 ＋.
async function youngMap(browser, origin, plan) {
  const t = await start(browser, origin, plan);
  await t.seed({cloudCuts:[0.5, 4]});
  await t.observe();
  await t.closeBy('지도에서 두 때 찾기');
  const v = await t.look();
  assert.equal(v.focus, 'pin', plan.name + " '지도에서 두 때 찾기' 뒤 초점은 지도의 ＋ " + v.focus);
  assert.ok(v.pinSeen, plan.name + ' ＋가 화면 안 ' + JSON.stringify(v));
  assert.deepEqual([v.todo, v.pinColor], ['pin', GOLD], plan.name + ' ＋ 금빛');
  await t.end(plan.name);
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await tourObserve(browser, origin);
    await pressAgain(browser, origin);
    await matchAnswer(browser, origin);
    await bothMarks(browser, origin);
    await youngMap(browser, origin, {name:'8~10세 360×740', tier:0});
    await youngMap(browser, origin, {name:'14~19세 가로 844×390', tier:2, width:844, height:390});
    console.log("성막의 마지막 장 '지도에서 두 때 찾기' 뒤 지도의 ＋, 11세 이상은 그때나 같은 때 단추를 다시 누르면 할 일 표시, 두 표식 뒤 타임머신 단추 화면 안 · 6건 · no errors");
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
