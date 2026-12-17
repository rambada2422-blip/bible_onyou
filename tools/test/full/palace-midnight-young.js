// 크리스마스 최종판 (12-17) · 열째 재앙 '떠나라고 한 밤' (원정, 8~10세): 문의 세 표식과 행렬의 아이들·가축을 다 짚기 전에는
// 남은 원이 금빛으로 빛나고 아래 '다음'은 옅다. 행렬에서 남은 원이 화면 밖에 있으면 그쪽으로 미는 단추가 진하다.
// 다 짚으면 '다음'이 진하다. 아이 흉내 16판에서 찾음: 흰 원 셋은 두고 진한 '그날 밤 현장으로'만 거듭 눌렀다 (글 안내만 뜸).
// 고치기 전에는 짚을 곳이 남아도 '다음'이 처음부터 진하고 원은 흰빛이었다. 새 문구 없음.
// 1) 8~10세 360×740 원정: 문 → 원 셋 금빛·빛남, '다음' 옅음. 옅은 '다음'은 문에 머문다. 하나 짚으면 그 원만 금빛이 꺼진다.
//    셋 다 짚으면 '다음' 진함. 두 집·짐 꾸리기 뒤 행렬 → 가축 원 금빛, '다음' 옅음, 아이들 원이 화면 밖이라 '오른쪽 살피기' 진함.
//    가축을 짚고 오른쪽으로 밀면 '오른쪽 살피기'가 보통으로 돌아오고, 아이들을 짚으면 '다음' 진함 → 탐험 기록.
// 2) 8~10세 320×568 원정 동작 줄이기: 원은 금빛이되 깜빡이지 않는다.
// 3) 11~13세 360×740 원정: 바뀌지 않는다 (표시 없음, 원은 흰빛, '다음'은 처음부터 진함).
// 4) 8~10세 360×740 이야기로 보기(#palace-midnight, 원정 아님): '다음'이 막히지 않으므로 표시하지 않는다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-midnight-young');
const PAPER = 'rgb(241, 231, 211)', NAVY = 'rgb(22, 35, 63)', GOLD = 'rgb(255, 207, 92)', WHITE = 'rgb(255, 245, 209)';
const FOUND = 'rgb(166, 240, 222)', GO = 'rgb(32, 80, 69)', DOT = 'rgb(255, 241, 194)';
const DOOR = ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식'];

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true, hail:true, locusts:true, darkness:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, age);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}
// 재앙 장면: 예상을 고르고 현장으로 (campaign/scenes.js의 enterScene과 같다).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}
// 세 친구 짐 꾸리기 (campaign/scenes.js의 pack과 같다).
async function pack(p) {
  await S.button(p, '세 친구 짐 꾸리기').tap();
  await p.locator('[data-pack-start]').tap();
  const tie = p.locator('[data-pack-tie]'), box = p.locator('[data-pack-route]');
  await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({timeout:20000}); await tie.tap();
  for (let i = 0; i < 6 && !(await box.count()); i++) {
    await p.locator('[data-pack-tie][data-pack-window="open"]').waitFor({timeout:20000}).catch(() => {});
    if (!(await box.count()) && await tie.isEnabled()) await tie.tap();
    await p.waitForTimeout(300);
  }
}

async function play(browser, origin, {age, width, height, reduced, story, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name, young = age === 0 && !story;
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p), note = p.locator('.palace-tour-need'), todo = p.locator('[data-midnight-todo]');
  const settle = () => p.waitForTimeout(250);
  const ring = loc => loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName,
    dot:getComputedStyle(n.querySelector('span')).backgroundColor}));
  const glow = reduced ? 'none' : 'young-pin';
  const shot = async file => { if (young && !reduced) await p.screenshot({path:path.join(out, file), quality:86}); };
  async function door(want, where) {
    for (const label of DOOR) {
      const pin = S.button(p, label);
      const r = await ring(pin), pressed = await pin.getAttribute('aria-pressed') === 'true';
      const expect = pressed ? FOUND : want;
      assert.equal(r.border, expect, where + ": '" + label + "' 테 " + r.border);
      if (!pressed && want === GOLD) assert.equal(r.glow, glow, where + ": '" + label + "' 빛남 " + r.glow);
      if (!pressed) assert.equal(r.dot, want === GOLD ? GOLD : DOT, where + ": '" + label + "' 가운데 점 " + r.dot);
    }
  }

  if (story) {
    await p.goto(origin + '/index.html');
    await p.evaluate(age => {
      const tier = BO.content.tiers[age];
      localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
    }, age);
    await p.goto(origin + '/index.html#palace-midnight');
  } else {
    await seed(p, origin, age);
    await S.passoverRoom(p);
    await S.chapterTitle(p, '떠나라고 한 밤');
  }
  await p.locator('[data-midnight-view=door]').waitFor(); await settle();
  if (!young) {
    assert.equal(await todo.count(), 0, what + ' 문: 표시가 붙음');
    assert.equal(await bg(next), NAVY, what + " 문: '다음'이 처음부터 진해야 함");
    await door(WHITE, what + ' 문');
    assert.deepEqual(errors, []);
    await p.close();
    return what + ' 그대로';
  }
  // 문
  assert.equal(await todo.count(), 1, what + ' 문: 할 일 표시가 없음');
  await door(GOLD, what + ' 문 처음');
  assert.equal(await bg(next), PAPER, what + " 문: '다음'이 옅지 않음");
  await shot('1-문-들어옴.jpg');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=door]').count(), 1, what + " 문: 옅은 '다음'을 누르니 문을 떠남");
  assert.match(await note.innerText(), /문에서 표식이 있는 세 곳을 모두 짚어요/);
  await S.button(p, DOOR[0]).tap(); await settle();
  await door(GOLD, what + ' 문 하나 짚은 뒤');
  assert.equal(await todo.count(), 1, what + ' 문 하나 짚은 뒤: 할 일 표시가 꺼짐');
  assert.equal(await bg(next), PAPER, what + " 문 하나 짚은 뒤: '다음'이 진함");
  for (const label of DOOR.slice(1)) await S.button(p, label).tap();
  await settle();
  assert.equal(await todo.count(), 0, what + ' 문 셋 다 짚은 뒤: 할 일 표시가 남음');
  assert.equal(await bg(next), NAVY, what + " 문 셋 다 짚은 뒤: '다음'이 진해야 함");
  await shot('1-문-다짚음.jpg');
  if (reduced) {
    assert.deepEqual(errors, []);
    await p.close();
    return what + " 문 원 금빛(깜빡임 없음)·'다음' 옅음 → 셋 짚으면 진함";
  }
  // 두 집 → 바로의 명령 → 짐 꾸리기 → 행렬
  await S.turn(p);
  await enterScene(p, '[data-midnight-view=mourn]');
  assert.equal(await todo.count(), 0, what + ' 애굽의 밤: 표시가 붙음');
  await next.tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
  await S.turn(p); await S.turn(p);
  await p.locator('.palace-panel .palace-option').first().tap();
  await p.locator('[data-midnight-view=family]').waitFor();
  await pack(p);
  await S.turn(p);
  await p.locator('[data-midnight-view=road]').waitFor(); await settle();
  const herd = S.button(p, '사람들 곁의 가축'), kids = S.button(p, '어른과 함께 걷는 아이들');
  const left = S.button(p, '왼쪽 살피기'), right = S.button(p, '오른쪽 살피기');
  const go = loc => loc.evaluate(n => n.hasAttribute('data-midnight-go'));
  assert.equal(await todo.count(), 1, what + ' 행렬: 할 일 표시가 없음');
  assert.equal((await ring(herd)).border, GOLD, what + ' 행렬: 가축 원이 금빛이 아님');
  assert.equal((await ring(herd)).glow, glow, what + ' 행렬: 가축 원 빛남');
  assert.equal((await ring(herd)).dot, GOLD, what + ' 행렬: 가축 원 가운데 점이 금빛이 아님');
  assert.equal(await bg(next), PAPER, what + " 행렬: '다음'이 옅지 않음");
  assert.equal(await go(right), true, what + " 행렬: 아이들 원이 화면 밖인데 '오른쪽 살피기' 표시가 없음");
  assert.equal(await bg(right), GO, what + " 행렬: '오른쪽 살피기'가 진하지 않음");
  assert.equal(await go(left), false, what + " 행렬: '왼쪽 살피기'에 표시가 붙음");
  await shot('2-행렬-들어옴.jpg');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=road]').count(), 1, what + " 행렬: 옅은 '다음'을 누르니 행렬을 떠남");
  assert.match(await note.innerText(), /행렬에서 아이들과 가축을 찾아 짚어요/);
  await herd.tap(); await settle();
  assert.equal((await ring(herd)).border, FOUND, what + ' 가축을 짚은 뒤: 가축 원이 아직 금빛');
  assert.equal(await todo.count(), 1, what + ' 가축을 짚은 뒤: 할 일 표시가 꺼짐');
  assert.equal(await bg(next), PAPER, what + " 가축을 짚은 뒤: '다음'이 진함");
  assert.equal(await go(right), true, what + " 가축을 짚은 뒤: '오른쪽 살피기' 표시가 꺼짐");
  await right.tap(); await settle();
  assert.equal(await go(right), false, what + " 오른쪽으로 민 뒤: '오른쪽 살피기' 표시가 남음");
  assert.notEqual(await bg(right), GO, what + " 오른쪽으로 민 뒤: '오른쪽 살피기'가 아직 진함");
  assert.equal((await ring(kids)).border, GOLD, what + ' 오른쪽으로 민 뒤: 아이들 원이 금빛이 아님');
  await shot('2-행렬-오른쪽.jpg');
  await kids.tap(); await settle();
  assert.equal(await todo.count(), 0, what + ' 아이들을 짚은 뒤: 할 일 표시가 남음');
  assert.equal(await bg(next), NAVY, what + " 아이들을 짚은 뒤: '다음'이 진해야 함");
  await shot('2-행렬-다짚음.jpg');
  await S.turn(p);
  await S.reward(p, 'passover');
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 문 금빛 원 셋·'다음' 옅음 → 다 짚으면 진함, 행렬 가축 금빛·'오른쪽 살피기' 진함 → 아이들 짚으면 '다음' 진함 → 탐험 기록";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {age:0, width:360, height:740, reduced:false, name:'8~10세 360'},
      {age:0, width:320, height:568, reduced:true, name:'8~10세 320 동작 줄이기'},
      {age:1, width:360, height:740, reduced:false, name:'11~13세 360'},
      {age:0, width:360, height:740, reduced:false, story:true, name:'8~10세 이야기로 보기'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('열째 재앙 문·행렬 8~10세 원정 남은 원 금빛·짚기 전 다음 옅게 · 4건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
