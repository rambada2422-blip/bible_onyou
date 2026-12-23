// 크리스마스 최종판 (12-17) · 출 14–15 홍해 '홍해를 건넌 뒤' 일지 (8~10세): 소고를 마치고 일지를 연 그때 금빛 나가는 단추가 화면 안에 온다.
// 아이 흉내 27·44·46판에서 찾음: 일지를 열면 금빛 '수르 광야로 떠나기'(원정)·'마라로 떠나기'(탐험 입구)는 이야기 카드 아래 화면 밖이고,
// 보이는 곳에는 '홍해 다시 목격하기'뿐이라 봇은 바다를 처음부터 다시 건넜다 (46판 약 26초 되돌아감).
//   1) 8~10세: 일지를 연 그때 금빛 나가는 단추가 화면 안이고 금빛이다. 단추를 맨 위로 올리지 않는다 (원정은 여정 기록 줄도 화면 안).
//   2) 화면이 움직여도 초점은 제목(h1)에 남는다. 일지의 단추와 글은 그대로다.
//   3) 원정(390·320, 움직임 줄이기)과 탐험 입구에서 같다.
//   4) 다시 켜서 연 일지는 맨 위다. 11~13세는 일지를 연 그때도 맨 위 그대로다.
// 새 문구 없음.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-journal-exit-young');
const GOLD = 'rgb(244, 197, 111)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DRUM = {chapter:2, view:'camp', seen:3, distance:100, returned:true, beat:0, finished:false};
const BEATS = ['가운데 치기', '가장자리 치기', '가운데 치기'];
const SETTLE = 1500;   // 부드럽게 내려가는 시간을 넉넉히 기다린다

async function play(browser, origin, plan) {
  const {name, tier, tour, size, motion = 'no-preference'} = plan;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR', reducedMotion:motion});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const exit = btn(tour ? '수르 광야로 떠나기' : '마라로 떠나기');
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const inView = x => x.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + .5 && r.height > 0; });
  const top = () => p.locator('.rs-screen .rs-scroll').evaluate(e => Math.round(e.scrollTop));
  const look = () => p.evaluate(() => {
    const screen = document.querySelector('.rs-screen');
    return {
      buttons: [...screen.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean).length,
      words: screen.innerText.replace(/\s+/g, ' ').trim().length,
      focus: document.activeElement?.tagName + ' ' + (document.activeElement?.textContent || '').trim()
    };
  });
  const journal = async () => {
    await p.getByRole('heading', {name:'홍해를 건넌 뒤', level:1}).waitFor();
    await exit.waitFor({state:'attached'});
    if (tour) await p.locator('#road-reward').waitFor();
  };
  const reopen = async () => {
    await p.goto('about:blank');
    await p.goto(origin + '/index.html#' + (tour ? 'road-sea' : 'redsea'));
    await journal();
    await p.waitForTimeout(SETTLE);
  };

  if (tour) {
    // road-sea.js와 같은 예전 10/10 원정 저장에, 홍해를 건너 소고 앞에 선 기록을 더한다.
    // 아이가 물벽 사이를 걸어 건넌 것처럼 세 친구의 걸음 기록(일지의 여정 줄)도 남긴다. 일지는 그만큼 길다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, drum, tier}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      const road = {done:{}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}}};
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier, sound:false, slots:{[tier]:{done, note:{}, at:'passover', departed:true, road}}}));
      const t = BO.content.tiers[tier];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false, redSea:drum}));
    }, {ids:TEN, drum:DRUM, tier});
    await p.goto('about:blank'); await p.goto(origin + '/index.html#road-sea');
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.evaluate(drum => { BO.app2d.state.redSea = {...drum}; BO.app2d.save(); }, DRUM);
    await p.goto('about:blank'); await p.goto(origin + '/index.html#redsea');
  }
  await p.getByRole('heading', {name:'미리암의 소고'}).waitFor();
  await p.locator('.rs-screen .rs-pad').first().waitFor();
  const mute = p.locator('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  assert.equal(await p.locator('.rs-screen').evaluate(s => s.hasAttribute('data-young')), tier === 0, name + ': 8~10세 표시');
  await p.locator('.rs-screen .rs-drum').scrollIntoViewIfNeeded();
  for (const [i, pad] of BEATS.entries()) { if (i) await p.waitForTimeout(350); await btn(pad).tap(); }
  await p.waitForTimeout(400);
  await btn('홍해 탐험 일지 열기').tap();
  await journal();
  const at0 = await top();
  await p.waitForTimeout(SETTLE);
  const at = await top(), seen = await look();
  const row = {name, tier, size:size.width + '×' + size.height, opened:at0, settled:at,
    exitBox:await exit.evaluate(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; }),
    exitColor:await exit.evaluate(e => getComputedStyle(e).backgroundColor), seen};
  console.log(JSON.stringify(row));
  assert.equal(await exit.evaluate(e => e.classList.contains('rs-primary')), true, name + ': 나가는 단추는 금빛 단추(rs-primary)');
  assert.equal(row.exitColor, GOLD, name + ': 나가는 단추 금빛');
  assert.match(seen.focus, /^H1 홍해를 건넌 뒤$/, name + ': 초점은 제목에 남는다');
  await shot(name.replace(/\s+/g, '-') + '-일지.jpg');

  if (tier === 0) {
    assert.equal(await inView(exit), true, name + ': 일지를 연 그때 금빛 나가는 단추가 화면 안');
    assert(at > 0, name + ': 화면이 내려갔다 (이 화면에서는 단추가 처음에 화면 밖이다)');
    // 꼭 필요한 만큼만 내린다: 금빛 단추는 화면 아래끝에서 14px(아래 여백) 위에 선다. 위의 일지 글은 될 수 있는 만큼 남는다.
    assert(Math.abs(row.exitBox[1] - (row.exitBox[2] - 14)) <= 2, name + ': 금빛 단추 아래끝이 화면 아래끝 14px 위 (' + row.exitBox[1] + ')');
    if (tour) assert.equal(await inView(p.locator('#road-reward')), true, name + ': 여정 기록 줄도 화면 안 (단추를 맨 위로 올리지 않는다)');
    else assert.equal(await inView(p.getByRole('heading', {name:'바닷가에서 노래하기까지', level:2})), true, name + ': 이야기 제목도 화면 안 (단추를 맨 위로 올리지 않는다)');
    await p.waitForTimeout(600);
    assert.equal(await top(), at, name + ': 내려간 뒤 더 움직이지 않는다');
    if (plan.reopen) {
      await reopen();
      assert.equal(await top(), 0, name + ': 다시 켜서 연 일지는 맨 위');
      assert.equal(await inView(exit), false, name + ': 다시 켜서 연 일지는 금빛 단추가 아래에 그대로 (화면을 움직이지 않는다)');
      const again = await look();
      assert.equal(again.buttons, seen.buttons, name + ': 다시 켜도 일지 단추 수 그대로');
    }
  } else {
    assert.equal(at, 0, name + ': 11세 이상은 일지를 연 그때도 맨 위');
    assert.equal(await inView(exit), false, name + ': 11세 이상은 나가는 단추가 아래에 그대로 (이 화면의 전제)');
  }
  assert.deepEqual(errors, [], name + ': 페이지 오류 없음');
  await p.close();
  return row;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch(proxy ? {proxy} : {});
  const origin = await gameOrigin(browser);
  const plans = [
    {name:'8~10세 원정 390', tier:0, tour:true, size:{width:390, height:844}, shots:true, reopen:true},
    {name:'8~10세 원정 320 움직임 줄이기', tier:0, tour:true, size:{width:320, height:568}, motion:'reduce', shots:true},
    {name:'8~10세 탐험 입구 390', tier:0, tour:false, size:{width:390, height:844}, shots:true, reopen:true},
    {name:'11~13세 원정 390', tier:1, tour:true, size:{width:390, height:844}, shots:true}
  ];
  const rows = [];
  try {
    for (const plan of plans) rows.push(await play(browser, origin, plan));
  } finally {
    await browser.close();
  }
  console.log('홍해 일지 8~10세 소고 뒤 연 그때 금빛 나가는 단추가 화면 안 · ' + rows.length + '건 · no errors');
})().catch(error => { console.error(error); process.exitCode = 1; });
