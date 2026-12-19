// 크리스마스 최종판 고침 123 (12-20) · '시간 나침반 조립' 11세 이상의 가로 화면.
// 가로 봇 222판 (11~13세 844×390)·223판 (14~19세 844×390, 둘 다 원정 광야부터)에서 찾음: 조립 창에서 부품을 고르지 않고
// 기계 위 홈만 열 번 눌렀다 (⚙ 네 번, ➤ 세 번, ◉ 세 번). 11세 이상은 처음에 금빛이 없어 (고침 88) 고침 122도 움직이지 않았고,
// 부품함과 '아래 부품함에서 먼저 하나를 골라 보세요.' 안내 글이 창 밖이었다. 봇은 '성막으로' 나가 '타임머신 귀환 준비'와
// 조립 창을 오가다 본편으로 빠졌다. 측정 (80980f5e, 가로 네 크기 × 11~13·14~19세 8경우): 홈을 먼저 짚은 뒤 첫 부품이 창 안 0/8,
// 부품을 고른 뒤 빈 홈 셋이 모두 창 안 0/8 (568×320은 하나만), 끼운 뒤 안내 글이 창 안 0/8.
// 고친 뒤 (새 문구 없음. 맞는 부품·홈은 알려 주지 않는다. 키보드로 누른 때는 그대로):
// 1) 11~13세 844×390 (봇 222판): 손가락으로 홈을 먼저 짚은 그때 안내 글과 첫 부품이 창 안, 금빛·할 일 표시 없음. 부품을 고른 그때
//    빈 홈 셋이 모두 창 안 (금빛·테 없음). 다른 모양의 홈은 안내 글만 바꾼다. 맞는 홈에 끼운 그때 남은 부품과 '…를 끼웠어요.'가 창 안.
//    다음 부품은 끌어서 끼운다 (끌기 시작한 그때 기계가 창 안으로 와 홈에 놓을 수 있다). 셋을 끼우면 '가져갈 사진 한 장'.
// 2) 14~19세 568×320 (가장 작은 가로): 키보드로 홈을 먼저 짚으면 창 그대로. 그 홈을 손가락으로 다시 짚으면 첫 부품·안내 글이 창 안.
//    부품을 고른 그때 빈 홈 셋이 창 안, 끼운 그때 남은 부품이 창 안. 셋을 끼우면 '가져갈 사진 한 장'.
// 3) 11~13세 390×844 (세로): 다 보이니 창은 그대로 (홈 먼저·부품 고름·끼움 모두 맨 위).
// 세 경우 모두 페이지 오류 0.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const R = require('../campaign/road-scenes');

const out = path.resolve(process.argv[2] || 'dist/check/compass-landscape-older');
const GOLD = 'rgb(246, 189, 91)';
const TEN = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const PARTS = [['최온의 톱니바퀴', '톱니바퀴'], ['휴의 나침반 바늘', '나침반 바늘'], ['온우의 등불 유리', '등불 유리']];

// 창 안에 다 보이는가 (창과 화면이 겹친 곳 안). all이면 맞는 것 모두.
const inside = (p, sel, all = false) => p.evaluate(({sel, all}) => {
  const d = document.querySelector('.rv-dialog'), list = [...d.querySelectorAll(sel)].slice(0, all ? undefined : 1);
  if (!list.length) return null;
  const q = d.getBoundingClientRect(), top = Math.max(0, q.top), bottom = Math.min(innerHeight, q.bottom);
  const each = list.map(e => { const r = e.getBoundingClientRect(); return {seen: r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1, top: Math.round(r.top), bottom: Math.round(r.bottom)}; });
  return {seen: each.every(e => e.seen), top: Math.min(...each.map(e => e.top)), bottom: Math.max(...each.map(e => e.bottom)), each: each.map(e => e.seen ? 'O' : 'X').join(''),
    window: [Math.round(top), Math.round(bottom)], scroll: Math.round(d.scrollTop)};
}, {sel, all});
const scrollOf = p => p.evaluate(() => Math.round(document.querySelector('.rv-dialog').scrollTop));
// 금빛·할 일 표시·홈 테가 하나도 없는가 (11세 이상, 고침 88의 표시가 켜지기 전).
const plain = p => p.evaluate(GOLD => {
  const d = document.querySelector('.rv-dialog');
  return {gold: [...d.querySelectorAll('button')].filter(b => getComputedStyle(b).backgroundColor === GOLD).map(b => b.getAttribute('aria-label') || b.textContent.trim()),
    todo: [...d.querySelectorAll('[data-todo]')].map(b => b.getAttribute('aria-label')), hint: [...d.querySelectorAll('.rv-hint')].map(b => b.getAttribute('aria-label'))};
}, GOLD);
const tapCenter = async (p, locator) => {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await p.waitForTimeout(350);
};
const feedback = p => p.locator('.rv-feedback').innerText().then(t => t.trim());

async function open(browser, origin, {age, size}) {
  const context = await browser.newContext({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(25000);
  // 광야까지 마친 원정 저장을 심고 성막부터 (4-117과 같다. 시내산 사진 없이).
  await p.goto(origin + '/index.html');
  await p.evaluate(({ids, age}) => {
    const done = {}; ids.forEach(id => { done[id] = true; });
    const road = {done:{sea:true, desert:true}, note:{}, marks:{sea:{route:'shelf', light:true, traveler:true, back:0, slips:0}, desert:{turns:14, waits:2, sun:6, water:2, rests:0, tired:false}}};
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at:'passover', departed:true, road}}}));
    const t = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:t.id, char:t.char, done:{}, cards:[], notes:{}, routed:false}));
  }, {ids:TEN, age});
  await p.goto(origin + '/index.html#road-tent');
  await p.getByRole('heading', {name:'구름이 떠오르면', level:1}).waitFor();
  await R.tabernacle(p);
  await R.button(p, R.words(age).ready).tap();
  await p.locator('#rv-title').filter({hasText:'시간 나침반 조립'}).waitFor();
  await p.waitForTimeout(300);
  return {context, p, errors};
}

// 손가락으로 홈을 먼저 짚는다 (봇 222·223판처럼). landscape면 짚기 전 첫 부품은 창 밖 (전제)이고 짚은 뒤 창 안.
async function slotFirst(p, name, landscape, slot) {
  await slot.scrollIntoViewIfNeeded();
  const kept = await scrollOf(p);
  if (landscape) assert.equal((await inside(p, '.rv-part:not(:disabled)')).seen, false, name + ': 홈을 짚기 전 첫 부품은 창 밖 (이 시험의 전제)');
  await tapCenter(p, slot);
  assert.equal(await feedback(p), '아래 부품함에서 먼저 하나를 골라 보세요.', name + ': 홈을 먼저 짚은 안내 글 그대로');
  const part = await inside(p, '.rv-part:not(:disabled)'), note = await inside(p, '.rv-feedback');
  assert(part.seen, name + ': 홈을 먼저 짚은 그때 첫 부품이 창 안 ' + JSON.stringify(part));
  assert(note.seen, name + ': 홈을 먼저 짚은 그때 안내 글이 창 안 ' + JSON.stringify(note));
  assert.deepEqual(await plain(p), {gold:[], todo:[], hint:[]}, name + ': 홈 먼저 뒤에도 금빛·할 일 표시·테 없음');
  if (!landscape) assert.equal(await scrollOf(p), kept, name + ': 세로 화면은 다 보이니 창 그대로');
  return part;
}

// 부품을 손가락으로 고른 그때 빈 홈이 모두 창 안이고, 맞는 홈은 알리지 않는다.
async function pick(p, name, landscape, i) {
  const kept = await scrollOf(p);
  await tapCenter(p, R.button(p, PARTS[i][0]));
  assert.match(await feedback(p), new RegExp(PARTS[i][1] + ' 선택'), name + ': 고른 안내 글 그대로');
  const holes = await inside(p, '.rv-socket:not(:disabled)', true);
  assert(holes.seen, name + ': ' + PARTS[i][1] + '를 고른 그때 빈 홈이 모두 창 안 ' + JSON.stringify(holes));
  assert.deepEqual(await plain(p), {gold:[], todo:[], hint:[]}, name + ': 고른 뒤에도 맞는 홈은 알리지 않음');
  if (!landscape) assert.equal(await scrollOf(p), kept, name + ': 세로 화면은 창 그대로');
  return holes;
}

// 맞는 홈에 끼운 그때 남은 부품과 '…를 끼웠어요.'가 창 안.
async function fit(p, name, landscape, i) {
  const kept = await scrollOf(p);
  await tapCenter(p, R.button(p, PARTS[i][1] + ' 홈'));
  await R.button(p, PARTS[i][1] + ' 조립됨').waitFor();
  await p.waitForTimeout(250);
  assert.match(await feedback(p), /끼웠어요\.$/, name + ': 끼운 안내 글 그대로');
  const part = await inside(p, '.rv-part:not(:disabled)'), note = await inside(p, '.rv-feedback');
  assert(part.seen, name + ': ' + PARTS[i][1] + '를 끼운 그때 남은 부품이 창 안 ' + JSON.stringify(part));
  assert(note.seen, name + ': 끼운 그때 안내 글이 창 안 ' + JSON.stringify(note));
  if (!landscape) assert.equal(await scrollOf(p), kept, name + ': 세로 화면은 창 그대로');
  return part;
}

// 마우스로 부품을 끌어 홈에 놓는다. 끌기 시작한 그때 (부품 누름) 기계가 창 안으로 오고, 홈은 그 뒤 자리에서 찾는다.
async function dragFit(p, name, i) {
  const item = R.button(p, PARTS[i][0]);
  await item.scrollIntoViewIfNeeded();
  const a = await item.boundingBox();
  const x = a.x + a.width / 2, y = a.y + a.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 6, y - 6);
  await p.mouse.move(x + 12, y - 12);
  await p.waitForTimeout(250);
  const hole = R.button(p, PARTS[i][1] + ' 홈');
  const seen = await inside(p, '.rv-socket:not(:disabled)', true);
  assert(seen.seen, name + ': 끌기 시작한 그때 빈 홈이 모두 창 안 ' + JSON.stringify(seen));
  const z = await hole.boundingBox();
  for (let k = 1; k <= 8; k++) await p.mouse.move(x + 12 + (z.x + z.width / 2 - x - 12) * k / 8, y - 12 + (z.y + z.height / 2 - y + 12) * k / 8);
  await p.mouse.up();
  await R.button(p, PARTS[i][1] + ' 조립됨').waitFor();
  await p.waitForTimeout(250);
  const part = await inside(p, '.rv-part:not(:disabled)');
  assert(part.seen, name + ': 끌어 끼운 그때 남은 부품이 창 안 ' + JSON.stringify(part));
}

async function done(p, name, errors, context) {
  await p.locator('#rv-title').filter({hasText:'가져갈 사진 한 장'}).waitFor();
  assert.deepEqual(errors, [], name + ': 페이지 오류 ' + JSON.stringify(errors));
  await context.close();
}

async function elevenWide(browser, origin, lines) {
  const name = '11~13세 844×390 (봇 222판)';
  const {context, p, errors} = await open(browser, origin, {age:1, size:{width:844, height:390}});
  // 봇처럼 처음 보이는 홈 (⚙)을 먼저 짚는다.
  const first = await slotFirst(p, name, true, R.button(p, '톱니바퀴 홈'));
  await p.locator('.rv-dialog').screenshot({path:path.join(out, 't1-844x390-1-홈먼저.jpg'), quality:86});
  const holes = await pick(p, name, true, 0);
  await p.locator('.rv-dialog').screenshot({path:path.join(out, 't1-844x390-2-부품고른뒤.jpg'), quality:86});
  // 다른 모양의 홈은 안내 글만 바꾼다 (끼우지 않는다).
  await tapCenter(p, R.button(p, '나침반 바늘 홈'));
  assert.equal(await feedback(p), '고른 부품과 홈의 모양을 맞춰 보세요.', name + ': 다른 모양의 홈');
  assert.equal(await R.button(p, '나침반 바늘 홈').count(), 1, name + ': 다른 모양의 홈에는 끼우지 않음');
  const left = await fit(p, name, true, 0);
  await dragFit(p, name, 1);
  await pick(p, name, true, 2);
  await tapCenter(p, R.button(p, '등불 유리 홈'));
  await done(p, name, errors, context);
  lines.push(name + ': 홈 먼저 → 첫 부품 창 안 (' + first.top + '~' + first.bottom + ' / 창 ' + first.window.join('~') + '), 고른 뒤 빈 홈 셋 창 안 (' + holes.top + '~' + holes.bottom + '), 끼운 뒤 남은 부품 창 안 (' + left.top + '~' + left.bottom + '), 끌어 끼우기, 금빛·테 없음');
}

async function olderSmall(browser, origin, lines) {
  const name = '14~19세 568×320';
  const {context, p, errors} = await open(browser, origin, {age:2, size:{width:568, height:320}});
  // 키보드로 홈을 먼저 짚으면 안내 글만 바뀌고 창은 그대로 (첫 부품은 여전히 창 밖).
  const slot = R.button(p, '톱니바퀴 홈');
  await slot.focus();
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Tab');
  assert(await p.evaluate(() => document.activeElement?.classList.contains('rv-socket') && document.activeElement.matches(':focus-visible')), name + ': 키보드 초점이 홈에');
  const kept = await scrollOf(p);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  assert.equal(await feedback(p), '아래 부품함에서 먼저 하나를 골라 보세요.', name + ': 키보드로 홈을 먼저 짚은 안내 글');
  assert.equal(await scrollOf(p), kept, name + ': 키보드로 홈을 짚으면 창 그대로');
  // 그 홈을 손가락으로 다시 짚는다 (마지막 입력으로 가린다, 고침 122와 같다).
  const first = await slotFirst(p, name, true, slot);
  const holes = await pick(p, name, true, 0);
  await fit(p, name, true, 0);
  await pick(p, name, true, 1);
  const left = await fit(p, name, true, 1);
  await pick(p, name, true, 2);
  await tapCenter(p, R.button(p, '등불 유리 홈'));
  await done(p, name, errors, context);
  lines.push(name + ': 키보드로 홈 → 창 그대로, 손가락으로 홈 → 첫 부품 창 안 (' + first.top + '~' + first.bottom + ' / 창 ' + first.window.join('~') + '), 고른 뒤 빈 홈 창 안 (' + holes.each + '), 끼운 뒤 남은 부품 창 안 (' + left.top + '~' + left.bottom + ')');
}

async function elevenTall(browser, origin, lines) {
  const name = '11~13세 390×844 (세로)';
  const {context, p, errors} = await open(browser, origin, {age:1, size:{width:390, height:844}});
  await slotFirst(p, name, false, R.button(p, '톱니바퀴 홈'));
  for (let i = 0; i < 3; i++) {
    await pick(p, name, false, i);
    if (i < 2) await fit(p, name, false, i);
    else await tapCenter(p, R.button(p, '등불 유리 홈'));
  }
  assert.equal(await p.evaluate(() => document.querySelector('.rv-dialog').scrollTop), 0, name + ': 사진 창은 맨 위에서 연다');
  await done(p, name, errors, context);
  lines.push(name + ': 홈 먼저·부품 고름·끼움 모두 창 그대로 (다 보임)');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    await elevenWide(browser, origin, lines);
    await olderSmall(browser, origin, lines);
    await elevenTall(browser, origin, lines);
  } finally { await browser.close(); }
  for (const line of lines) console.log(line);
  console.log("시간 나침반 조립 11세 이상 가로 화면: 홈 먼저 짚으면 부품함, 부품을 고르면 기계, 끼우면 남은 부품이 창 안 (고침 123) · " + lines.length + '경우 · no errors');
})().catch(e => { console.error('FAIL', e.stack || e); process.exit(1); });
