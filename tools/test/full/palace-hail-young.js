// 크리스마스 최종판 (12-17) · 일곱째 재앙 우박 밭 (원정, 8~10세): 찍을 흔적이 남은 동안 할 일 단추 하나만 진하고 아래 '다음'은 옅다.
// 아이 흉내 11판에서 찾음: 진한 '고센 밭으로'만 거듭 눌렀고 (글 안내만 뜸) '찾아 줘'·'흔적 찍기'는 누르지 않았다.
// 흑암 장면의 규칙과 같다: 할 일 단추는 진한 초록, '다음'은 종이빛. 새 문구 없음.
// 1) 8~10세 360×740: 우박 맞은 밭에 들어오면 '찾아 줘'만 진하고 ('창가'도 옅게) '고센 밭으로'는 옅다. 옅은 '고센 밭으로'를 눌러도 밭에 머문다.
//    흔적이 없는 곳을 짚으면 그대로, 흔적 위를 짚으면 '흔적 찍기'가 진해진다. 찍으면 '고센 밭으로'가 다시 진하다.
//    고센 밭에서도 '찾아 줘' → '흔적 찍기' → 진한 '다음'. 다음 이야기로 넘어간다.
// 2) 11~13세 360×740: 바뀌지 않는다 ('고센 밭으로'는 처음부터 진하고, 진한 할 일 단추가 없다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-hail-young');
const DARK = 'rgb(32, 80, 69)', PAPER = 'rgb(241, 231, 211)', NAVY = 'rgb(24, 37, 65)';

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(age => {
    const done = {blood:true, frogs:true, gnats:true, flies:true, livestock:true, boils:true};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'hail', departed:false}}}));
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

async function play(browser, origin, age) {
  const p = await browser.newPage({viewport:{width:360, height:740}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = age === 0 ? '8~10세' : '11~13세';
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p), surface = p.locator('.hail-loupe');
  const tool = name => p.locator('.pf-tools').getByRole('button', {name, exact:true});
  const hint = tool(age === 0 ? '찾아 줘' : '단서 따라가기'), take = tool('흔적 찍기');
  const tapAt = async (u, v) => { const r = await surface.boundingBox(); await p.touchscreen.tap(r.x + r.width * u / 100, r.y + r.height * v / 100); };
  const settle = () => p.waitForTimeout(250);
  // 아래 도구 줄에서 진하게 칠한 단추 (밝기 .4 아래). 할 일이 남은 동안은 하나뿐이어야 한다 ('창가'도 옅게).
  const darkTools = () => p.evaluate(() => [...document.querySelectorAll('.pf-tools button')].filter(b => b.getClientRects().length).filter(b => {
    const [r, g, bl] = (getComputedStyle(b).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
    return (.2126 * r + .7152 * g + .0722 * bl) / 255 < .4;
  }).map(b => b.textContent.trim()));
  await seed(p, origin, age);
  await S.chapterTitle(p, '들판을 때린 우박');
  await S.turn(p);
  await enterScene(p, '[data-hail-view=field]');
  await surface.waitFor(); await settle();
  assert.equal((await next.innerText()).trim(), '고센 밭으로');
  if (age !== 0) {
    assert.equal(await p.locator('[data-hail-todo]').count(), 0, what + ': 표시가 붙음');
    assert.equal(await bg(next), NAVY, what + ': 고센 밭으로가 처음부터 진해야 함');
    assert.notEqual(await bg(hint), DARK, what + ': 단서 따라가기가 진함');
    assert.notEqual(await bg(take), DARK, what + ': 흔적 찍기가 진함');
    assert.deepEqual(errors, []);
    await p.close();
    return what + ' 그대로';
  }
  // 우박 맞은 밭
  assert.equal(await bg(hint), DARK, what + " 밭에 들어옴: '찾아 줘'가 진하지 않음");
  assert.notEqual(await bg(take), DARK, what + " 밭에 들어옴: '흔적 찍기'도 진함");
  assert.equal(await bg(next), PAPER, what + " 밭에 들어옴: '고센 밭으로'가 옅지 않음");
  assert.deepEqual(await darkTools(), ['찾아 줘'], what + ' 밭에 들어옴: 진한 도구 단추');
  await p.screenshot({path:path.join(out, '1-우박밭-들어옴.jpg'), quality:86});
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-hail-view=field]').count(), 1, "찍기 전 '고센 밭으로': 밭에 머물러야 함");
  assert.match(await p.locator('.palace-tour-need').innerText(), /확대경으로 우박 맞은 밭의 흔적을 찾아 찍어요/);
  await tapAt(80, 50); await settle();
  assert.equal(await bg(hint), DARK, "흔적 없는 곳을 짚은 뒤: '찾아 줘'가 진해야 함");
  assert.notEqual(await bg(take), DARK, "흔적 없는 곳을 짚은 뒤: '흔적 찍기'가 진함");
  await tapAt(39, 17); await settle();
  assert.equal(await bg(take), DARK, "흔적 위를 짚은 뒤: '흔적 찍기'가 진하지 않음");
  assert.notEqual(await bg(hint), DARK, "흔적 위를 짚은 뒤: '찾아 줘'도 진함");
  assert.equal(await bg(next), PAPER, "흔적 위를 짚은 뒤: 찍기 전 '고센 밭으로'가 진함");
  assert.deepEqual(await darkTools(), ['흔적 찍기'], '흔적 위를 짚은 뒤: 진한 도구 단추');
  await p.screenshot({path:path.join(out, '1-우박밭-흔적위.jpg'), quality:86});
  await take.tap(); await settle();
  assert.equal(await p.locator('[data-hail-todo]').count(), 0, '찍은 뒤: 표시가 남음');
  assert.equal(await bg(next), NAVY, "찍은 뒤: '고센 밭으로'가 다시 진해야 함");
  assert.notEqual(await bg(take), DARK, "찍은 뒤: '흔적 찍기'가 진함");
  // 고센 밭
  await next.tap();
  await p.locator('[data-hail-view=goshen]').waitFor(); await settle();
  const goshenNext = (await next.innerText()).trim();
  assert.equal(await bg(hint), DARK, "고센 밭: '찾아 줘'가 진하지 않음");
  assert.equal(await bg(next), PAPER, "고센 밭: '" + goshenNext + "'가 옅지 않음");
  assert.deepEqual(await darkTools(), ['찾아 줘'], '고센 밭: 진한 도구 단추');
  await hint.tap(); await settle();
  assert.equal(await bg(take), DARK, "고센 밭 '찾아 줘' 뒤: '흔적 찍기'가 진하지 않음");
  await take.tap(); await settle();
  assert.equal(await bg(next), NAVY, "고센 밭 찍은 뒤: '" + goshenNext + "'가 진해야 함");
  await p.screenshot({path:path.join(out, '1-고센밭-찍은뒤.jpg'), quality:86});
  const before = await p.locator('.palace-words').evaluate(n => n.textContent);
  await next.tap();
  await p.waitForFunction(text => document.querySelector('.palace-words')?.textContent !== text, before)
    .catch(() => { throw new Error("고센 밭 찍은 뒤 '" + goshenNext + "': 다음 이야기로 넘어가지 않음"); });
  assert.equal(await p.locator('[data-hail-todo]').count(), 0, '다음 이야기: 표시가 남음');
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 우박 밭 '찾아 줘'→흔적 위 '흔적 찍기'→'고센 밭으로', 고센 밭 '찾아 줘'→'흔적 찍기'→'" + goshenNext + "'";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const age of [0, 1]) lines.push(await play(browser, origin, age));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('일곱째 재앙 우박 밭 8~10세 할 일 단추 하나 · 2건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
