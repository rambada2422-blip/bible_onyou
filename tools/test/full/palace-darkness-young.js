// 크리스마스 최종판 (12-17) · 아홉째 재앙 흑암 (원정, 8~10세): 찍을 사람을 아직 짚지 않았으면 사진의 원이 금빛이고,
// 이 칸의 할 일이 남은 동안만 '사진 남기기'가 진하고 아래 '다음'은 옅다. 할 일을 마치면 '다음'이 진하다.
// 아이 흉내 14판에서 찾음: 흰 원은 누르지 않고 옅은 '빛이 있는 거처로'만 거듭 눌렀다 (글 안내만 뜸).
// 고치기 전에는 사진을 남긴 뒤에도 '사진 남기기'가 진하고 '다음'이 옅게 남았다. 새 문구 없음.
// 1) 8~10세 360×740: 어두운 방 → 원 두 개 금빛·빛남, '사진 남기기'는 옅음(못 누름), '다음' 옅음. 옅은 '다음'은 방에 머문다.
//    원을 짚으면 금빛이 꺼지고 '사진 남기기'가 진하다. 남기면 '다음'이 진하고 '사진 남기기'는 옅다.
//    빛이 있는 거처 → 원 금빛, 짚고 남기면 '표식 놓기'가 진하고 '다음'은 아직 옅다. 표식을 놓으면 '다음'이 진하고 이야기가 넘어간다.
// 2) 8~10세 320×568 동작 줄이기: 원은 금빛이되 깜빡이지 않는다.
// 3) 11~13세 360×740: 바뀌지 않는다 (표시 없음, 원은 흰빛, '다음'은 처음부터 진함).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-darkness-young');
const DARK = 'rgb(32, 80, 69)', PAPER = 'rgb(241, 231, 211)', NAVY = 'rgb(24, 37, 65)', GOLD = 'rgb(255, 207, 92)', WHITE = 'rgb(255, 245, 209)';

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true, hail:true, locusts:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'darkness', departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, age);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}

async function play(browser, origin, {age, width, height, reduced, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name;
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p), note = p.locator('.palace-tour-need');
  const todo = p.locator('[data-darkness-todo]'), pick = p.locator('[data-darkness-pick]');
  const take = p.locator('.pf-tools').getByRole('button', {name:'사진 남기기', exact:true});
  const mark = p.locator('[data-mark-bright-home]');
  const pins = p.locator('.palace-picture .pf-pin');
  const settle = () => p.waitForTimeout(250);
  const ring = loc => loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName}));
  const rings = async (want, glow, where) => {
    const n = await pins.count();
    assert.ok(n >= 2, where + ': 원이 ' + n + '개');
    for (let k = 0; k < n; k++) {
      const r = await ring(pins.nth(k));
      assert.equal(r.border, want, where + ': ' + (k + 1) + '번째 원 테 ' + r.border);
      assert.equal(r.glow, glow, where + ': ' + (k + 1) + '번째 원의 빛남 ' + r.glow);
    }
  };
  await seed(p, origin, age);
  await S.chapterTitle(p, '사흘 동안의 어둠');
  await p.locator('.palace-panel .palace-option').first().tap(); await next.tap();
  await p.locator('[data-darkness-view=room]').waitFor(); await settle();
  if (age !== 0) {
    assert.equal(await todo.count() + await pick.count(), 0, what + ': 표시가 붙음');
    assert.equal(await bg(next), NAVY, what + ": '다음'이 처음부터 진해야 함");
    await rings(WHITE, 'none', what);
    assert.deepEqual(errors, []);
    await p.close();
    return what + ' 그대로';
  }
  const glow = reduced ? 'none' : 'young-pin';
  // 어두운 방
  assert.equal(await todo.count(), 1, what + ' 어두운 방: 할 일 표시가 없음');
  assert.equal(await pick.count(), 1, what + ' 어두운 방: 원 표시가 없음');
  await rings(GOLD, glow, what + ' 어두운 방');
  assert.equal(await take.isDisabled(), true, "어두운 방: 짚기 전 '사진 남기기'를 누를 수 있음");
  assert.notEqual(await bg(take), DARK, "어두운 방: 짚기 전 '사진 남기기'가 진함");
  assert.equal(await bg(next), PAPER, "어두운 방: '다음'이 옅지 않음");
  if (!reduced) await p.screenshot({path:path.join(out, '1-어두운방-들어옴.jpg'), quality:86});
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-view=room]').count(), 1, "어두운 방: 옅은 '다음'을 누르니 방을 떠남");
  assert.match(await note.innerText(), /어두운 방 쪽도 사진으로 한 장 남겨요/);
  await pins.first().tap(); await settle();
  assert.equal(await pick.count(), 0, '어두운 방 원을 짚은 뒤: 원 표시가 남음');
  assert.equal((await ring(pins.nth(1))).border, WHITE, '어두운 방 원을 짚은 뒤: 다른 원이 아직 금빛');
  assert.equal(await bg(take), DARK, "어두운 방 원을 짚은 뒤: '사진 남기기'가 진하지 않음");
  assert.equal(await bg(next), PAPER, "어두운 방 원을 짚은 뒤: 남기기 전 '다음'이 진함");
  await take.tap(); await settle();
  assert.equal(await todo.count(), 0, '어두운 방 사진을 남긴 뒤: 할 일 표시가 남음');
  assert.equal(await bg(next), NAVY, "어두운 방 사진을 남긴 뒤: '다음'이 진해야 함");
  assert.notEqual(await bg(take), DARK, "어두운 방 사진을 남긴 뒤: '사진 남기기'가 아직 진함");
  if (!reduced) await p.screenshot({path:path.join(out, '1-어두운방-남긴뒤.jpg'), quality:86});
  // 빛이 있는 거처
  await next.tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle();
  assert.equal(await todo.count(), 1, '빛이 있는 거처: 할 일 표시가 없음');
  await rings(GOLD, glow, '빛이 있는 거처');
  assert.equal(await bg(next), PAPER, "빛이 있는 거처: '다음'이 옅지 않음");
  if (!reduced) await p.screenshot({path:path.join(out, '2-빛이있는거처-들어옴.jpg'), quality:86});
  await p.locator('.pf-tools, .palace-picture').getByRole('button', {name:'아이를 바라보는 여인'}).first().tap(); await settle();
  assert.equal(await pick.count(), 0, '빛이 있는 거처 원을 짚은 뒤: 원 표시가 남음');
  assert.equal(await bg(take), DARK, "빛이 있는 거처 원을 짚은 뒤: '사진 남기기'가 진하지 않음");
  await take.tap(); await settle();
  assert.equal(await todo.count(), 1, '빛이 있는 거처 사진만 남긴 뒤: 표식 전인데 할 일 표시가 꺼짐');
  assert.equal(await bg(mark), DARK, "빛이 있는 거처 사진을 남긴 뒤: '표식 놓기'가 진하지 않음");
  assert.equal(await bg(next), PAPER, "빛이 있는 거처 사진을 남긴 뒤: 표식 전 '다음'이 진함");
  await mark.tap(); await settle();
  assert.equal(await todo.count(), 0, '표식을 놓은 뒤: 할 일 표시가 남음');
  assert.equal(await bg(next), NAVY, "표식을 놓은 뒤: '다음'이 진해야 함");
  if (!reduced) await p.screenshot({path:path.join(out, '2-빛이있는거처-표식뒤.jpg'), quality:86});
  const label = (await next.innerText()).trim();
  const before = await p.locator('.palace-panel').evaluate(n => n.textContent);
  await next.tap();
  await p.waitForFunction(text => document.querySelector('.palace-panel')?.textContent !== text, before)
    .catch(() => { throw new Error("표식 뒤 '" + label + "': 다음 이야기로 넘어가지 않음"); });
  assert.equal(await todo.count() + await pick.count(), 0, '다음 이야기: 표시가 남음');
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 어두운 방 금빛 원→'사진 남기기'→'다음', 빛이 있는 거처 금빛 원→'사진 남기기'→'표식 놓기'→'" + label + "'";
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
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('아홉째 재앙 흑암 8~10세 금빛 원·할 일 동안만 진한 단추 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
