// 크리스마스 최종판 (12-17) · 여덟째 재앙 메뚜기 (원정, 8~10세): 기록할 것이 남은 동안 아래 '다음'은 옅고, 지나간 밭 사진의 두 원은 금빛이다.
// 아이 흉내 13판에서 찾음: 진한 '지나간 밭으로'·'서풍 기록으로'만 거듭 눌렀고 (글 안내만 뜸) 사진의 원은 누르지 않았다.
// 우박·흑암 장면의 규칙과 같다: 할 일이 눈에 띄고 '다음'은 종이빛. 새 문구 없음.
// 1) 8~10세 360×740: 동풍 칸에 들어오면 '지나간 밭으로'가 옅고 진한 도구 단추는 '← 서'·'동 →' 둘뿐. 옅은 '다음'을 눌러도 동풍 칸에 머문다.
//    맞지 않는 '동 →'은 그대로, '← 서'로 기록하면 '다음'이 다시 진하다.
//    지나간 밭: '서풍 기록으로'가 옅고 두 원이 금빛으로 빛난다. 옅은 '다음'은 밭에 머문다. 원 하나를 짚으면 금빛이 꺼지고 '다음'이 진하다.
//    서풍 칸: '다음'이 옅다가 '동 →'으로 기록하면 진하고, 다음 이야기로 넘어간다.
// 2) 8~10세 320×568 동작 줄이기: 원은 금빛이되 깜빡이지 않는다.
// 3) 11~13세 360×740: 바뀌지 않는다 (표시 없음, '다음'은 처음부터 진하고 원은 흰빛).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-locust-young');
const PAPER = 'rgb(241, 231, 211)', NAVY = 'rgb(24, 37, 65)', GOLD = 'rgb(255, 207, 92)', WHITE = 'rgb(255, 245, 209)';

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true, hail:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'locusts', departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, age);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}

// 재앙 장면: 예상을 고르고 현장으로 (campaign/scenes.js의 enterScene과 같음, 내보내지 않아 여기 둔다).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}

async function play(browser, origin, {age, width, height, reduced, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR',
    reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name;
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p), todo = p.locator('[data-locust-todo]'), note = p.locator('.palace-tour-need');
  const tool = label => p.locator('.pf-tools').getByRole('button', {name:label, exact:true});
  const west = tool('서쪽으로 기록'), east = tool('동쪽으로 기록');
  const pins = p.locator('.palace-picture .pf-pin');
  const settle = () => p.waitForTimeout(250);
  // 아래 도구 줄에서 진하게 칠한 단추 (밝기 .4 아래).
  const darkTools = () => p.evaluate(() => [...document.querySelectorAll('.pf-tools button')].filter(b => b.getClientRects().length).filter(b => {
    const [r, g, bl] = (getComputedStyle(b).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
    return (.2126 * r + .7152 * g + .0722 * bl) / 255 < .4;
  }).map(b => b.textContent.trim()));
  const ring = loc => loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName}));
  const stays = async (view, need, where) => {
    await next.tap(); await settle();
    assert.equal(await p.locator('[data-locust-view=' + view + ']').count(), 1, where + ": 옅은 '다음'을 누르니 칸을 떠남");
    assert.match(await note.innerText(), need, where + ': 안내 글');
  };
  await seed(p, origin, age);
  await S.chapterTitle(p, '해를 가린 메뚜기 떼');
  for (let i = 0; i < 3; i++) await S.turn(p);
  if (age !== 0) {
    await enterScene(p, '[data-locust-view=field]'); await settle();
    assert.equal(await todo.count(), 0, what + ': 표시가 붙음');
    assert.equal(await bg(next), NAVY, what + ": '다음'이 처음부터 진해야 함");
    for (const k of [0, 1]) assert.equal((await ring(pins.nth(k))).border, WHITE, what + ': 원이 흰빛이 아님');
    assert.deepEqual(errors, []);
    await p.close();
    return what + ' 그대로';
  }
  // 동풍
  await enterScene(p, '[data-locust-view=east]'); await settle();
  assert.equal((await next.innerText()).trim(), '지나간 밭으로');
  assert.equal(await todo.count(), 1, what + ' 동풍 칸: 표시가 없음');
  assert.equal(await bg(next), PAPER, what + " 동풍 칸: '지나간 밭으로'가 옅지 않음");
  assert.deepEqual(await darkTools(), ['← 서', '동 →'], what + ' 동풍 칸: 진한 도구 단추');
  if (!reduced) await p.screenshot({path:path.join(out, '1-동풍-들어옴.jpg'), quality:86});
  await stays('east', /손잡이를 옮겨 동풍의 방향을 기록해요/, '동풍 칸');
  await east.tap(); await settle();
  assert.equal(await todo.count(), 1, "동풍 칸 '동 →' 뒤: 맞지 않는 쪽인데 표시가 꺼짐");
  assert.equal(await bg(next), PAPER, "동풍 칸 '동 →' 뒤: '다음'이 진함");
  await west.tap(); await settle();
  assert.equal(await todo.count(), 0, "동풍 칸 '← 서' 뒤: 표시가 남음");
  assert.equal(await bg(next), NAVY, "동풍 칸 '← 서' 뒤: '다음'이 다시 진해야 함");
  // 지나간 밭
  await next.tap(); await p.locator('[data-locust-view=field]').waitFor(); await settle();
  assert.equal((await next.innerText()).trim(), '서풍 기록으로');
  assert.equal(await todo.count(), 1, '지나간 밭: 표시가 없음');
  assert.equal(await bg(next), PAPER, "지나간 밭: '서풍 기록으로'가 옅지 않음");
  assert.equal(await pins.count(), 2);
  for (const k of [0, 1]) {
    const r = await ring(pins.nth(k));
    assert.equal(r.border, GOLD, '지나간 밭: ' + (k + 1) + '번째 원이 금빛이 아님');
    assert.equal(r.glow, reduced ? 'none' : 'locust-pin', '지나간 밭: ' + (k + 1) + '번째 원의 빛남 ' + r.glow);
  }
  if (!reduced) await p.screenshot({path:path.join(out, '2-지나간밭-들어옴.jpg'), quality:86});
  await stays('field', /줄기나 바구니 하나를 짚어 보세요/, '지나간 밭');
  await pins.first().tap(); await settle();
  assert.equal(await todo.count(), 0, '원을 짚은 뒤: 표시가 남음');
  assert.equal(await bg(next), NAVY, "원을 짚은 뒤: '서풍 기록으로'가 다시 진해야 함");
  assert.equal((await ring(pins.nth(1))).border, WHITE, '원을 짚은 뒤: 짚지 않은 원이 아직 금빛');
  assert.equal((await ring(pins.nth(1))).glow, 'none', '원을 짚은 뒤: 짚지 않은 원이 아직 빛남');
  if (!reduced) await p.screenshot({path:path.join(out, '2-지나간밭-짚은뒤.jpg'), quality:86});
  // 서풍
  await next.tap(); await p.locator('[data-locust-view=west]').waitFor(); await settle();
  const westNext = (await next.innerText()).trim();
  assert.equal(await todo.count(), 1, '서풍 칸: 표시가 없음');
  assert.equal(await bg(next), PAPER, "서풍 칸: '" + westNext + "'가 옅지 않음");
  await east.tap(); await settle();
  assert.equal(await todo.count(), 0, "서풍 칸 '동 →' 뒤: 표시가 남음");
  assert.equal(await bg(next), NAVY, "서풍 칸 기록 뒤: '" + westNext + "'가 진해야 함");
  const before = await p.locator('.palace-words').evaluate(n => n.textContent);
  await next.tap();
  await p.waitForFunction(text => document.querySelector('.palace-words')?.textContent !== text, before)
    .catch(() => { throw new Error("서풍 기록 뒤 '" + westNext + "': 다음 이야기로 넘어가지 않음"); });
  assert.equal(await todo.count(), 0, '다음 이야기: 표시가 남음');
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 동풍 '← 서'→'지나간 밭으로', 지나간 밭 금빛 원 짚기→'서풍 기록으로', 서풍 '동 →'→'" + westNext + "'";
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
  console.log('여덟째 재앙 메뚜기 8~10세 다음 옅게·밭 금빛 원 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
