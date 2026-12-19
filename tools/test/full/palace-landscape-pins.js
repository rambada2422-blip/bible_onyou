// 크리스마스 최종판 고침 108 (12-19) · 원정 여덟째~열째 재앙 현장에서 할 일 전에 '다음'을 누르면, 가로 화면에서도 짚을 금빛 원이 화면 안에 남는다.
// 가로 화면 (높이 500px 이하)은 그림이 왼쪽 칸 위, 할 일 칸이 그 아래다. 할 일 전 '다음'은 할 일 칸을 화면에 맞추는데, 그러면 그림이 위로 밀려
// 문의 세 표식·행렬의 아이들과 가축·메뚜기가 지나간 밭·흑암에서 찍을 사람의 원이 화면 위 밖에 남았다.
// (아이 흉내 146·147판, 844×390 11~13·14~19세: 유월절 문 앞에서 '그날 밤 현장으로'만 거듭 누르다 멈춤. 12-19 측정: 세 나이·844×390과 568×320에서
//  문의 원 3개 중 0개가 화면 안. 행렬·메뚜기 밭·흑암 두 거처도 원 0개. 세로 360×740·390×844는 3개 모두 화면 안.)
// 고침: '다음'이 할 일 칸을 맞춘 뒤, 아직 짚지 않은 금빛 원이 다 보이는 데까지만 글 칸을 되올린다 (palace.js showPins).
// 행렬은 원을 짚거나 '살피기' 단추로 민 뒤, 이어서 누를 것 (진해진 '살피기' 단추나 밀어서 들어온 원)을 화면 안으로 옮긴다 (palace-midnight.js showNext).
// 새 문구 없음. 색·순서·기록은 그대로다.
// 화면 안인지는 글 칸 (.palace-scroll)의 테두리 안에 원 전체가 드는지로 잰다. 손가락 누르기는 시험 도구가 화면을 옮겨 주므로 누르기 전에 잰다.
// ① 문: 844×390 세 나이, 844×340 14~19세, 568×320 11~13세 — '다음' 뒤 세 원이 화면 안·금빛, 하나씩 짚을 때마다 남은 원이 화면 안, 셋 뒤 표시 없음
// ② 행렬: 844×390 11~13세, 844×340 8~10세, 568×320 14~19세 — '다음' 뒤 가축 원이 화면 안·금빛, 짚은 뒤 진한 '오른쪽 살피기'가 화면 안,
//    밀어서 아이들 원이 들어오면 그 원이 화면 안 (옆으로도 관찰경 안), 짚으면 표시 없음
// ③ 메뚜기가 지나간 밭 (844×390 11~13세, 568×320 14~19세), 흑암 빛이 있는 거처 (844×390 14~19세, 844×340 11~13세),
//    흑암 어두운 방 (568×320 11~13세) — '다음' 뒤 원 둘이 화면 안·금빛, 하나를 짚으면 이어서 할 일로 (흑암은 '사진 남기기'가 화면 안)
// ④ 세로 360×740 11~13세 문 — '다음' 뒤 세 원이 화면 안 (예전과 같음)
// ⑤ 페이지 오류 없음
// node tools/test/full/palace-landscape-pins.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-landscape-pins');
const GOLD = 'rgb(255, 207, 92)';
const DOOR = ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식'];
const AGE = ['8~10세', '11~13세', '14~19세'];
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];

async function seed(p, origin, age, at) {
  await p.goto(origin + '/index.html');
  await p.evaluate(([age, at, order]) => {
    const done = Object.fromEntries(order.slice(0, order.indexOf(at)).map(id => [id, true]));
    localStorage.setItem('onyou.campaign.v1', JSON.stringify({v:1, tier:age, sound:false, slots:{[age]:{done, note:{}, at, departed:false}}}));
    const tier = BO.content.tiers[age];
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier:tier.id, char:tier.char, done:{}, cards:[], notes:{}, routed:false}));
  }, [age, at, ORDER]);
  await p.reload();
  await p.locator('#campaign-open').tap();
  await p.locator('#campaign-continue').tap();
}
// 재앙 장면: 예상을 고르고 현장으로 (palace-late-nudge.js와 같음).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}
// 세 친구 짐 꾸리기 (palace-late-nudge.js와 같음).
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

async function page(browser, size, what) {
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const t = {p, errors, next:S.palaceNext(p), settle:() => p.waitForTimeout(300)};
  // 글 칸 (.palace-scroll)의 테두리 안에 전체가 드는지. side: 옆으로도 이 칸 (관찰경) 안에 드는지.
  t.place = (loc, side) => loc.evaluate((n, side) => {
    const box = n.closest('.palace-scroll').getBoundingClientRect(), r = n.getBoundingClientRect();
    const inside = r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
    const frame = side ? n.closest(side).getBoundingClientRect() : null;
    const across = !frame || r.left >= frame.left - 1 && r.right <= frame.right + 1;
    return {inside, across, top:Math.round(r.top), bottom:Math.round(r.bottom), band:[Math.round(box.top), Math.round(box.bottom)]};
  }, side || null);
  t.shown = async (loc, where, side) => {
    const m = await t.place(loc, side);
    assert.ok(m.inside, what + ' ' + where + ': 화면 밖 (위아래 ' + m.top + '~' + m.bottom + ', 보이는 칸 ' + m.band.join('~') + ')');
    if (side) assert.ok(m.across, what + ' ' + where + ': 관찰경 옆 밖');
  };
  t.gold = async (loc, where) => {
    const r = await loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName}));
    assert.equal(r.border, GOLD, what + ' ' + where + ': 원 테 ' + r.border);
    assert.equal(r.glow, 'young-pin', what + ' ' + where + ': 원의 빛남 ' + r.glow);
  };
  t.note = async re => {
    const note = p.locator('.palace-tour-need');
    assert.equal(await note.isVisible(), true, what + ': 아래 띠의 알림이 보이지 않음');
    assert.match(await note.innerText(), re, what + ': 알림 글');
  };
  t.shot = file => p.screenshot({path:path.join(out, file + '.jpg'), quality:84});
  return t;
}

// ① 문
async function door(browser, origin, age, size) {
  const what = '문 ' + AGE[age] + ' ' + size.width + '×' + size.height;
  const t = await page(browser, size, what), {p, next, settle} = t;
  const todo = p.locator('[data-midnight-todo]'), ring = label => S.button(p, label);
  await seed(p, origin, age, 'passover');
  await S.passoverRoom(p);
  await S.chapterTitle(p, '떠나라고 한 밤');
  await p.locator('[data-midnight-view=door]').waitFor(); await settle();
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=door]').count(), 1, what + ": 짚기 전 '다음'을 누르니 문을 떠남");
  await t.note(/문에서 표식이 있는 세 곳을 모두 짚어요/);
  assert.equal(await todo.count(), 1, what + " 짚기 전 '다음' 뒤: 표시가 없음");
  for (const label of DOOR) { await t.shown(ring(label), "'다음' 뒤 " + label); await t.gold(ring(label), "'다음' 뒤 " + label); }
  await t.shot('문-' + AGE[age] + '-' + size.width + 'x' + size.height + '-다음뒤');
  for (let k = 0; k < DOOR.length; k++) {
    for (const label of DOOR.slice(k)) await t.shown(ring(label), DOOR.slice(0, k).length + '개 짚은 뒤 ' + label);
    await ring(DOOR[k]).tap(); await settle();
  }
  const left = await p.evaluate(() => ({todo:!!document.querySelector('[data-midnight-todo]'), nudge:document.querySelector('[data-tour-nudge]')?.dataset.tourNudge || null,
    pressed:[...document.querySelectorAll('.palace-picture .pf-pin')].map(n => n.getAttribute('aria-pressed')).join(',')}));
  // 8~10세는 열째 재앙에 8~10세 줄 글이 없어 (palace-watch-scenes.js palaceYoungLines 6~8장만) palace.js가 이 장을 11세 이상처럼 보고
  // data-tour-nudge를 붙이고, palace-midnight.js는 8~10세 표시를 늘 켜 두므로 그 이름표를 거두지 않는다. 보이는 모양은 없다 (예전부터, 고침 108과 무관).
  if (age === 0) left.nudge = null;
  assert.deepEqual(left, {todo:false, nudge:null, pressed:'true,true,true'}, what + ' 셋 다 짚은 뒤: 표시가 남음');
  assert.equal(await p.locator('.palace-tour-need').isVisible(), false, what + ' 셋 다 짚은 뒤: 알림이 남음');
  assert.deepEqual(t.errors, [], what + ': 페이지 오류');
  await p.close();
  return what;
}

// ② 행렬
async function road(browser, origin, age, size) {
  const what = '행렬 ' + AGE[age] + ' ' + size.width + '×' + size.height;
  const t = await page(browser, size, what), {p, next, settle} = t;
  const todo = p.locator('[data-midnight-todo]');
  const herd = S.button(p, '사람들 곁의 가축'), kids = S.button(p, '어른과 함께 걷는 아이들');
  const right = S.button(p, '오른쪽 살피기'), go = loc => loc.evaluate(n => n.hasAttribute('data-midnight-go'));
  await seed(p, origin, age, 'passover');
  await S.passoverRoom(p);
  await S.chapterTitle(p, '떠나라고 한 밤');
  await p.locator('[data-midnight-view=door]').waitFor();
  for (const label of DOOR) await S.button(p, label).tap();
  // 두 집 → 바로의 명령 → 짐 꾸리기 → 행렬 (palace-late-nudge.js와 같은 길)
  await S.turn(p);
  await enterScene(p, '[data-midnight-view=mourn]');
  await next.tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
  await S.turn(p); await S.turn(p);
  await p.locator('.palace-panel .palace-option').first().tap();
  await p.locator('[data-midnight-view=family]').waitFor();
  await pack(p);
  await S.turn(p);
  await p.locator('[data-midnight-view=road]').waitFor(); await settle();
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=road]').count(), 1, what + ": 짚기 전 '다음'을 누르니 행렬을 떠남");
  await t.note(/행렬에서 아이들과 가축을 찾아 짚어요/);
  assert.equal(await todo.count(), 1, what + " 짚기 전 '다음' 뒤: 표시가 없음");
  await t.shown(herd, "'다음' 뒤 가축 원", '.midnight-pan'); await t.gold(herd, "'다음' 뒤 가축 원");
  await t.shot('행렬-' + AGE[age] + '-' + size.width + 'x' + size.height + '-다음뒤');
  await herd.tap(); await settle();
  assert.equal(await todo.count(), 1, what + ' 가축을 짚은 뒤: 표시가 꺼짐');
  assert.equal(await go(right), true, what + " 가축을 짚은 뒤: 아이들 원이 오른쪽 밖인데 '오른쪽 살피기' 표시가 없음");
  await t.shown(right, "가축을 짚은 뒤 진한 '오른쪽 살피기'");
  await t.shot('행렬-' + AGE[age] + '-' + size.width + 'x' + size.height + '-가축뒤');
  for (let i = 0; i < 6 && await go(right); i++) {
    await t.shown(right, (i + 1) + "번째 '오른쪽 살피기' 전");
    await right.tap(); await settle();
  }
  assert.equal(await go(right), false, what + ": 여섯 번 밀어도 아이들 원이 들어오지 않음");
  await t.shown(kids, '밀어서 들어온 아이들 원', '.midnight-pan'); await t.gold(kids, '밀어서 들어온 아이들 원');
  await t.shot('행렬-' + AGE[age] + '-' + size.width + 'x' + size.height + '-아이들');
  await kids.tap(); await settle();
  // 8~10세의 data-tour-nudge 이름표는 문과 같은 까닭으로 남는다 (보이는 모양 없음, 예전부터).
  assert.equal(await todo.count() + (age ? await p.locator('[data-tour-nudge]').count() : 0), 0, what + ' 아이들을 짚은 뒤: 표시가 남음');
  assert.equal(await p.locator('.palace-tour-need').isVisible(), false, what + ' 아이들을 짚은 뒤: 알림이 남음');
  assert.deepEqual(t.errors, [], what + ': 페이지 오류');
  await p.close();
  return what;
}

// ③ 메뚜기가 지나간 밭
async function locust(browser, origin, age, size) {
  const what = '메뚜기 밭 ' + AGE[age] + ' ' + size.width + '×' + size.height;
  const t = await page(browser, size, what), {p, next, settle} = t;
  const pins = p.locator('.palace-picture .pf-pin');
  await seed(p, origin, age, 'locusts');
  await S.chapterTitle(p, '해를 가린 메뚜기 떼');
  for (let i = 0; i < 3; i++) await S.turn(p);
  await enterScene(p, '[data-locust-view=field]'); await settle();
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-locust-view=field]').count(), 1, what + ": 짚기 전 '다음'을 누르니 칸을 떠남");
  await t.note(/줄기나 바구니 하나를 짚어 보세요/);
  assert.equal(await p.locator('[data-locust-nudge=pins]').count(), 1, what + " 짚기 전 '다음' 뒤: 원 표시가 없음");
  assert.equal(await pins.count(), 2, what + ': 원 수');
  for (let k = 0; k < 2; k++) { await t.shown(pins.nth(k), "'다음' 뒤 " + (k + 1) + '번째 원'); await t.gold(pins.nth(k), "'다음' 뒤 " + (k + 1) + '번째 원'); }
  await t.shot('메뚜기밭-' + AGE[age] + '-' + size.width + 'x' + size.height + '-다음뒤');
  await pins.first().tap(); await settle();
  assert.equal(await p.locator('[data-locust-nudge]').count(), 0, what + ' 원을 짚은 뒤: 표시가 남음');
  assert.deepEqual(t.errors, [], what + ': 페이지 오류');
  await p.close();
  return what;
}

// ③ 흑암 두 거처
async function darkness(browser, origin, age, size, place) {
  const what = '흑암 ' + (place === 'light' ? '빛이 있는 거처 ' : '어두운 방 ') + AGE[age] + ' ' + size.width + '×' + size.height;
  const t = await page(browser, size, what), {p, next, settle} = t;
  const pins = p.locator('.palace-picture .pf-pin');
  const take = p.locator('.pf-tools').getByRole('button', {name:'사진 남기기', exact:true});
  await seed(p, origin, age, 'darkness');
  await S.chapterTitle(p, '사흘 동안의 어둠');
  await enterScene(p, '[data-darkness-view=room]'); await settle();
  if (place === 'light') { await p.locator('[data-darkness-place=light]').tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle(); }
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-view=' + place + ']').count(), 1, what + ": 찍기 전 '다음'을 누르니 칸을 떠남");
  await t.note(place === 'light' ? /빛이 있는 거처에서 사진을 한 장 남겨요/ : /어두운 방 쪽도 사진으로 한 장 남겨요/);
  assert.equal(await p.locator('[data-darkness-pick]').count(), 1, what + " 찍기 전 '다음' 뒤: 원 표시가 없음");
  assert.equal(await pins.count(), 2, what + ': 원 수');
  for (let k = 0; k < 2; k++) { await t.shown(pins.nth(k), "'다음' 뒤 " + (k + 1) + '번째 원'); await t.gold(pins.nth(k), "'다음' 뒤 " + (k + 1) + '번째 원'); }
  await t.shot('흑암' + place + '-' + AGE[age] + '-' + size.width + 'x' + size.height + '-다음뒤');
  await pins.first().tap(); await settle();
  assert.equal(await p.locator('[data-darkness-pick]').count(), 0, what + ' 원을 짚은 뒤: 원 표시가 남음');
  assert.equal(await take.isEnabled(), true, what + " 원을 짚은 뒤: '사진 남기기'를 누를 수 없음");
  await t.shown(take, "원을 짚은 뒤 '사진 남기기'");
  assert.deepEqual(t.errors, [], what + ': 페이지 오류');
  await p.close();
  return what;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const done = [];
  try {
    const origin = await gameOrigin(browser);
    for (const age of [0, 1, 2]) done.push(await door(browser, origin, age, {width:844, height:390}));
    done.push(await door(browser, origin, 2, {width:844, height:340}));
    done.push(await door(browser, origin, 1, {width:568, height:320}));
    done.push(await door(browser, origin, 1, {width:360, height:740}));
    done.push(await road(browser, origin, 1, {width:844, height:390}));
    done.push(await road(browser, origin, 0, {width:844, height:340}));
    done.push(await road(browser, origin, 2, {width:568, height:320}));
    done.push(await locust(browser, origin, 1, {width:844, height:390}));
    done.push(await locust(browser, origin, 2, {width:568, height:320}));
    done.push(await darkness(browser, origin, 2, {width:844, height:390}, 'light'));
    done.push(await darkness(browser, origin, 1, {width:844, height:340}, 'light'));
    done.push(await darkness(browser, origin, 1, {width:568, height:320}, 'room'));
  } finally {
    await browser.close();
  }
  console.log(done.join(' · '));
  console.log("원정 여덟째~열째 재앙 할 일 전 '다음' 뒤 금빛 원이 가로 화면 안 · " + done.length + '경우 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
