// 크리스마스 최종판 (12-17) · 출 15 홍해 '미리암의 소고' (8~10세): 장단을 다 친 뒤 손을 멈추면 금빛 일지 단추가 화면 안으로 올라온다.
// 아이 흉내 44판에서 찾음: 세 박을 친 뒤 금빛 '홍해 탐험 일지 열기'는 이야기 카드 아래 화면 밖이고, 보이는 곳에는 옅은 금빛
// '내 장단 만들기'와 메아리 장단 단추들뿐이라 봇은 '메아리 장단 도전'·'메아리 다시 듣고 도전하기'만 13초 거듭 눌렀다.
// 고침 25는 치는 동안 칠 곳이 움직이지 않게 화면을 내리지 않았다 (3차 shore-duet '타점 고정'). 그 약속은 그대로다:
//   1) 치는 동안(세 박·메아리 다섯 박·다 친 뒤 계속 두드리기)에는 칠 곳 위치가 그대로다.
//   2) 다 친 뒤 손을 멈추면 일지 단추가 화면 안이고 금빛이다. '내 장단 만들기'는 보통 단추 색이다 (금빛은 앞으로 가는 단추 하나).
//   3) 다 친 곧바로 메아리 장단을 시작하거나 내 장단 창을 열면 화면을 움직이지 않는다.
//   4) 원정(작은 화면, 움직임 줄이기)에서도 같고, 일지 단추를 누르면 여정 기록.
//   5) 11~13세: 화면을 움직이지 않고 '내 장단 만들기' 색도 그대로다.
// 새 문구 없음.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-drum-reveal-young');
const GOLD = 'rgb(244, 197, 111)', PLAIN = 'rgb(32, 69, 78)', PALE = 'rgb(255, 224, 160)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DRUM = {chapter:2, view:'camp', seen:3, distance:100, returned:true, beat:0, finished:false};
const BEATS = ['가운데 치기', '가장자리 치기', '가운데 치기'];
const ECHO = ['가장자리 치기', '가운데 치기', '가운데 치기', '가장자리 치기', '가운데 치기'];
const IDLE = 2600;   // 친구들의 답을 듣고 손을 멈춘 시간

async function play(browser, origin, plan) {
  const {name, tier, tour, size, motion = 'no-preference'} = plan;
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR', reducedMotion:motion});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const journal = btn('홍해 탐험 일지 열기'), song = p.locator('.rs-screen .rs-make-song');
  const paint = x => x.evaluate(e => getComputedStyle(e).backgroundColor);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const pads = () => p.locator('.rs-screen .rs-pad').evaluateAll(list => list.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }));
  const inView = x => x.evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + .5 && r.height > 0; });
  const below = () => journal.evaluate(e => Math.round(e.getBoundingClientRect().top - innerHeight));
  const still = async (at, where) => assert.deepEqual(await pads(), at, name + ' ' + where + ': 칠 곳 위치 그대로');
  // 손으로 두드리듯 한 번씩: 탭 사이 간격을 두고, 두드릴 때마다 칠 곳이 그대로인지 본다.
  async function beat(list, at, where, gap = 350) {
    for (const [i, pad] of list.entries()) {
      if (i) await p.waitForTimeout(gap);
      await btn(pad).tap({noWaitAfter:true});
      await still(at, where + ' ' + (i + 1) + '번째');
    }
  }

  if (tour) {
    // road-sea.js와 같은 예전 10/10 원정 저장에, 홍해를 건너 소고 앞에 선 기록을 더한다.
    await p.goto(origin + '/index.html');
    await p.evaluate(({ids, drum}) => {
      const done = {}; ids.forEach(id => { done[id] = true; });
      localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:0, sound:false, slots:{0:{done, note:{}, at:'passover', departed:true}}}));
      const t = BO.content.tiers[0];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false, redSea:drum}));
    }, {ids:TEN, drum:DRUM});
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
  // 작은 화면에서는 아이가 먼저 소고가 보이게 화면을 내린다.
  await p.locator('.rs-screen .rs-drum').scrollIntoViewIfNeeded();
  const at = await pads();

  await beat(BEATS, at, '세 박');
  const gap = await below();
  console.log(name + ' 세 박 곧바로: 일지 단추 위끝 - 화면 아래끝 = ' + gap + 'px');
  assert(gap > 0, name + ': 이 화면에서는 세 박을 친 그때 일지 단추가 화면 밖이다 (시험의 전제)');

  if (plan.then === 'echo') {
    // 다 친 곧바로 메아리 장단: 듣는 동안과 다섯 박을 치는 동안 화면이 그대로다. 다 치고 손을 멈추면 일지 단추가 올라온다.
    await p.waitForTimeout(200);
    await btn('메아리 장단 도전').tap();
    const echoAt = await pads();
    await p.waitForTimeout(IDLE);
    await still(echoAt, '메아리를 듣는 동안');
    await beat(ECHO, echoAt, '메아리', 420);
    assert.equal(await p.locator('.rs-beats .struck').count(), 5, name + ': 메아리 다섯 박');
    await still(echoAt, '메아리 다섯 박 곧바로');
  } else if (plan.then === 'keep') {
    // 다 친 뒤에도 소고를 계속 두드리는 아이: 두드리는 동안은 화면이 그대로다.
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(500);
      await btn(i % 2 ? '가장자리 치기' : '가운데 치기').tap({noWaitAfter:true});
      await still(at, '다 친 뒤 ' + (i + 1) + '번 더 두드림');
    }
  } else if (plan.then === 'song') {
    // 다 친 곧바로 '내 장단 만들기' 창: 창이 열린 동안 뒤 화면이 움직이지 않는다.
    await song.tap();
    await p.locator('.rs-songbook[open]').waitFor();
    const y = await p.evaluate(() => scrollY);
    await p.waitForTimeout(IDLE);
    assert.equal(await p.evaluate(() => scrollY), y, name + ': 내 장단 창이 열린 동안 뒤 화면 그대로');
    await p.locator('.rs-songbook').getByRole('button', {name:'닫기'}).tap();
    await p.locator('.rs-songbook').waitFor({state:'detached'});
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }

  await shot('1-다친곧바로.jpg');
  await p.waitForTimeout(IDLE);
  if (tier !== 0) {
    await still(at, '손을 멈춘 뒤 (11세 이상은 화면을 움직이지 않음)');
    assert.equal(await inView(journal), false, name + ': 일지 단추는 원래 자리 (화면 밖)');
    assert.equal(await paint(journal), GOLD, name + ': 일지 단추 원래 금빛');
    assert.equal(await paint(song), PALE, name + ': 내 장단 만들기 원래 색');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }
  assert(await inView(journal), name + ': 손을 멈추면 일지 단추가 화면 안');
  assert.equal(await paint(journal), GOLD, name + ': 일지 단추 금빛');
  assert(await song.isVisible(), name + ': 내 장단 만들기는 그대로 있다');
  assert.equal(await paint(song), PLAIN, name + ': 내 장단 만들기는 보통 단추 색');
  const view = await p.evaluate(() => {
    const r = e => { const b = document.querySelector(e).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
    return {scrollY: Math.round(scrollY), drum: r('.rs-drum'), journal: r('.rs-footer .rs-primary'), height: innerHeight};
  });
  console.log(name + ' 손을 멈춘 뒤: ' + JSON.stringify(view));
  await shot('2-손을멈춘뒤.jpg');
  await journal.tap();
  if (tour) {
    await p.locator('#road-reward').waitFor();
    assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'true', name + ': 여정 기록');
  } else await p.locator('.rs-story details').first().waitFor();
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'8~10세 탐험 입구 390', tier:0, tour:false, size:{width:390, height:844}, shots:true},
      {name:'8~10세 계속 두드림 390', tier:0, tour:false, size:{width:390, height:844}, then:'keep'},
      {name:'8~10세 메아리 360', tier:0, tour:false, size:{width:360, height:740}, then:'echo'},
      {name:'8~10세 내 장단 창 390', tier:0, tour:false, size:{width:390, height:844}, then:'song'},
      {name:'8~10세 원정 320 움직임 줄이기', tier:0, tour:true, size:{width:320, height:568}, motion:'reduce'},
      {name:'11~13세 390', tier:1, tour:false, size:{width:390, height:844}}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('홍해 미리암의 소고 8~10세 장단을 다 친 뒤 손을 멈추면 일지 단추가 화면 안 · 6건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
