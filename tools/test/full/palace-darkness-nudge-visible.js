// 크리스마스 최종판 (12-18, 고침 73) · 아홉째 재앙 흑암 (원정, 11세 이상): 어두운 방을 먼저 찍고 빛이 있는 거처에서 할 일 전에
// '다음'을 누른 뒤 사진을 남기면, 표시한 '밝은 집에 표식 놓기'가 화면 안에 보이고 선택 놀이 단추는 옅다.
// 아이 흉내 76판 (14~19세 390×844)에서 찾음: 두 거처를 다 찍은 뒤 진한 선택 놀이 단추 ('사진 맞추기'·'견주기'·'시선 수첩')만 보이고,
// 고침 71로 진해진 '밝은 집에 표식 놓기'는 화면 아래 안내 띠에 가려 (위 721, 띠 725부터) '사진 맞추기'·'견주기' 창에서 멈췄다.
// palace-late-nudge.js (고침 71)는 빛이 있는 거처부터 찍는 길이라 이때는 선택 놀이 단추가 아직 없다. 이 시험은 76판이 간 길을 본다.
// 새 문구 없음. 처음 모양 (표시 전)은 그대로다: 표식 전 선택 놀이 단추는 진하고, 표식을 놓아 표시를 거두면 다시 진하다.
// 1) 14~19세 390×844  2) 14~19세 360×740  3) 11~13세 360×740 ('시선 수첩' 없음)
//    어두운 방: 원을 짚고 '사진 남기기' → '빛이 있는 거처로' → 찍기 전 '다음' → 알림, 원 금빛 → 원을 짚고 '사진 남기기'
//    → '밝은 집에 표식 놓기' 진함·화면 안 (아래 띠에 가리지 않음), '사진 맞추기'·'견주기'·'시선 수첩' 옅음, '다음' 옅음
//    → 표식 → 표시 없음, 선택 놀이 단추 다시 진함 → '다음'으로 다음 이야기.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-darkness-nudge-visible');
const DARK = 'rgb(32, 80, 69)';
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
// 밝기 (0 검정 ~ 1 흰색). 옅은 단추인지 볼 때 쓴다.
const light = color => {
  const [r, g, b] = (color.match(/\d+/g) || [255, 255, 255]).map(Number);
  return (.2126 * r + .7152 * g + .0722 * b) / 255;
};

async function seed(p, origin, age) {
  await p.goto(origin + '/index.html');
  await p.evaluate(([age, order]) => {
    const done = Object.fromEntries(order.slice(0, order.indexOf('darkness')).map(id => [id, true]));
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'darkness', departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, [age, ORDER]);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}

async function play(browser, origin, {age, width, height, name}) {
  const p = await browser.newPage({viewport:{width, height}, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const what = name;
  const settle = () => p.waitForTimeout(350);
  const bg = loc => loc.evaluate(n => getComputedStyle(n).backgroundColor);
  const next = S.palaceNext(p);
  const pins = p.locator('.palace-picture .pf-pin');
  const take = p.locator('.pf-tools').getByRole('button', {name:'사진 남기기', exact:true});
  const mark = p.locator('[data-mark-bright-home]');
  const find = p.locator('.palace-picture .darkness-find'), compare = p.locator('.palace-picture .darkness-compare-open');
  const study = p.locator('.pf-tools .dn-trigger');
  // 단추가 화면 안에서 손가락이 닿는 곳에 있는가: 가운데를 짚으면 그 단추가 잡히고, 아래 안내 띠 (palace-foot) 위에서 끝난다.
  const reach = loc => loc.evaluate(n => {
    const r = n.getBoundingClientRect(), foot = document.querySelector('.palace-screen .palace-foot')?.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
    return {top:Math.round(r.top), bottom:Math.round(r.bottom), foot:foot ? Math.round(foot.top) : innerHeight,
      hit:!!hit && (hit === n || n.contains(hit)), by:hit && !(hit === n || n.contains(hit)) ? String(hit.className || hit.tagName) : ''};
  });
  await seed(p, origin, age);
  // 재앙 장면: 예상을 고르고 현장으로 (palace-late-nudge.js와 같음).
  await p.locator('.palace-panel .palace-option').first().tap();
  await next.tap();
  await p.locator('[data-darkness-view=room]').waitFor(); await settle();

  // 어두운 방: 76판처럼 먼저 찍는다.
  await pins.nth(0).tap(); await settle(); await take.tap(); await settle();
  assert.equal((await next.innerText()).trim(), '빛이 있는 거처로', what + ' 어두운 방: 다음 단추 이름');
  await next.tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle();
  // 빛이 있는 거처: 처음 모양 (표시 없음). 선택 놀이 단추는 두 거처를 다 찍어야 나온다.
  assert.equal(await p.locator('[data-darkness-nudge]').count(), 0, what + ' 빛이 있는 거처 처음: 표시가 붙음');
  assert.equal(await find.isVisible(), false, what + " 빛이 있는 거처 처음: 한 곳만 찍었는데 '사진 맞추기'가 보임");
  // 찍기 전 '다음' → 알림과 표시 (고침 71)
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-view=light]').count(), 1, what + " 찍기 전 '다음': 칸을 떠남");
  assert.equal(await p.locator('[data-darkness-nudge=photo]').count(), 1, what + " 찍기 전 '다음' 뒤: 표시가 없음");
  await pins.nth(1).tap(); await settle(); await take.tap(); await settle();
  // 두 거처를 다 찍은 뒤: 표식 단추가 표시되고 화면 안에 보인다. 선택 놀이 단추는 옅다.
  assert.equal(await p.locator('[data-darkness-nudge=mark]').count(), 1, what + ' 사진을 남긴 뒤: 표식 표시가 없음');
  assert.equal(await bg(mark), DARK, what + " 사진을 남긴 뒤: '밝은 집에 표식 놓기'가 진하지 않음");
  const r = await reach(mark);
  assert.ok(r.hit && r.bottom <= r.foot + 1, what + " 사진을 남긴 뒤: '밝은 집에 표식 놓기'가 화면 아래 띠에 가림 " + JSON.stringify(r));
  const optional = [[find, '사진 맞추기'], [compare, '견주기']];
  if (age === 2) optional.push([study, '시선 수첩']);
  else assert.equal(await study.count(), 0, what + " 11~13세인데 '시선 수첩'이 있음");
  for (const [loc, label] of optional) {
    assert.equal(await loc.isVisible(), true, what + " 두 거처를 다 찍은 뒤: '" + label + "'가 안 보임");
    const c = await bg(loc);
    assert.ok(light(c) > .4, what + " 표식 표시 동안: 선택 놀이 '" + label + "'가 진함 " + c);
  }
  assert.ok(light(await bg(next)) > .4, what + " 표식 전: '다음'이 진함 " + await bg(next));
  await p.screenshot({path:path.join(out, (age === 2 ? '14-19세-' : '11-13세-') + width + '-표식표시.jpg'), quality:86});
  // 표식 → 표시를 거두고 선택 놀이 단추는 원래대로 진하다.
  await mark.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-nudge]').count(), 0, what + ' 표식 뒤: 표시가 남음');
  for (const [loc, label] of optional) {
    const c = await bg(loc);
    assert.ok(light(c) < .3, what + " 표식 뒤: '" + label + "'가 원래 진한 색으로 돌아오지 않음 " + c);
  }
  const before = await p.locator('.palace-words').evaluate(n => n.textContent);
  await next.tap();
  await p.waitForFunction(text => document.querySelector('#campaign-reward') ||
    document.querySelector('.palace-words')?.textContent !== text, before)
    .catch(() => { throw new Error(what + ': 표식 뒤 다음 이야기로 넘어가지 않음'); });
  assert.deepEqual(errors, []);
  await p.close();
  return what + " 방 먼저→거처 '다음'→금빛 원→'사진 남기기'→'표식 놓기' 진함·화면 안 (" + r.bottom + '≤' + r.foot + "), 선택 놀이 옅음→표식→원래대로→다음 이야기";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    for (const c of [
      {age:2, width:390, height:844, name:'흑암 14~19세 390×844'},
      {age:2, width:360, height:740, name:'흑암 14~19세 360×740'},
      {age:1, width:360, height:740, name:'흑암 11~13세 360×740'},
    ]) lines.push(await play(browser, origin, c));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('아홉째 재앙 흑암 11세 이상 원정 · 어두운 방 먼저 찍은 길에서 표식 단추 화면 안·선택 놀이 옅게 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
