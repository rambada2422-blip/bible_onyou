// 크리스마스 최종판 (12-18, 고침 70) · 일곱째 재앙 우박 밭 (원정, 11세 이상): 할 일 전에 '다음'을 누르면 할 일 단추가 진해진다.
// 아이 흉내 71판 (11~13세)에서 찾음: 진한 '고센 밭으로'·'두 창 견주기'만 거듭 눌렀고 (글 알림만 뜸) '단서 따라가기'·'흔적 찍기'는 누르지 않았다.
// 처음 모양은 그대로다 (palace-hail-young.js가 11~13세 처음 화면을 본다). 새 문구 없음. 색은 8~10세 규칙 (palace-hail-young.js)과 같다.
// 1) 11~13세 360×740: 우박 맞은 밭에 들어오면 표시 없음·'고센 밭으로' 진함 → 찍기 전 '고센 밭으로' → 밭에 머물고 알림,
//    '단서 따라가기'만 진하고 ('두 창 견주기'도 옅게) '고센 밭으로'는 옅음 → '단서 따라가기' 뒤 '흔적 찍기'가 진함 → 찍으면 표시가 없어지고
//    '고센 밭으로'가 다시 진함 → 고센 밭도 처음엔 그대로, 찍기 전 '다음' 뒤 같은 순서 → 다음 이야기로 넘어간다.
// 2) 14~19세 390×844: '고센 밭' 칸부터 찍은 뒤 '다음' → 알림 ('우박 맞은 밭' 칸으로) 과 그 칸 단추가 진함 → 그 칸으로 가면
//    '단서 따라가기'가 진함 → 찍으면 '고센 밭으로'가 다시 진하고, 고센 밭을 지나 다음 이야기로 넘어간다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-hail-nudge');
const DARK = 'rgb(32, 80, 69)', PAPER = 'rgb(241, 231, 211)', NAVY = 'rgb(24, 37, 65)';
const lum = color => {
  const [r, g, b] = (color.match(/\d+/g) || [255, 255, 255]).map(Number);
  return (.2126 * r + .7152 * g + .0722 * b) / 255;
};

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

// 재앙 장면: 예상을 고르고 현장으로 (palace-hail-young.js와 같음).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}

async function play(browser, origin, age) {
  const size = age === 1 ? {width:360, height:740} : {width:390, height:844};
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = age === 1 ? '11~13세' : '14~19세';
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p), surface = p.locator('.hail-loupe');
  const tool = name => p.locator('.pf-tools').getByRole('button', {name, exact:true});
  const hint = tool('단서 따라가기'), take = tool('흔적 찍기');
  const windows = p.locator('.pf-tools .hw-open'), fieldTab = p.locator('[data-hail-place=field]'), goshenTab = p.locator('[data-hail-place=goshen]');
  const nudge = () => p.locator('[data-hail-nudge]').count();
  const note = () => p.locator('.palace-tour-need').innerText();
  const settle = () => p.waitForTimeout(250);
  // 아래 도구 줄에서 진하게 칠한 단추 (밝기 .4 아래). 지금 보고 있는 칸 단추 (눌린 칸)는 뺀다.
  const darkTools = () => p.evaluate(() => [...document.querySelectorAll('.pf-tools button')].filter(b => b.getClientRects().length)
    .filter(b => b.getAttribute('aria-pressed') !== 'true').filter(b => {
      const [r, g, bl] = (getComputedStyle(b).backgroundColor.match(/\d+/g) || [255, 255, 255]).map(Number);
      return (.2126 * r + .7152 * g + .0722 * bl) / 255 < .4;
    }).map(b => b.textContent.trim()));
  const shot = name => p.screenshot({path:path.join(out, (age === 1 ? '1-' : '2-') + name + '.jpg'), quality:86});
  // 진한 할 일 단추가 하나뿐이고 '두 창 견주기'·아래 '다음'은 옅은지.
  async function nudged(when, expected) {
    assert.equal(await nudge(), 1, what + ' ' + when + ': 할 일 표시가 없음');
    assert.deepEqual(await darkTools(), [expected], what + ' ' + when + ': 진한 도구 단추');
    assert.equal(await bg(next), PAPER, what + ' ' + when + ": '" + (await next.innerText()).trim() + "'가 옅지 않음");
    assert.notEqual(await bg(windows), DARK, what + ' ' + when + ": '두 창 견주기'가 진함");
  }
  async function plain(when) {
    assert.equal(await nudge(), 0, what + ' ' + when + ': 할 일 표시가 남음');
    assert.equal(await bg(next), NAVY, what + ' ' + when + ": '" + (await next.innerText()).trim() + "'가 진하지 않음");
    assert.notEqual(await bg(hint), DARK, what + ' ' + when + ": '단서 따라가기'가 진함");
    assert.notEqual(await bg(take), DARK, what + ' ' + when + ": '흔적 찍기'가 진함");
  }
  await seed(p, origin, age);
  await S.chapterTitle(p, '들판을 때린 우박');
  await S.turn(p);
  await enterScene(p, '[data-hail-view=field]');
  await surface.waitFor(); await settle();
  assert.equal((await next.innerText()).trim(), '고센 밭으로');
  await plain('우박 맞은 밭에 들어옴 (처음 모양 그대로)');
  if (age === 1) {
    // 우박 맞은 밭: 찍기 전에 '고센 밭으로'
    await next.tap(); await settle();
    assert.equal(await p.locator('[data-hail-view=field]').count(), 1, what + " 찍기 전 '고센 밭으로': 밭에 머물러야 함");
    assert.match(await note(), /확대경으로 우박 맞은 밭의 흔적을 찾아 찍어요/);
    await nudged("찍기 전 '고센 밭으로' 뒤", '단서 따라가기');
    await shot('우박밭-다음뒤');
    await hint.tap(); await settle();
    await nudged("'단서 따라가기' 뒤", '흔적 찍기');
    await shot('우박밭-단서뒤');
    await take.tap(); await settle();
    await plain('우박 맞은 밭을 찍은 뒤');
    // 고센 밭: 처음엔 그대로, 찍기 전 '다음' 뒤 같은 순서
    await next.tap();
    await p.locator('[data-hail-view=goshen]').waitFor(); await settle();
    const goshenNext = (await next.innerText()).trim();
    await plain('고센 밭에 들어옴');
    await next.tap(); await settle();
    assert.equal(await p.locator('[data-hail-view=goshen]').count(), 1, what + " 고센 밭 찍기 전 '" + goshenNext + "': 밭에 머물러야 함");
    assert.match(await note(), /확대경을 옮겨 고센의 밭을 찍어요/);
    await nudged("고센 밭 찍기 전 '" + goshenNext + "' 뒤", '단서 따라가기');
    await hint.tap(); await settle();
    await nudged("고센 밭 '단서 따라가기' 뒤", '흔적 찍기');
    await take.tap(); await settle();
    await plain('고센 밭을 찍은 뒤');
    await shot('고센밭-찍은뒤');
    const before = await p.locator('.palace-words').evaluate(n => n.textContent);
    await next.tap();
    await p.waitForFunction(text => document.querySelector('.palace-words')?.textContent !== text, before)
      .catch(() => { throw new Error(what + " 고센 밭 찍은 뒤 '" + goshenNext + "': 다음 이야기로 넘어가지 않음"); });
    assert.equal(await nudge(), 0, what + ' 다음 이야기: 표시가 남음');
    assert.deepEqual(errors, []);
    await p.close();
    return what + " 우박 밭 '고센 밭으로'→'단서 따라가기'→'흔적 찍기'→진한 '고센 밭으로', 고센 밭 '" + goshenNext + "'→같은 순서→다음 이야기";
  }
  // 14~19세: 고센 밭 칸부터 찍고 '다음'
  await goshenTab.tap();
  await p.locator('[data-hail-view=goshen]').waitFor(); await settle();
  await plain("'고센 밭' 칸에 들어옴");
  await hint.tap(); await settle();
  assert.equal(await nudge(), 0, what + " '다음'을 누르기 전 '단서 따라가기': 표시가 붙음");
  await take.tap(); await settle();
  const goshenNext = (await next.innerText()).trim();
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-hail-view=goshen]').count(), 1, what + " 우박 맞은 밭을 찍기 전 '" + goshenNext + "': 밭에 머물러야 함");
  assert.match(await note(), /‘우박 맞은 밭’ 칸으로 가서 그 밭도 살펴봐요/);
  await nudged("고센만 찍고 '" + goshenNext + "' 뒤", '우박 맞은 밭');
  assert.equal(await bg(fieldTab), DARK, what + " 고센만 찍고 '다음' 뒤: '우박 맞은 밭' 칸 단추가 진하지 않음");
  // 고침 71: 진한 칸 단추가 둘이 되지 않게, 지금 보고 있는 '고센 밭' 칸 단추는 옅다.
  assert.notEqual(await bg(goshenTab), DARK, what + " 고센만 찍고 '다음' 뒤: 지금 칸 '고센 밭' 단추도 진함");
  assert.ok(lum(await bg(goshenTab)) > .4, what + " 고센만 찍고 '다음' 뒤: 지금 칸 '고센 밭' 단추가 어두움 " + await bg(goshenTab));
  await shot('고센먼저-다음뒤');
  await fieldTab.tap();
  await p.locator('[data-hail-view=field]').waitFor(); await settle();
  await nudged("'우박 맞은 밭' 칸으로 옮긴 뒤", '단서 따라가기');
  await hint.tap(); await settle();
  await nudged("우박 맞은 밭 '단서 따라가기' 뒤", '흔적 찍기');
  await take.tap(); await settle();
  await plain('우박 맞은 밭을 찍은 뒤');
  assert.equal((await next.innerText()).trim(), '고센 밭으로');
  await next.tap();
  await p.locator('[data-hail-view=goshen]').waitFor(); await settle();
  await plain('두 밭을 찍고 고센 밭으로');
  const before = await p.locator('.palace-words').evaluate(n => n.textContent);
  await next.tap();
  await p.waitForFunction(text => document.querySelector('.palace-words')?.textContent !== text, before)
    .catch(() => { throw new Error(what + " 두 밭을 찍은 뒤 '" + goshenNext + "': 다음 이야기로 넘어가지 않음"); });
  assert.equal(await nudge(), 0, what + ' 다음 이야기: 표시가 남음');
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 고센 밭 먼저 찍고 '" + goshenNext + "'→'우박 맞은 밭' 칸→'단서 따라가기'→'흔적 찍기'→'고센 밭으로'→다음 이야기";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const age of [1, 2]) lines.push(await play(browser, origin, age));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('일곱째 재앙 우박 밭 11세 이상 원정 · 찍기 전 다음 뒤 할 일 단추 · 2건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
