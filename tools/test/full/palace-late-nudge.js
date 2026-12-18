// 크리스마스 최종판 (12-18, 고침 71) · 여덟째~열째 재앙 (원정, 11세 이상): 할 일 전에 '다음'을 누르면 그때부터 할 일을 표시한다.
// 우박 밭 (고침 70, palace-hail-nudge.js)과 같은 규칙이다. 12-18 화면 탐색: 아이 흉내 71·72판이 멈춘 우박 밭과 같은 모양으로,
// 11세 이상은 메뚜기가 지나간 밭·흑암의 두 거처·한밤의 문과 행렬에서 흰 원과 진한 '다음'만 보이고, '다음'을 누르면 글 알림만 떴다.
// 처음 모양은 그대로다 (palace-locust-young.js·palace-darkness-young.js·palace-midnight-young.js가 11~13세 처음 화면을 본다).
// 새 문구 없음. 색은 8~10세 규칙과 같다.
// 1) 메뚜기 11~13세 360×740: 지나간 밭 → 짚기 전 '다음' → 밭에 머물고 알림, 두 원 금빛·'다음' 옅음 → 원 하나 → 표시 없음·'다음' 진함
//    → 서풍 칸 → 기록 전 '다음' → '다음' 옅음 → 서풍 기록 → 동풍이 남아 '날아온 떼' 칸 단추만 진하고 지금 칸 단추는 옅음
//    → 그 칸에서 동풍 기록 → 표시 없음 → 서풍 칸에서 다음 이야기로 넘어간다.
// 2) 흑암 14~19세 390×844: '빛이 있는 거처' 칸부터 → 찍기 전 '다음' → 원 금빛 → 짚으면 '사진 남기기' 진함 → 남기면 '표식 놓기' 진함
//    → 표식 뒤 어두운 방이 남아 그 칸 단추만 진함 → 그 칸에서 원 금빛 → 짚고 남기면 표시 없음 → 다음 이야기로 넘어간다.
// 3) 한밤 11~13세 360×740: 문 → 짚기 전 '다음' → 세 원 금빛·'다음' 옅음 → 셋 다 짚으면 표시 없음 → 행렬 → 짚기 전 '다음'
//    → 가축 원 금빛·'오른쪽 살피기' 진함 → 가축·오른쪽·아이들 → 표시 없음 → 탐험 기록.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const S = require('../campaign/scenes');

const out = path.resolve(process.argv[2] || 'dist/check/palace-late-nudge');
const DARK = 'rgb(32, 80, 69)', PAPER = 'rgb(241, 231, 211)', GOLD = 'rgb(255, 207, 92)';
const DOOR = ['왼쪽 문설주의 표식', '문 위의 표식', '오른쪽 문설주의 표식'];
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
// 밝기 (0 검정 ~ 1 흰색). 옅은 단추인지 볼 때 쓴다.
const light = color => {
  const [r, g, b] = (color.match(/\d+/g) || [255, 255, 255]).map(Number);
  return (.2126 * r + .7152 * g + .0722 * b) / 255;
};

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

// 재앙 장면: 예상을 고르고 현장으로 (palace-locust-young.js와 같음).
async function enterScene(p, view) {
  if (await p.locator(view).count()) return;
  await p.locator('.palace-panel .palace-option').first().tap();
  await S.palaceNext(p).tap();
  await p.locator(view).waitFor();
}
// 세 친구 짐 꾸리기 (palace-midnight-young.js와 같음).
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

async function page(browser, size) {
  const p = await browser.newPage({viewport:size, isMobile:true, hasTouch:true, deviceScaleFactor:1, locale:'ko-KR'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(20000);
  const t = {
    p, errors,
    next: S.palaceNext(p),
    bg: loc => loc.evaluate(n => getComputedStyle(n).backgroundColor),
    ring: loc => loc.evaluate(n => ({border:getComputedStyle(n).borderTopColor, glow:getComputedStyle(n).animationName})),
    note: () => p.locator('.palace-tour-need').innerText(),
    settle: () => p.waitForTimeout(250),
    shot: file => p.screenshot({path:path.join(out, file + '.jpg'), quality:86}),
  };
  // 다음 이야기로 넘어가는지 (이야기 글이 바뀌거나 탐험 기록 카드가 뜸).
  t.advances = async where => {
    const before = await p.locator('.palace-words').evaluate(n => n.textContent);
    await t.next.tap();
    await p.waitForFunction(text => document.querySelector('#campaign-reward') ||
      document.querySelector('.palace-words')?.textContent !== text, before)
      .catch(() => { throw new Error(where + ': 다음 이야기로 넘어가지 않음'); });
  };
  t.rings = async (pins, want, where) => {
    const n = await pins.count();
    assert.ok(n >= 1, where + ': 원이 없음');
    for (let k = 0; k < n; k++) {
      const r = await t.ring(pins.nth(k));
      if (want) {
        assert.equal(r.border, GOLD, where + ': ' + (k + 1) + '번째 원 테 ' + r.border);
        assert.equal(r.glow, 'young-pin', where + ': ' + (k + 1) + '번째 원의 빛남 ' + r.glow);
      } else {
        assert.notEqual(r.border, GOLD, where + ': ' + (k + 1) + '번째 원이 금빛');
        assert.equal(r.glow, 'none', where + ': ' + (k + 1) + '번째 원이 빛남');
      }
    }
  };
  return t;
}

async function locust(browser, origin) {
  const what = '메뚜기 11~13세';
  const t = await page(browser, {width:360, height:740}), {p, next, bg, settle} = t;
  const nudge = p.locator('[data-locust-nudge]'), pins = p.locator('.palace-picture .pf-pin');
  const tab = key => p.locator('[data-locust-tab=' + key + ']'), step = () => S.button(p, '한 칸 따라가기');
  await seed(p, origin, 1, 'locusts');
  await S.chapterTitle(p, '해를 가린 메뚜기 떼');
  for (let i = 0; i < 3; i++) await S.turn(p);
  await enterScene(p, '[data-locust-view=field]'); await settle();
  // 지나간 밭: 처음은 그대로
  const base = await bg(next);
  assert.equal(await nudge.count(), 0, what + ' 지나간 밭: 처음부터 표시가 붙음');
  assert.notEqual(base, PAPER, what + " 지나간 밭: 처음 '다음'이 옅음");
  assert.equal(await pins.count(), 2);
  await t.rings(pins, false, what + ' 지나간 밭 처음');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-locust-view=field]').count(), 1, what + " 지나간 밭: 짚기 전 '다음'을 누르니 칸을 떠남");
  assert.match(await t.note(), /줄기나 바구니 하나를 짚어 보세요/);
  assert.equal(await p.locator('[data-locust-nudge=pins]').count(), 1, what + " 지나간 밭 짚기 전 '다음' 뒤: 원 표시가 없음");
  await t.rings(pins, true, what + " 지나간 밭 짚기 전 '다음' 뒤");
  assert.equal(await bg(next), PAPER, what + " 지나간 밭 짚기 전 '다음' 뒤: '다음'이 옅지 않음");
  await t.shot('1-메뚜기-지나간밭-다음뒤');
  await pins.first().tap(); await settle();
  assert.equal(await nudge.count(), 0, what + ' 원을 짚은 뒤: 표시가 남음');
  assert.equal(await bg(next), base, what + " 원을 짚은 뒤: '다음'이 다시 진해야 함");
  assert.notEqual((await t.ring(pins.nth(1))).border, GOLD, what + ' 원을 짚은 뒤: 짚지 않은 원이 아직 금빛');
  // 서풍 칸: 처음은 그대로, 기록 전 '다음' 뒤 '다음' 옅음
  await next.tap(); await p.locator('[data-locust-view=west]').waitFor(); await settle();
  const westBase = await bg(next);
  assert.equal(await nudge.count(), 0, what + ' 서풍 칸: 들어오자마자 표시가 붙음');
  assert.notEqual(westBase, PAPER, what + " 서풍 칸: 처음 '다음'이 옅음");
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-locust-view=west]').count(), 1, what + " 서풍 칸: 기록 전 '다음'을 누르니 칸을 떠남");
  assert.match(await t.note(), /손잡이를 옮겨 서풍의 방향을 기록해요/);
  assert.equal(await p.locator('[data-locust-nudge=wind]').count(), 1, what + " 서풍 칸 기록 전 '다음' 뒤: 표시가 없음");
  assert.equal(await bg(next), PAPER, what + " 서풍 칸 기록 전 '다음' 뒤: '다음'이 옅지 않음");
  for (let i = 0; i < 4; i++) await step().tap();
  await settle();
  // 서풍을 기록했지만 동풍이 남았다: '날아온 떼' 칸 단추만 진하고 지금 칸 단추는 옅다.
  assert.equal(await p.locator('[data-locust-nudge=east]').count(), 1, what + ' 서풍 기록 뒤: 동풍 칸 표시가 없음');
  assert.equal(await bg(tab('east')), DARK, what + " 서풍 기록 뒤: '날아온 떼' 칸 단추가 진하지 않음");
  assert.ok(light(await bg(tab('west'))) > .4, what + " 서풍 기록 뒤: 지금 칸 '떠난 떼' 단추가 진함 " + await bg(tab('west')));
  assert.ok(light(await bg(tab('field'))) > .4, what + " 서풍 기록 뒤: '지나간 밭' 칸 단추가 진함");
  assert.equal(await bg(next), PAPER, what + " 서풍 기록 뒤: 동풍 전인데 '다음'이 진함");
  await t.shot('1-메뚜기-서풍기록뒤-동풍칸');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-locust-view=west]').count(), 1, what + " 동풍 전 '다음': 칸을 떠남");
  assert.match(await t.note(), /‘날아온 떼’ 칸에서 동풍도 기록해요/);
  await tab('east').tap(); await p.locator('[data-locust-view=east]').waitFor(); await settle();
  assert.equal(await p.locator('[data-locust-nudge=wind]').count(), 1, what + ' 동풍 칸: 표시가 없음');
  assert.equal(await bg(next), PAPER, what + " 동풍 칸: 기록 전 '다음'이 진함");
  for (let i = 0; i < 4; i++) await step().tap();
  await settle();
  assert.equal(await nudge.count() + await p.locator('[data-tour-nudge]').count(), 0, what + ' 동풍 기록 뒤: 표시가 남음');
  assert.notEqual(await bg(next), PAPER, what + " 동풍 기록 뒤: '다음'이 아직 옅음");
  await tab('west').tap(); await p.locator('[data-locust-view=west]').waitFor(); await settle();
  assert.equal(await nudge.count(), 0, what + ' 다 기록하고 서풍 칸: 표시가 붙음');
  assert.equal(await bg(next), westBase, what + " 다 기록하고 서풍 칸: '다음'이 처음 색이 아님");
  await t.advances(what + ' 다 기록하고 서풍 칸');
  assert.equal(await nudge.count(), 0, what + ' 다음 이야기: 표시가 남음');
  assert.deepEqual(t.errors, []);
  await p.close();
  return what + " 지나간 밭 '다음'→금빛 원→짚기, 서풍 칸 '다음'→기록→'날아온 떼' 칸만 진함→동풍 기록→다음 이야기";
}

async function darkness(browser, origin) {
  const what = '흑암 14~19세';
  const t = await page(browser, {width:390, height:844}), {p, next, bg, settle} = t;
  const nudge = p.locator('[data-darkness-nudge]'), pick = p.locator('[data-darkness-pick]');
  const pins = p.locator('.palace-picture .pf-pin'), place = key => p.locator('[data-darkness-place=' + key + ']');
  const take = p.locator('.pf-tools').getByRole('button', {name:'사진 남기기', exact:true}), mark = p.locator('[data-mark-bright-home]');
  await seed(p, origin, 2, 'darkness');
  await S.chapterTitle(p, '사흘 동안의 어둠');
  await enterScene(p, '[data-darkness-view=room]'); await settle();
  const roomBase = await bg(next);
  assert.equal(await nudge.count() + await pick.count(), 0, what + ' 어두운 방: 처음부터 표시가 붙음');
  assert.notEqual(roomBase, PAPER, what + " 어두운 방: 처음 '다음'이 옅음");
  await t.rings(pins, false, what + ' 어두운 방 처음');
  // '빛이 있는 거처' 칸부터
  await place('light').tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle();
  const lightBase = await bg(next);
  assert.equal(await nudge.count() + await pick.count(), 0, what + ' 빛이 있는 거처: 들어오자마자 표시가 붙음');
  assert.notEqual(lightBase, PAPER, what + " 빛이 있는 거처: 처음 '다음'이 옅음");
  await t.rings(pins, false, what + ' 빛이 있는 거처 처음');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-view=light]').count(), 1, what + " 빛이 있는 거처: 찍기 전 '다음'을 누르니 칸을 떠남");
  assert.match(await t.note(), /빛이 있는 거처에서 사진을 한 장 남겨요/);
  assert.equal(await p.locator('[data-darkness-nudge=photo]').count(), 1, what + " 찍기 전 '다음' 뒤: 표시가 없음");
  assert.equal(await pick.count(), 1, what + " 찍기 전 '다음' 뒤: 원 표시가 없음");
  await t.rings(pins, true, what + " 빛이 있는 거처 찍기 전 '다음' 뒤");
  assert.equal(await take.isDisabled(), true, what + " 짚기 전 '사진 남기기'를 누를 수 있음");
  assert.notEqual(await bg(take), DARK, what + " 짚기 전 '사진 남기기'가 진함");
  assert.equal(await bg(next), PAPER, what + " 찍기 전 '다음' 뒤: '다음'이 옅지 않음");
  await t.shot('2-흑암-빛이있는거처-다음뒤');
  await S.button(p, '아이를 바라보는 여인').tap(); await settle();
  assert.equal(await pick.count(), 0, what + ' 원을 짚은 뒤: 원 표시가 남음');
  assert.equal(await bg(take), DARK, what + " 원을 짚은 뒤: '사진 남기기'가 진하지 않음");
  assert.equal(await bg(next), PAPER, what + " 원을 짚은 뒤: 남기기 전 '다음'이 진함");
  await take.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-nudge=mark]').count(), 1, what + ' 사진을 남긴 뒤: 표식 표시가 없음');
  assert.equal(await bg(mark), DARK, what + " 사진을 남긴 뒤: '밝은 집에 표식 놓기'가 진하지 않음");
  assert.notEqual(await bg(take), DARK, what + " 사진을 남긴 뒤: '사진 남기기'가 아직 진함");
  assert.equal(await bg(next), PAPER, what + " 사진을 남긴 뒤: 표식 전 '다음'이 진함");
  await mark.tap(); await settle();
  // 이 칸은 마쳤지만 어두운 방이 남았다: '애굽의 어두운 방' 칸 단추만 진하고 지금 칸 단추는 옅다.
  assert.equal(await p.locator('[data-darkness-nudge=room]').count(), 1, what + ' 표식 뒤: 어두운 방 칸 표시가 없음');
  assert.equal(await bg(place('room')), DARK, what + " 표식 뒤: '애굽의 어두운 방' 칸 단추가 진하지 않음");
  assert.ok(light(await bg(place('light'))) > .4, what + " 표식 뒤: 지금 칸 '빛이 있는 거처' 단추가 진함 " + await bg(place('light')));
  assert.equal(await bg(next), PAPER, what + " 표식 뒤: 어두운 방 전인데 '다음'이 진함");
  await t.shot('2-흑암-표식뒤-어두운방칸');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-darkness-view=light]').count(), 1, what + " 어두운 방 전 '다음': 칸을 떠남");
  assert.match(await t.note(), /어두운 방 쪽도 사진으로 한 장 남겨요/);
  await place('room').tap(); await p.locator('[data-darkness-view=room]').waitFor(); await settle();
  assert.equal(await p.locator('[data-darkness-nudge=photo]').count(), 1, what + ' 어두운 방 칸: 표시가 없음');
  await t.rings(pins, true, what + ' 어두운 방 칸');
  assert.equal(await bg(next), PAPER, what + " 어두운 방 칸: 찍기 전 '다음'이 진함");
  await pins.first().tap(); await settle();
  assert.equal(await bg(take), DARK, what + " 어두운 방 원을 짚은 뒤: '사진 남기기'가 진하지 않음");
  await take.tap(); await settle();
  assert.equal(await nudge.count() + await pick.count() + await p.locator('[data-tour-nudge]').count(), 0, what + ' 두 거처를 마친 뒤: 표시가 남음');
  assert.equal(await bg(next), roomBase, what + " 두 거처를 마친 뒤: '다음'이 처음 색이 아님");
  await next.tap(); await p.locator('[data-darkness-view=light]').waitFor(); await settle();
  assert.equal(await nudge.count(), 0, what + ' 다 마치고 빛이 있는 거처: 표시가 붙음');
  assert.equal(await bg(next), lightBase, what + " 다 마치고 빛이 있는 거처: '다음'이 처음 색이 아님");
  await t.advances(what + ' 다 마치고 빛이 있는 거처');
  assert.equal(await nudge.count() + await pick.count(), 0, what + ' 다음 이야기: 표시가 남음');
  assert.deepEqual(t.errors, []);
  await p.close();
  return what + " 빛이 있는 거처 '다음'→금빛 원→'사진 남기기'→'표식 놓기'→어두운 방 칸만 진함→금빛 원→'사진 남기기'→다음 이야기";
}

async function midnight(browser, origin) {
  const what = '한밤 11~13세';
  const t = await page(browser, {width:360, height:740}), {p, next, bg, settle} = t;
  const todo = p.locator('[data-midnight-todo]'), doorPins = p.locator('.palace-picture .pf-pin');
  const go = loc => loc.evaluate(n => n.hasAttribute('data-midnight-go'));
  await seed(p, origin, 1, 'passover');
  await S.passoverRoom(p);
  await S.chapterTitle(p, '떠나라고 한 밤');
  await p.locator('[data-midnight-view=door]').waitFor(); await settle();
  const base = await bg(next);
  assert.equal(await todo.count(), 0, what + ' 문: 처음부터 표시가 붙음');
  assert.notEqual(base, PAPER, what + " 문: 처음 '다음'이 옅음");
  await t.rings(doorPins, false, what + ' 문 처음');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=door]').count(), 1, what + " 문: 짚기 전 '다음'을 누르니 문을 떠남");
  assert.match(await t.note(), /문에서 표식이 있는 세 곳을 모두 짚어요/);
  assert.equal(await todo.count(), 1, what + " 문 짚기 전 '다음' 뒤: 표시가 없음");
  await t.rings(doorPins, true, what + " 문 짚기 전 '다음' 뒤");
  assert.equal(await bg(next), PAPER, what + " 문 짚기 전 '다음' 뒤: '다음'이 옅지 않음");
  await t.shot('3-한밤-문-다음뒤');
  await S.button(p, DOOR[0]).tap(); await settle();
  assert.equal(await todo.count(), 1, what + ' 문 하나 짚은 뒤: 표시가 꺼짐');
  for (const label of DOOR.slice(1)) await S.button(p, label).tap();
  await settle();
  assert.equal(await todo.count() + await p.locator('[data-tour-nudge]').count(), 0, what + ' 문 셋 다 짚은 뒤: 표시가 남음');
  assert.equal(await bg(next), base, what + " 문 셋 다 짚은 뒤: '다음'이 처음 색이 아님");
  // 두 집 → 바로의 명령 → 짐 꾸리기 → 행렬 (campaign/scenes.js의 midnight와 같은 길)
  await S.turn(p);
  await enterScene(p, '[data-midnight-view=mourn]');
  await next.tap(); await p.locator('[data-midnight-view=sheltered]').waitFor();
  await S.turn(p); await S.turn(p);
  await p.locator('.palace-panel .palace-option').first().tap();
  await p.locator('[data-midnight-view=family]').waitFor();
  await pack(p);
  await S.turn(p);
  await p.locator('[data-midnight-view=road]').waitFor(); await settle();
  const herd = S.button(p, '사람들 곁의 가축'), kids = S.button(p, '어른과 함께 걷는 아이들');
  const left = S.button(p, '왼쪽 살피기'), right = S.button(p, '오른쪽 살피기');
  const roadBase = await bg(next);
  assert.equal(await todo.count(), 0, what + ' 행렬: 처음부터 표시가 붙음');
  assert.notEqual(roadBase, PAPER, what + " 행렬: 처음 '다음'이 옅음");
  assert.equal(await go(left) || await go(right), false, what + ' 행렬: 처음부터 살피기 단추에 표시가 붙음');
  assert.notEqual((await t.ring(herd)).border, GOLD, what + ' 행렬: 처음부터 가축 원이 금빛');
  await next.tap(); await settle();
  assert.equal(await p.locator('[data-midnight-view=road]').count(), 1, what + " 행렬: 짚기 전 '다음'을 누르니 행렬을 떠남");
  assert.match(await t.note(), /행렬에서 아이들과 가축을 찾아 짚어요/);
  assert.equal(await todo.count(), 1, what + " 행렬 짚기 전 '다음' 뒤: 표시가 없음");
  assert.equal((await t.ring(herd)).border, GOLD, what + " 행렬 짚기 전 '다음' 뒤: 가축 원이 금빛이 아님");
  assert.equal(await bg(next), PAPER, what + " 행렬 짚기 전 '다음' 뒤: '다음'이 옅지 않음");
  assert.equal(await go(right), true, what + " 행렬 짚기 전 '다음' 뒤: 아이들 원이 화면 밖인데 '오른쪽 살피기' 표시가 없음");
  assert.equal(await bg(right), DARK, what + " 행렬 짚기 전 '다음' 뒤: '오른쪽 살피기'가 진하지 않음");
  await t.shot('3-한밤-행렬-다음뒤');
  await herd.tap(); await settle();
  assert.equal(await todo.count(), 1, what + ' 가축을 짚은 뒤: 표시가 꺼짐');
  for (let i = 0; i < 6 && await go(right); i++) { await right.tap(); await settle(); }
  assert.equal((await t.ring(kids)).border, GOLD, what + ' 오른쪽으로 민 뒤: 아이들 원이 금빛이 아님');
  await kids.tap(); await settle();
  assert.equal(await todo.count() + await p.locator('[data-tour-nudge]').count(), 0, what + ' 아이들을 짚은 뒤: 표시가 남음');
  assert.equal(await bg(next), roadBase, what + " 아이들을 짚은 뒤: '다음'이 처음 색이 아님");
  await S.turn(p);
  await S.reward(p, 'passover');
  assert.deepEqual(t.errors, []);
  await p.close();
  return what + " 문 '다음'→금빛 원 셋→짚기, 행렬 '다음'→가축 금빛·'오른쪽 살피기' 진함→아이들→탐험 기록";
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const lines = [];
  try {
    const origin = await gameOrigin(browser);
    lines.push(await locust(browser, origin));
    lines.push(await darkness(browser, origin));
    lines.push(await midnight(browser, origin));
  } finally {
    await browser.close();
  }
  console.log(lines.join(' · '));
  console.log('여덟째~열째 재앙 11세 이상 원정 · 할 일 전 다음 뒤 할 일 표시 · 3건 · no errors');
})().catch(e => { console.error(e); process.exitCode = 1; });
