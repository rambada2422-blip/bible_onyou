// 크리스마스 최종판 (12-17) · 출 19–20 시내산 '말씀 곁에 사진 붙이기'에서 맞는 사진을 붙여 관찰 기록을 마친 그때:
// 8~10세는 금빛 '금송아지 사건으로'가 화면 안에 들어온다 (고침 81부터 11세 이상도). 새 문구 없음.
// 아이 흉내 36~40판에서 찾음: 맞는 사진('멀리 선 백성')을 붙이면 화면을 다시 그려 맨 위(그림·사진 탭·선택 영상)부터 보여 주고,
// 금빛 '금송아지 사건으로'는 '시내산 관찰 기록' 아래 화면 밖이라 봇은 선택 영상과 사진 탭을 오가며 16초씩 헤맸다 (다섯 판 모두).
// 1) 8~10세 원정 (390×844, 360×740)과 탐험 입구 (#sinai): 틀린 사진을 붙이면 마치지 않고, 맞는 사진을 붙인 그때 금빛 단추가 화면 안
//    (금빛 그대로). 사진 탭을 눌러 다시 그리거나 새로 고치면 화면은 맨 위에서 시작한다. 단추를 누르면 금송아지 사건으로 간다.
// 2) 11~13세 (원정과 입구): 고침 81 (12-18)부터 같은 식으로 마친 그때 단추가 화면 안 (화면이 단추까지 내려감).
//    고침 81 전에는 '화면을 옮기지 않는다'를 확인했다. 아이 흉내 95판 (11~13세)이 광야에서 화면 밖 다음 단추를 못 찾아 바꿈.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sinai-exit-young');
const GOLD = 'rgb(244, 203, 134)', EXIT = '금송아지 사건으로';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function play(browser, origin, plan) {
  const {name, age, tour, size} = plan;
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const stop = () => p.evaluate(() => { const s = BO.app2d.state.wilderness; return s.stops[s.stageIds.indexOf('sinai')]; });
  if (tour) {
    // 광야까지 마친 원정 저장을 심고 시내산부터 손가락으로 지나간다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, age}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
    }, {ids:TEN, age});
    await p.goto(origin + '/index.html');
    await p.locator('#title-more').waitFor({state:'attached'});
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.getByRole('heading', {name:'시내산 앞의 진영', level:1}).waitFor();
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(age).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#sinai');
  }
  // 나가는 단추가 화면(과 스크롤 상자) 안에 보이는지, 화면이 얼마나 내려가 있는지.
  // 브라우저는 스크롤을 화면 점 단위로 맞추므로 1px 안쪽의 어긋남은 보이는 것으로 친다.
  const look = () => p.evaluate(async label => {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.trim() === label);
    let seen = false, scroll = Math.round(scrollY);
    if (b) {
      const r = b.getBoundingClientRect();
      seen = r.height > 0 && r.top >= -1 && r.bottom <= innerHeight + 1;
      for (let a = b.parentElement; a; a = a.parentElement) {
        if (a.scrollHeight > a.clientHeight && /(auto|scroll)/.test(getComputedStyle(a).overflowY)) {
          const q = a.getBoundingClientRect();
          if (r.top < q.top - 1 || r.bottom > q.bottom + 1) seen = false;
          scroll += Math.round(a.scrollTop);
        }
      }
    } else {
      const box = document.querySelector('.sf-scroll');
      if (box) scroll += Math.round(box.scrollTop);
    }
    return {found:!!b, seen, scroll, color:b && getComputedStyle(b).backgroundColor,
      title:document.querySelector('.sf-panel .sf-task-title')?.textContent};
  }, EXIT);

  // 세 관측: 큰 장막 → 산 능선 필름 → 멀리 선 백성.
  const board = p.locator('.sf-board');
  const aim = async (x, y) => {
    await board.scrollIntoViewIfNeeded();
    const r = await board.boundingBox();
    await p.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
  };
  await board.waitFor();
  await aim(.14, .62);
  await btn('사진 찍기').tap();
  for (let i = 0; i < 7; i++) await btn('필름 왼쪽').click();
  await btn('관측창 고정').tap();
  await aim(.84, .69);
  await btn('사진 찍기').tap();
  await btn('멀리 선 백성 사진 붙이기').waitFor();
  let v = await look();
  assert.equal(v.found, false, name + ' 사진을 붙이기 전에는 나가는 단추가 없다');
  // 틀린 사진은 마치지 않는다 (화면도 다시 그리지 않는다).
  await btn('산 앞에 친 장막 사진 붙이기').click();
  assert.match(await p.locator('.sf-panel .sf-feedback').innerText(), /19:2/, name + ' 틀린 사진 안내');
  assert.equal((await stop()).phase, 2, name + ' 틀린 사진은 마치지 않는다');
  v = await look();
  assert.equal(v.found, false, name + ' 틀린 사진 뒤에도 나가는 단추가 없다');
  // 맞는 사진을 붙인 그때.
  await btn('멀리 선 백성 사진 붙이기').click();
  await p.locator('.sf-panel .sf-task-title', {hasText:'시내산 관찰 기록'}).waitFor();
  assert.equal((await stop()).phase, 3, name + ' 관찰 기록을 마침');
  v = await look();
  assert.equal(v.color, GOLD, name + ' ' + EXIT + ' 금빛 그대로');
  // 고침 81 (12-18)부터 11~13세도 같다. 전에는 11~13세는 화면을 옮기지 않는지(scroll 0) 확인했다.
  assert.equal(v.seen, true, name + ' 마친 그때 ' + EXIT + ' 단추가 화면 안 ' + JSON.stringify(v));
  assert(v.scroll > 0, name + ' 화면이 단추까지 내려감 ' + JSON.stringify(v));
  if (plan.shots) await p.screenshot({path:path.join(out, '1-마친-그때.jpg'), quality:86});
  // 사진 탭을 눌러 다시 그려도 화면을 옮기지 않는다.
  await btn('산 앞에 친 장막').tap();
  await p.locator('.sf-review button[aria-pressed=true]', {hasText:'산 앞에 친 장막'}).waitFor();
  v = await look();
  assert.equal(v.scroll, 0, name + ' 사진 탭을 누른 뒤 화면은 맨 위 ' + JSON.stringify(v));
  // 새로 고치면 맨 위에서 시작한다 (옮기는 것은 마친 그때뿐).
  await p.reload();
  await p.locator('.sf-panel .sf-task-title', {hasText:'시내산 관찰 기록'}).waitFor();
  v = await look();
  assert.equal(v.scroll, 0, name + ' 새로 고친 뒤 화면은 맨 위 ' + JSON.stringify(v));
  await btn(EXIT).tap();
  await p.locator('.cf-game').waitFor();
  assert.deepEqual(errors, [], name + ' 페이지 오류');
  await context.close();
  console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    const phone = {width:390, height:844}, small = {width:360, height:740};
    await play(browser, origin, {name:'8~10세 원정', age:0, tour:true, size:phone, shots:true});
    await play(browser, origin, {name:'8~10세 원정 작은 화면', age:0, tour:true, size:small});
    await play(browser, origin, {name:'8~10세 입구', age:0, tour:false, size:phone});
    await play(browser, origin, {name:'11~13세 원정', age:1, tour:true, size:phone});
    await play(browser, origin, {name:'11~13세 입구', age:1, tour:false, size:phone});
    console.log('시내산 관찰 기록을 마친 그때 8~10세·11~13세 금빛 금송아지 사건으로가 화면 안 · 5건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
