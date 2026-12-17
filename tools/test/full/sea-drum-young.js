// 크리스마스 최종판 (12-17) · 출 15 홍해 본편 '미리암의 소고': 8~10세는 세 박 장단이 남은 동안 다음에 칠 곳 하나만 금빛이다. 새 문구 없음.
// 아이 흉내 25판에서 찾음: 봇이 홍해를 건너 소고에 닿았지만 금빛 할 일이 없어 '장단 들어 보기'·'느리게 듣기'와 두 칠 곳만
// 거듭 누르다 '같은 화면 10번'에서 멈췄다. 아래 '홍해 탐험 일지 열기'는 금빛이지만 이야기 글 밑이라 화면 밖이었다.
// 1) 8~10세 탐험 입구: 처음엔 '가운데'만 금빛이고 일지 단추는 금빛이 아니다. 친 자리마다 다음 칠 곳으로 금빛이 옮겨 가고,
//    잘못 쳐도 남은 자리가 금빛이다 (다시 칠 곳의 고리도 그대로). 새로 고쳐도 같다. 세 박을 다 치면 표시가 사라지고 일지 단추가
//    원래 금빛이다. 메아리 장단(외워 치는 놀이)에는 표시가 없다. 수첩의 미리암 소고에도 표시가 없다.
//    치는 동안 칠 곳이 움직이지 않도록 화면을 저절로 내리지 않는다 (3차 shore-duet의 '타점 고정'). 여기서는 칠 곳 위치가 그대로인지도 본다.
//    (고침 43, 아이 흉내 44판: 다 친 뒤 손을 멈추면 일지 단추를 화면 안으로 올린다. 그것은 sea-drum-reveal-young.js가 본다.)
// 2) 8~10세 원정: 일지 단추는 한 번 친 뒤에 나타나되 (원래 규칙) 장단을 다 칠 때까지 금빛이 아니다. 다 치면 금빛, 누르면 여정 기록.
// 3) 11~13세: 표시 없음, 일지 단추는 처음부터 원래 금빛.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/sea-drum-young');
const GOLD = 'rgb(244, 197, 111)', PLAIN = 'rgb(32, 69, 78)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const DRUM = {chapter:2, view:'camp', seen:3, distance:100, returned:true, beat:0, finished:false};

async function play(browser, origin, plan) {
  const {name, tier, tour} = plan;
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(18000);
  const btn = label => p.getByRole('button', {name:label, exact:true});
  const journal = btn('홍해 탐험 일지 열기');
  const paint = x => x.evaluate(e => getComputedStyle(e).backgroundColor);
  const shot = async file => { if (plan.shots) await p.screenshot({path:path.join(out, file), quality:86}); };
  const marked = () => p.evaluate(() => Array.from(document.querySelectorAll('[data-rs-todo]'), b => b.getAttribute('aria-label') || b.textContent.trim()));
  const pads = () => p.locator('.rs-screen .rs-pad').evaluateAll(list => list.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }));
  // 지금 금빛 표시가 붙은 것이 이것 하나뿐이고, 정말 금빛으로 칠해졌는가. 다른 칠 곳은 금빛이 아니다.
  async function only(label, where) {
    assert.deepEqual(await marked(), label ? [label] : [], name + ' ' + where + ': 금빛 표시');
    for (const pad of ['가운데 치기', '가장자리 치기']) {
      assert.equal(await paint(btn(pad)) === GOLD, pad === label, name + ' ' + where + ': ' + pad + ' 금빛');
    }
  }
  async function book(gold, where) {
    assert.equal(await journal.evaluate(b => b.hasAttribute('data-rs-later')), !gold, name + ' ' + where + ': 일지 단추 표시');
    assert.equal(await paint(journal), gold ? GOLD : PLAIN, name + ' ' + where + ': 일지 단추 색');
  }
  async function reopen(hash) {
    await p.goto('about:blank'); await p.goto(origin + '/index.html' + hash);
    await p.locator('.rs-screen .rs-pad').first().waitFor();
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
    await reopen('#road-sea');
  } else {
    await p.goto(origin + '/index.html#pillar');
    await p.locator('.tier').nth(tier).tap();
    await btn('출발 준비 완료').tap();
    await p.evaluate(drum => { BO.app2d.state.redSea = {...drum}; BO.app2d.save(); }, DRUM);
    await reopen('#redsea');
  }
  await p.getByRole('heading', {name:'미리암의 소고'}).waitFor();
  const mute = p.locator('.rs-nav [data-muted]').first();
  if (await mute.getAttribute('data-muted') !== 'true') await mute.tap();
  assert.equal(await p.locator('.rs-screen').evaluate(s => s.hasAttribute('data-young')), tier === 0, name + ': 8~10세 표시');
  const at = await pads();

  if (tier === 1) {
    await only(null, '처음'); await book(true, '처음');
    for (const pad of ['가운데 치기', '가장자리 치기', '가운데 치기']) { await btn(pad).tap(); await only(null, pad + ' 뒤'); }
    await book(true, '세 박 뒤');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }

  await only('가운데 치기', '처음');
  if (tour) assert(await journal.isHidden(), name + ': 원정에서는 한 번 친 뒤에 일지 단추가 나타난다');
  else await book(false, '처음');
  await shot('1-처음-가운데.jpg');
  await btn('가운데 치기').tap();
  await only('가장자리 치기', '한 박 뒤');
  await book(false, '한 박 뒤');
  if (tour) {
    for (const pad of ['가장자리 치기', '가운데 치기']) await btn(pad).tap();
    await only(null, '세 박 뒤'); await book(true, '세 박 뒤');
    assert.deepEqual(await pads(), at, name + ': 칠 곳 위치 그대로');
    await journal.tap();
    await p.locator('#road-reward').waitFor();
    assert.equal(await p.locator('#road-reward').getAttribute('data-first'), 'true', name + ': 여정 기록');
    assert.deepEqual(errors, [], name + ': 페이지 오류');
    await p.close(); console.log(name + ' 통과');
    return;
  }
  // 잘못 치면: 남은 자리가 여전히 금빛이고, 다시 칠 곳의 고리(.rs-again)도 붙는다.
  await btn('가운데 치기').tap();
  await only('가장자리 치기', '잘못 친 뒤');
  assert(await btn('가장자리 치기').evaluate(b => b.classList.contains('rs-again')), name + ' 잘못 친 뒤: 다시 칠 곳 고리');
  await shot('2-잘못친뒤.jpg');
  await reopen('#redsea');
  await only('가장자리 치기', '새로 고친 뒤');
  await book(false, '새로 고친 뒤');
  await btn('가장자리 치기').tap();
  await only('가운데 치기', '두 박 뒤');
  await btn('가운데 치기').tap();
  await only(null, '세 박 뒤');
  await book(true, '세 박 뒤');
  assert.equal(await paint(btn('메아리 장단 도전')), PLAIN, name + ' 세 박 뒤: 메아리 장단 도전 색');
  assert.deepEqual(await pads(), at, name + ': 칠 곳 위치 그대로 (다 친 그때 화면을 저절로 내리지 않음)');
  const below = await journal.evaluate(b => Math.round(b.getBoundingClientRect().top - innerHeight));
  console.log(name + ' 세 박 뒤 일지 단추 위끝 - 화면 아래끝 = ' + below + 'px');
  await shot('3-세박뒤.jpg');
  await journal.scrollIntoViewIfNeeded();
  await shot('4-세박뒤-일지단추.jpg');
  // 메아리 장단은 외워 치는 놀이: 표시 없음
  await btn('메아리 장단 도전').tap();
  await only(null, '메아리 처음');
  await btn('가장자리 치기').tap();
  await only(null, '메아리 한 박 뒤');
  await book(true, '메아리 한 박 뒤');
  await reopen('#redsea');
  await only(null, '메아리 새로 고친 뒤');
  await book(true, '메아리 새로 고친 뒤');
  await journal.tap();
  await p.locator('.rs-story details').first().waitFor();
  // 수첩의 미리암 소고에는 표시가 없다 (같은 소고 놀이를 쓴다)
  await p.goto(origin + '/index.html#miriam-record');
  await btn('미리암이 있는 물가로').tap();
  await p.locator('.mr-controls .rs-pad').first().waitFor();
  assert.deepEqual(await marked(), [], name + ' 수첩 소고: 표시');
  await btn('가운데 치기').tap();
  assert.deepEqual(await marked(), [], name + ' 수첩 소고 한 박 뒤: 표시');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await p.close(); console.log(name + ' 통과');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    for (const plan of [
      {name:'8~10세 탐험 입구', tier:0, tour:false, shots:true},
      {name:'8~10세 원정', tier:0, tour:true},
      {name:'11~13세', tier:1, tour:false}
    ]) await play(browser, origin, plan);
  } finally { await browser.close(); }
  console.log('홍해 미리암의 소고 8~10세 다음 칠 곳 하나만 금빛 · 3건 · no errors');
})().catch(e => { console.error(e); process.exit(1); });
