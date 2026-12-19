// 크리스마스 최종판 고침 122 (12-20) · 연구실 앞 두 창 (시간 나침반 조립 · 가져갈 사진 한 장)의 가로 화면.
// 가로 봇 220판 (8~10세 844×340, 원정 광야부터)에서 찾음: 조립 창에서 부품을 고르지 않고 기계 위 홈 '⚙'만 열 번 넘게 눌렀다
// (금빛 부품은 기계 아래 부품함, 창 밖). '가져갈 사진 한 장'에서는 사진 카드만 아홉 번 누르고, 사진 세 장 아래 창 밖의 금빛
// '이 사진을 들고 연구실로 돌아가기'를 찾지 못해 위의 '성막으로'로 나갔다. 원정 화면을 오가다 본편으로 빠져 원정을 마치지 못했다.
// 고친 뒤 (새 문구 없음. 창을 연 그때와 키보드로 누른 때는 그대로 맨 위다):
// 1) 8~10세 844×340 (시내산 사진 있음): 홈을 먼저 짚은 그때 금빛 부품이 창 안. 사진 창은 맨 위에서 열리고 (설계), 다른 사진을
//    손가락으로 고른 그때 금빛 '이 사진을 들고 연구실로 돌아가기'가 창 안. 그 단추로 연 연구실은 맨 위에서 시작한다.
// 2) 8~10세 568×320 (시내산 사진 없이 성막부터): 홈을 먼저 짚은 그때 금빛 부품이 창 안. 담을 자리를 손가락으로 짚은 그때 금빛 셔터
//    '사진 찍고 연구실로 돌아가기'가 창 안. 풍경을 바꾸는 단추와 키보드로 짚은 홈·자리는 창을 옮기지 않는다. 키보드로 짚은 그 홈·자리를
//    다음에 손가락으로 짚으면 손가락으로 본다 (홈은 스크립트가 초점을 옮겨 :focus-visible로는 가릴 수 없다. 마지막 입력으로 가린다).
// 3) 11~13세 844×340 (시내산 사진 있음): 금빛 부품은 없다. 홈을 먼저 짚은 그때 첫 부품과 안내 글이 창 안 (고침 123. 고침 122 때는
//    여기서 '창 그대로'를 확인했는데, 그것이 봇 222·223판이 막힌 자리라 고침 123이 바꾸었다). 사진을 손가락으로 고른 그때 원래 색
//    '이 사진을 들고 귀환하기'가 창 안 (11세 이상도 같은 자리라 창 밖이었다). 키보드로 사진을 고르면 창은 그대로다.
// 4) 옛 사파리 흉내 (Element.matches가 ':focus-visible'에서 오류, iOS 15.4 전): 8~10세 844×340 사진 없이 조립·사진·연구실까지
//    페이지 오류 없이 가고, 홈을 먼저 짚은 그때·자리를 짚은 그때 금빛 단추가 창 안 (전에는 부품·홈을 누를 때마다 오류가 났다).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/lab-camera-landscape');
const GOLD = 'rgb(246, 189, 91)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

// 창 안에 다 보이는가 (창과 화면이 겹친 곳 안).
const inside = (p, sel) => p.evaluate(sel => {
  const d = document.querySelector('.rv-dialog'), e = d.querySelector(sel);
  if (!e) return null;
  const r = e.getBoundingClientRect(), q = d.getBoundingClientRect();
  const top = Math.max(0, q.top), bottom = Math.min(innerHeight, q.bottom);
  return {seen: r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1, top: Math.round(r.top), bottom: Math.round(r.bottom),
    window: [Math.round(top), Math.round(bottom)], scroll: Math.round(d.scrollTop), gold: getComputedStyle(e).backgroundColor === 'rgb(246, 189, 91)'};
}, sel);
const scrollOf = p => p.evaluate(() => Math.round(document.querySelector('.rv-dialog').scrollTop));
// 키보드로 그 단추에 초점을 두고 (앞 단추로 갔다가 돌아와 :focus-visible) Enter. 그사이 창이 옮겨 가지 않아야 한다.
const keyPress = async (p, locator, cls, name, what, object) => {
  await locator.focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  const focused = await p.evaluate(cls => document.activeElement?.classList.contains(cls) && document.activeElement.matches(':focus-visible'), cls);
  assert(focused, name + ': 키보드 초점이 ' + what + '에 있다');
  const kept = await scrollOf(p);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  assert.equal(await scrollOf(p), kept, name + ': 키보드로 ' + object + ' 고르면 창은 그대로');
};
const tapCenter = async (p, locator) => {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
};

async function open(browser, origin, {age, size, own, oldSafari}) {
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  if (oldSafari) await context.addInitScript(() => {
    const original = Element.prototype.matches;
    Element.prototype.matches = function (selector) {
      if (String(selector).includes(':focus-visible')) throw new DOMException("':focus-visible' is not a valid selector", 'SyntaxError');
      return original.call(this, selector);
    };
  });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(25000);
  // 광야까지 마친 원정 저장을 심는다 (4-44·4-116과 같다).
  await p.goto(origin + '/index.html');
  await p.evaluate(({ids, age}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {ids:TEN, age});
  if (own) {
    // 시내산에서 직접 찍은 사진 셋을 들고 성막까지 (4-116과 같다).
    await p.goto(origin + '/index.html');
    await p.locator('#title-more').waitFor({state:'attached'});
    if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
    await p.locator('#campaign-open').tap();
    await p.locator('#road-continue').tap();
    await p.getByRole('heading', {name:'시내산 앞의 진영', level:1}).waitFor();
    await R.sinai(p, {});
    await R.button(p, '금송아지 사건으로').tap();
    await p.getByRole('heading', {name:'금송아지 사건의 진영', level:1}).waitFor();
    await R.calf(p, {});
    await R.button(p, '성막으로 떠나기').tap();
    await p.locator('#road-next').tap();
  } else {
    await p.goto(origin + '/index.html#road-tent');
  }
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, R.words(age).ready).tap();
  await p.locator('#rv-title').filter({hasText:'시간 나침반 조립'}).waitFor();
  return {context, p, errors};
}

// 조립 창: 부품을 고르지 않고 기계 위 첫 홈을 손가락으로 먼저 짚는다 (봇 220판처럼).
async function slotFirst(p, name, young) {
  const before = await inside(p, '.rv-part[data-todo]');
  if (young) assert.equal(before.seen, false, name + ': 조립 창을 연 그때 금빛 부품은 창 밖 (가로 화면, 이 시험의 전제) ' + JSON.stringify(before));
  else assert.equal(before, null, name + ': 11세 이상은 처음에 금빛 부품이 없다');
  const slot = p.locator('.rv-dialog .rv-socket').first();
  await slot.scrollIntoViewIfNeeded();
  // 고침 123의 전제: 홈을 짚기 전에는 부품함 (첫 부품)이 창 밖이다 (가로 화면).
  if (!young) assert.equal((await inside(p, '.rv-part:not(:disabled)')).seen, false, name + ': 홈을 짚기 전 첫 부품은 창 밖 (이 시험의 전제)');
  await tapCenter(p, slot);
  await p.waitForTimeout(400);
  assert.match(await p.locator('.rv-feedback').innerText(), /부품함에서 먼저/, name + ': 홈을 먼저 짚은 안내 글 그대로');
  const after = await inside(p, '.rv-part[data-todo]');
  if (young) {
    assert(after && after.seen, name + ': 홈을 먼저 짚은 그때 금빛 부품이 창 안 ' + JSON.stringify(after));
    assert.equal(after.gold, true, name + ': 그 부품은 금빛');
  } else {
    assert.equal(after, null, name + ': 11세 이상은 금빛 부품 없음');
    // 고침 123: 금빛이 없어도 손가락으로 홈을 먼저 짚은 그때 첫 부품 (부품함)과 안내 글이 창 안이다. 어느 부품인지는 알리지 않는다.
    const first = await inside(p, '.rv-part:not(:disabled)'), note = await inside(p, '.rv-feedback');
    assert(first.seen, name + ': 홈을 먼저 짚은 그때 첫 부품이 창 안 (고침 123) ' + JSON.stringify(first));
    assert.equal(first.gold, false, name + ': 그 부품은 원래 색');
    assert(note.seen, name + ': 안내 글이 창 안 (고침 123) ' + JSON.stringify(note));
    return first;
  }
  return after;
}

async function eightOwn(browser, origin, lines) {
  const name = '8~10세 844×340 시내산 사진 있음 (220판)';
  const {context, p, errors} = await open(browser, origin, {age:0, size:{width:844, height:340}, own:true});
  const part = await slotFirst(p, name, true);
  await p.screenshot({path:path.join(out, 't0-own-1-홈먼저.jpg'), quality:86});
  await R.assemble(p);
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  const carry = '.rv-primary';
  let v = await inside(p, carry);
  assert.equal(v.scroll, 0, name + ': 사진 창은 맨 위에서 연다');
  assert.equal(v.seen, false, name + ': 연 그때 들고 가는 단추는 사진 아래 (이 시험의 전제) ' + JSON.stringify(v));
  const cards = p.locator('.rv-use');
  assert.equal(await cards.count(), 3, name + ': 시내산 사진 셋');
  const pick = cards.filter({hasText:'멀리 선 백성'});
  await tapCenter(p, pick);
  await p.waitForTimeout(400);
  assert.equal(await pick.getAttribute('aria-pressed'), 'true', name + ': 고른 사진');
  v = await inside(p, carry);
  assert(v.seen, name + ': 사진을 고른 그때 들고 가는 단추가 창 안 ' + JSON.stringify(v));
  assert.equal(v.gold, true, name + ': 들고 가는 단추는 금빛');
  assert.equal(await p.locator(carry).innerText(), R.words(0).carry, name + ': 단추 글 그대로');
  await p.screenshot({path:path.join(out, 't0-own-2-사진고른뒤.jpg'), quality:86});
  // 고른 사진은 화면 안에 남는다 (단추를 올려도 사진 카드가 위로 사라지지 않는다).
  const card = await pick.evaluate(e => { const r = e.getBoundingClientRect(), q = document.querySelector('.rv-dialog').getBoundingClientRect(); return r.bottom > Math.max(0, q.top) + 20; });
  assert(card, name + ': 고른 사진 카드가 창 안에 남는다');
  await R.button(p, R.words(0).carry).tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();
  assert.equal(await scrollOf(p), 0, name + ': 연구실은 맨 위에서 시작');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 홈 먼저 → 금빛 부품 창 안 (' + part.top + '~' + part.bottom + ' / 창 ' + part.window.join('~') + '), 사진 고른 뒤 금빛 들고 가는 단추 창 안 (' + v.top + '~' + v.bottom + ')');
}

async function eightNone(browser, origin, lines, {size, key, oldSafari}) {
  const name = '8~10세 ' + size.width + '×' + size.height + ' 시내산 사진 없이' + (oldSafari ? ' · 옛 사파리 흉내' : '');
  const {context, p, errors} = await open(browser, origin, {age:0, size, own:false, oldSafari});
  if (!oldSafari) {
    // 키보드로 홈을 먼저 짚으면 안내 글만 바뀌고 창은 그대로다 (금빛 부품은 여전히 창 밖). 다음에 손가락으로 같은 홈을 짚는다:
    // 홈은 손가락으로 눌러도 스크립트가 초점을 옮기고, 크롬은 그 홈을 여전히 :focus-visible로 본다. 고침 122는 마지막 입력으로 가린다.
    await keyPress(p, p.locator('.rv-dialog .rv-socket').first(), 'rv-socket', name, '홈', '홈을');
    assert.match(await p.locator('.rv-feedback').innerText(), /부품함에서 먼저/, name + ': 키보드로 홈을 먼저 짚은 안내 글');
  }
  const part = await slotFirst(p, name, true);
  // 남은 조립은 부품과 홈을 차례로 손가락으로 짚는다 (옛 사파리 흉내에서도 오류가 없어야 한다).
  for (const [item, socket] of [['최온의 톱니바퀴', '톱니바퀴 홈'], ['휴의 나침반 바늘', '나침반 바늘 홈'], ['온우의 등불 유리', '등불 유리 홈']]) {
    await tapCenter(p, R.button(p, item));
    await tapCenter(p, R.button(p, socket));
  }
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  const shoot = '.rv-primary';
  let v = await inside(p, shoot);
  assert.equal(v.scroll, 0, name + ': 사진 창은 맨 위에서 연다');
  assert.equal(v.seen, false, name + ': 연 그때 셔터는 풍경 아래 (이 시험의 전제) ' + JSON.stringify(v));
  // 풍경을 바꾸는 단추는 창을 옮기지 않는다.
  const road = R.button(p, '떠난 행렬');
  await road.scrollIntoViewIfNeeded();
  const before = await scrollOf(p);
  await tapCenter(p, road);
  await p.waitForTimeout(300);
  assert.equal(await scrollOf(p), before, name + ': 풍경을 바꾸어도 창은 그대로');
  if (!oldSafari) {
    // 키보드로 자리를 짚으면 창은 그대로다 (셔터는 여전히 창 밖).
    const keyed = p.locator('.rv-focus').nth(1);
    await keyPress(p, keyed, 'rv-focus', name, '담을 자리', '담을 자리를');
    assert.equal(await keyed.getAttribute('aria-pressed'), 'true', name + ': 키보드로 짚은 자리');
    const still = await inside(p, shoot);
    assert.equal(still.seen, false, name + ': 키보드로 짚은 뒤에도 셔터는 창 밖 (손가락 시험의 전제) ' + JSON.stringify(still));
  }
  // 손가락은 키보드로 짚은 그 자리를 다시 짚는다 (옛 사파리 흉내는 첫 자리).
  const focus = p.locator('.rv-focus').nth(oldSafari ? 0 : 1);
  await tapCenter(p, focus);
  await p.waitForTimeout(400);
  v = await inside(p, shoot);
  assert(v.seen, name + ': 담을 자리를 짚은 그때 셔터가 창 안 ' + JSON.stringify(v));
  assert.equal(v.gold, true, name + ': 셔터는 금빛');
  assert.equal(await p.locator(shoot).innerText(), '사진 찍고 연구실로 돌아가기', name + ': 셔터 글 그대로');
  await p.screenshot({path:path.join(out, key + '-자리짚은뒤.jpg'), quality:86});
  await R.button(p, '사진 찍고 연구실로 돌아가기').tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();
  assert.equal(await scrollOf(p), 0, name + ': 연구실은 맨 위에서 시작');
  assert.deepEqual(errors, [], name + ': 페이지 오류 ' + JSON.stringify(errors));
  await context.close();
  lines.push(name + ': ' + (oldSafari ? '' : '키보드로 홈·자리를 짚으면 창 그대로, ') + '홈 먼저 → 금빛 부품 창 안 (' + part.top + '~' + part.bottom + '), 자리 짚은 뒤 금빛 셔터 창 안 (' + v.top + '~' + v.bottom + ' / 창 ' + v.window.join('~') + '), 페이지 오류 0');
}

async function elevenOwn(browser, origin, lines) {
  const name = '11~13세 844×340 시내산 사진 있음';
  const {context, p, errors} = await open(browser, origin, {age:1, size:{width:844, height:340}, own:true});
  const first = await slotFirst(p, name, false);
  await R.assemble(p);
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  const carry = '.rv-primary';
  let v = await inside(p, carry);
  assert.equal(v.scroll, 0, name + ': 사진 창은 맨 위에서 연다');
  assert.equal(v.seen, false, name + ': 연 그때 들고 가는 단추는 사진 아래 (이 시험의 전제)');
  // 키보드로 사진을 고르면 창은 그대로다.
  const cards = p.locator('.rv-use');
  const keyed = cards.filter({hasText:'산 앞에 친 장막'});
  await keyPress(p, keyed, 'rv-use', name, '사진', '사진을');
  assert.equal(await keyed.getAttribute('aria-pressed'), 'true', name + ': 키보드로 고른 사진');
  const still = await inside(p, carry);
  assert.equal(still.seen, false, name + ': 키보드로 고른 뒤에도 들고 가는 단추는 창 밖 (손가락 시험의 전제) ' + JSON.stringify(still));
  // 손가락으로 다른 사진을 고르면 원래 색 단추가 창 안.
  const pick = cards.filter({hasText:'멀리 선 백성'});
  await tapCenter(p, pick);
  await p.waitForTimeout(400);
  v = await inside(p, carry);
  assert(v.seen, name + ': 사진을 고른 그때 들고 가는 단추가 창 안 ' + JSON.stringify(v));
  assert.equal(v.gold, false, name + ': 11세 이상은 원래 색 (금빛 아님)');
  assert.equal(await p.locator(carry).getAttribute('data-todo'), null, name + ': 할 일 표시 없음');
  assert.equal(await p.locator(carry).innerText(), R.words(1).carry, name + ': 단추 글 그대로');
  await R.button(p, R.words(1).carry).tap();
  await p.locator('#rv-title').filter({hasText:'최현 박사의 연구실'}).waitFor();
  assert.equal(await scrollOf(p), 0, name + ': 연구실은 맨 위에서 시작');
  assert.deepEqual(errors, [], name + ': 페이지 오류');
  await context.close();
  lines.push(name + ': 홈 먼저 → 금빛 없이 첫 부품·안내 글 창 안 (' + first.top + '~' + first.bottom + ' / 창 ' + first.window.join('~') + ', 고침 123), 키보드로 고르면 창 그대로, 손가락으로 고른 뒤 원래 색 단추 창 안 (' + v.top + '~' + v.bottom + ')');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    await eightOwn(browser, origin, lines);
    await eightNone(browser, origin, lines, {size:{width:568, height:320}, key:'t0-none-568x320'});
    await elevenOwn(browser, origin, lines);
    await eightNone(browser, origin, lines, {size:{width:844, height:340}, key:'t0-none-844x340-old', oldSafari:true});
  } finally { await browser.close(); }
  for (const line of lines) console.log(line);
  console.log("연구실 앞 조립 창·사진 창 가로 화면: 홈 먼저 짚으면 금빛 부품, 사진·자리를 고른 그때 다음 단추 창 안 (고침 122) · " + lines.length + '경우 · no errors');
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
