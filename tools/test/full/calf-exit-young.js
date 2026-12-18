// 크리스마스 최종판 (12-17) · 출 32 금송아지 사건의 세 현장을 다 마친 그때: 8~10세는 금빛 나가는 단추가 화면 안에 들어온다 (고침 81부터 11세 이상도). 새 문구 없음.
// 아이 흉내 32·36~39판에서 찾음: '현장 수첩에 보관'을 누르면 화면을 다시 그려 맨 위(장면 탭·두루마리)부터 보여 주고,
// 금빛 '성막으로 떠나기'(원정) 또는 '시내산 수첩으로'(탐험 입구)는 현장 그림 아래 화면 밖이라 봇은 장면 탭과 두루마리를 오가며 20~33초를 헤맸다.
// 1) 8~10세 원정 (390×844, 360×740): 세 기록을 다 마친 그때 '성막으로 떠나기'가 화면 안 (금빛 그대로). 새로 고치면 화면은 맨 위에서 시작한다.
//    장면 탭을 눌러 다시 그려도 화면을 옮기지 않는다. 단추를 누르면 원정의 시내산 사진 카드로 간다.
// 2) 8~10세 탐험 입구 (#calf): '시내산 수첩으로'가 같은 식으로 화면 안.
// 3) 11~13세 (원정과 입구): 고침 81 (12-18)부터 같은 식으로 화면 안 (화면이 단추까지 내려감).
//    고침 81 전에는 '화면을 옮기지 않는다'를 확인했다. 아이 흉내 95판 (11~13세)이 광야에서 화면 밖 다음 단추를 못 찾아 바꿈.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/calf-exit-young');
const GOLD = 'rgb(244, 203, 134)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function play(browser, origin, plan) {
  const {name, age, tour, size} = plan;
  const exit = tour ? '성막으로 떠나기' : '시내산 수첩으로';
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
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
    await R.sinai(p, {});
    await btn('금송아지 사건으로').tap();
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(age).tap();
    await btn('출발 준비 완료').tap();
    await p.goto(origin + '/index.html#calf');
  }
  await p.locator('.cf-game').waitFor();
  // 나가는 단추가 화면(과 스크롤 상자) 안에 보이는지, 화면이 얼마나 내려가 있는지.
  // 브라우저는 스크롤을 화면 점 단위로 맞추므로 1px 안쪽의 어긋남(입구 화면에서 0.3px)은 보이는 것으로 친다.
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
    }
    return {found: !!b, seen, scroll, color: b && getComputedStyle(b).backgroundColor,
      title: document.querySelector('.sf-task-title')?.textContent};
  }, exit);

  // 금고리 → 깨진 두 돌판(필름) → 다시 나아가는 모세, 본문 순서대로.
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
  for (const title of ['백성이 가져온 금고리', '산 아래 깨진 두 돌판', '다시 나아가는 모세']) await btn(title).tap();
  // 둘째 기록을 마친 뒤(셋째 현장)는 화면을 옮기지 않는다 (나가는 단추가 아직 없다).
  let v = await look();
  assert.equal(v.found, false, name + ' 셋째 현장에서는 나가는 단추가 없다');
  await btn('현장 수첩에 보관').tap();
  await p.locator('.sf-task-title', {hasText:'모은 세 장의 기록'}).waitFor();
  v = await look();
  assert.equal(v.color, GOLD, name + ' ' + exit + ' 금빛 그대로');
  // 고침 81 (12-18)부터 11~13세도 같다. 전에는 11~13세는 화면을 옮기지 않는지(scroll 0) 확인했다.
  assert.equal(v.seen, true, name + ' 세 기록을 다 마친 그때 ' + exit + ' 단추가 화면 안 ' + JSON.stringify(v));
  assert(v.scroll > 0, name + ' 화면이 단추까지 내려감 ' + JSON.stringify(v));
  if (plan.shots) await p.screenshot({path:path.join(out, '1-다-마친-그때.jpg'), quality:86});
  // 장면 탭을 눌러 다시 그려도 화면을 옮기지 않는다.
  await btn('진영에서').tap();
  await p.locator('.cf-views button[aria-pressed=true]', {hasText:'진영에서'}).waitFor();
  v = await look();
  assert.equal(v.scroll, 0, name + ' 장면 탭을 누른 뒤 화면은 맨 위 ' + JSON.stringify(v));
  // 새로 고치면 맨 위에서 시작한다 (옮기는 것은 다 마친 그때뿐).
  await p.reload();
  await p.locator('.sf-task-title', {hasText:'모은 세 장의 기록'}).waitFor();
  v = await look();
  assert.equal(v.scroll, 0, name + ' 새로 고친 뒤 화면은 맨 위 ' + JSON.stringify(v));
  await btn(exit).tap();
  if (tour) await p.locator('#road-sinai-card').waitFor();
  else await p.waitForFunction(() => location.hash === '#exodus');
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
    console.log('금송아지 세 기록을 마친 그때 8~10세·11~13세 나가는 단추가 화면 안 · 5건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
