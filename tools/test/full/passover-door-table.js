// 유월절 방 → 휴의 관찰경 → 문·식탁을 그림에서 짚어 찾기 (동시10-09, 2026-12-10).
// 짚기 전에는 설명이 안 보이는지, 빈 곳은 원과 힌트만 뜨고 그림이 움직이지 않는지(0px), 맞는 자리는 설명과 장절을 여는지,
// 같은 자리 연타로 두 번 쌓이지 않는지, 소리 끔, 예전 저장, 나이별 판정 폭, 360×640·390×844를 본다.
// 끝에 아홉째 재앙 1분 가족 카드가 원정 밖(왕궁 탐험 일지)에서는 그 장을 끝낸 뒤에만 열리는지도 본다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/passover-door-table');

function probe() {
  const heard = window.soundProbe = {plays:0};
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) { heard.plays++; return play.apply(this, args); };
}

async function open(browser, origin, viewport, {tier = 't1', muted = true, hash = '#passover-room', seed = {}} = {}) {
  const context = await browser.newContext({viewport, hasTouch:true, isMobile:true, deviceScaleFactor:1});
  const errors = [];
  await context.addInitScript(probe);
  await context.addInitScript(([muted, tier, seed]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (muted) localStorage.setItem('bo_scene_music_v1', 'off');
    // 나이를 고른 저장 (app-core.js validSave가 받는 꼴).
    localStorage.setItem('bo_demo_v1', JSON.stringify({v:1, tier, char:'choeon', done:{}, cards:[], notes:{}, routed:false, ...seed}));
  }, [muted, tier, seed]);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/index.html' + hash);
  page.errors = errors;
  return page;
}
const button = (page, name) => page.getByRole('button', {name, exact:true});
const room = page => page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).passover);
const subject = page => page.locator('dialog.po-lens[open] .po-lens-name').innerText();
const lensText = page => page.locator('dialog.po-lens[open]').innerText();
const book = page => page.locator('dialog.po-lens[open] > button.pf-action').last();
const marks = page => page.locator('dialog.po-lens[open] .po-spot-marks .po-mark').evaluateAll(l => l.map(g => g.dataset.part));
const imageBox = page => page.locator('dialog.po-lens[open] .po-lens-frame > img').boundingBox();
async function touch(page, x, y) {
  const r = await page.locator('dialog.po-lens[open] .po-lens-frame').boundingBox();
  await page.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
}
async function lens(page) {
  await button(page, '휴의 관찰경').tap();
  await page.locator('dialog.po-lens[open]').waitFor();
}
async function closeLens(page) {
  await button(page, '방 전체 보기').tap();
  await page.locator('dialog.po-lens').waitFor({state:'detached'});
}
const ANSWERS = /짙은 붉은 자국|피를|무교병|구운 어린 양|구웠어요|쓴 나물/;

async function fullRun(browser, origin, viewport, shots) {
  const tag = viewport.width + 'x' + viewport.height;
  const page = await open(browser, origin, viewport);
  await page.locator('.po-meal .po-chips').waitFor();
  assert.doesNotMatch(await page.locator('.po-meal .po-picture img').getAttribute('alt'), ANSWERS, tag + ' 방 그림 설명은 답을 알리지 않는다');

  // ── 문: 핀을 누르면 관찰경이 문 그림으로 열리고, 설명은 숨어 있다 ──
  await page.getByRole('button', {name:'왼쪽 단서 살펴보기'}).tap();
  await page.locator('dialog.po-lens[open]').waitFor();
  await page.waitForTimeout(300);
  assert.equal(await subject(page), '문에서 표시가 있는 곳을 짚어 보세요.');
  assert.doesNotMatch(await lensText(page), ANSWERS, tag + ' 짚기 전 문 설명이 보인다');
  assert.equal(await page.locator('dialog.po-lens[open] .po-lens-frame > img').getAttribute('alt'), '문틀이 보이는 그림');
  assert.ok(await book(page).isHidden(), tag + ' 짚기 전에는 말씀 단추를 숨긴다');
  assert.equal((await room(page)).seen, 0, tag + ' 핀이나 이름만으로는 기록하지 않는다');
  assert.equal(await button(page, '문').getAttribute('aria-pressed'), 'true');
  if (shots) await page.screenshot({path:path.join(out, tag + '-01-door-before.png')});

  // 빈 곳: 원과 힌트 한 줄. 그림은 0px 움직이고 기록은 그대로
  const before = await imageBox(page);
  await touch(page, .55, .62);
  assert.equal(await page.locator('dialog.po-lens[open] .po-lens-frame > .po-ripple').count(), 1, tag + ' 빈 곳에 원');
  assert.equal(await subject(page), '문 기둥과 문 위쪽을 살펴보세요.');
  const after = await imageBox(page);
  assert.deepEqual([after.x, after.y, after.width, after.height], [before.x, before.y, before.width, before.height], tag + ' 빈 곳을 짚어도 그림이 움직이지 않는다');
  assert.equal((await room(page)).seen, 0);
  if (shots) await page.screenshot({path:path.join(out, tag + '-02-door-empty-hint.png')});
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.po-ripple').count(), 0, '원은 사라진다');

  // 맞는 자리: 위쪽 가로대의 자국
  await touch(page, .51, .26);
  assert.equal(await subject(page), '가족들은 어린 양의 피를 문 위쪽 가로대에 발랐어요.');
  assert.deepEqual(await marks(page), ['lintel']);
  let saved = await room(page);
  assert.equal(saved.seen, 1);
  assert.deepEqual(saved.clueMarks['0'].lintel, [.51, .26]);
  assert.ok(await book(page).isVisible());
  assert.equal(await book(page).innerText(), '이 단서의 말씀 · 출 12:7');
  assert.equal(await page.locator('dialog[open]').count(), 1, '짚기만으로 두루마리가 저절로 열리지 않는다');
  await page.waitForTimeout(700);
  if (shots) await page.screenshot({path:path.join(out, tag + '-03-door-found.png')});
  // 같은 자리 연타: 한 칸, 동그라미 하나, 처음 자리 그대로
  for (let k = 0; k < 3; k++) await touch(page, .50, .25);
  saved = await room(page);
  assert.equal(saved.seen, 1, tag + ' 연타로 두 번 쌓이지 않는다');
  assert.deepEqual(await marks(page), ['lintel']);
  assert.deepEqual(saved.clueMarks['0'].lintel, [.51, .26]);
  // 기둥 둘은 같은 발견 (키보드·화면 읽기용 자리)
  await button(page, '오른쪽 기둥 살펴보기').focus();
  await page.keyboard.press('Enter');
  assert.equal(await subject(page), '가족들은 어린 양의 피를 문 양옆 기둥에 발랐어요.');
  await button(page, '왼쪽 기둥 살펴보기').focus();
  await page.keyboard.press('Enter');
  assert.deepEqual((await marks(page)).sort(), ['lintel', 'post']);
  assert.equal((await room(page)).seen, 1);
  // 말씀 단추는 직접 눌러야 연다
  await book(page).tap();
  await page.locator('.by-scroll').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.verse), '12:7');
  assert.match(await page.locator('.by-scroll').innerText(), /그 피로 양을 먹을 집 문 좌우 설주와 인방에 바르고/);
  await page.keyboard.press('Escape');
  await page.locator('.by-scroll').waitFor({state:'detached'}).catch(() => {});

  // ── 식탁: 이름 단추를 눌러도 설명이 먼저 보이지 않는다 ──
  if (!await page.locator('dialog.po-lens[open]').count()) await lens(page);
  await button(page, '식탁').tap();
  await page.waitForTimeout(300);
  assert.equal(await subject(page), '식탁에서 그 밤에 먹은 것을 짚어 보세요.');
  assert.doesNotMatch(await lensText(page), ANSWERS, tag + ' 짚기 전 식탁 설명이 보인다');
  assert.equal((await room(page)).seen, 1);
  if (shots) await page.screenshot({path:path.join(out, tag + '-04-table-before.png')});
  const tBefore = await imageBox(page);
  await touch(page, .05, .12);
  assert.equal(await subject(page), '식탁 위의 접시와 그릇을 하나씩 살펴보세요.');
  const tAfter = await imageBox(page);
  assert.deepEqual([tAfter.x, tAfter.y], [tBefore.x, tBefore.y], tag + ' 식탁 빈 곳에서도 그림 이동 0px');
  await touch(page, .30, .60);
  assert.equal(await subject(page), '누룩을 넣지 않은 빵, 무교병이에요.');
  assert.equal(await book(page).innerText(), '이 단서의 말씀 · 출 12:8');
  await touch(page, .68, .70);
  assert.equal(await subject(page), '쓴 나물도 함께 먹었어요.');
  await touch(page, .60, .35);
  assert.equal(await subject(page), '어린 양 고기를 불에 구웠어요.');
  assert.deepEqual((await marks(page)).sort(), ['bread', 'herbs', 'lamb']);
  assert.equal((await room(page)).seen, 3);
  await page.waitForTimeout(700);
  if (shots) await page.screenshot({path:path.join(out, tag + '-05-table-found.png')});
  await closeLens(page);
  assert.deepEqual(await page.locator('.po-chips li').allInnerTexts(), ['✓ 문', '✓ 식탁', '미발견']);
  assert.match(await page.locator('.po-detail').innerText(), /출 12:8[\s\S]*무교병/);

  // 다시 열면 짚은 동그라미가 그대로 (새로고침 뒤에도)
  await page.reload();
  await page.locator('.po-meal .po-chips').waitFor();
  await page.getByRole('button', {name:'문 단서 다시 보기'}).tap();
  assert.match(await page.locator('.po-detail').innerText(), /출 12:3-7/);
  await lens(page);
  await button(page, '문').tap();
  assert.deepEqual((await marks(page)).sort(), ['lintel', 'post']);
  assert.equal((await room(page)).seen, 3);
  assert.deepEqual(await page.evaluate(() => window.soundProbe), {plays:0}, tag + ' 소리 끔: 소리를 내지 않는다');
  assert.equal(await page.evaluate(() => localStorage.getItem('bo_scene_music_v1')), 'off');
  assert.deepEqual(page.errors, []);
  await page.context().close();
}

// 예전 저장: 이름 단추로 이미 본 문·식탁은 본 것으로 그대로 두고, 설명도 바로 보인다.
async function legacy(browser, origin) {
  const page = await open(browser, origin, {width:390, height:844});
  await page.locator('.po-meal .po-chips').waitFor();
  await page.evaluate(() => { BO.app2d.state.passover = {step:9, seen:3, mealLook:1, active:true}; BO.app2d.save(); });
  await page.reload();
  await page.locator('.po-meal .po-chips').waitFor();
  assert.deepEqual(await page.locator('.po-chips li').allInnerTexts(), ['✓ 문', '✓ 식탁', '미발견']);
  await lens(page);
  assert.equal(await subject(page), '식탁의 무교병, 구운 어린 양, 쓴 나물');
  assert.ok(await book(page).isVisible());
  await button(page, '문').tap();
  assert.equal(await subject(page), '문 양옆 기둥과 위 가로대의 짙은 붉은 자국');
  assert.equal((await room(page)).seen, 3);
  // 그림을 더 살펴볼 수 있다. 짚어도 한 칸이 더 쌓이지 않는다.
  await touch(page, .51, .26);
  assert.equal(await subject(page), '가족들은 어린 양의 피를 문 위쪽 가로대에 발랐어요.');
  assert.equal((await room(page)).seen, 3);
  assert.deepEqual(page.errors, []);
  await page.context().close();
}

// 나이별 판정 폭: 위쪽 가로대 영역 바로 위를 짚는다. 8~10세는 받아 주고, 14~19세는 빈 곳으로 본다.
async function tiers(browser, origin) {
  const results = {};
  for (const tier of ['t1', 't3']) {
    const page = await open(browser, origin, {width:360, height:640}, {tier});
    await page.locator('.po-meal .po-chips').waitFor();
    await page.getByRole('button', {name:'왼쪽 단서 살펴보기'}).tap();
    await page.locator('dialog.po-lens[open]').waitFor();
    await page.waitForTimeout(200);
    const r = await page.locator('dialog.po-lens[open] .po-lens-frame').boundingBox();
    const pad = Math.max(0, (44 / r.height - .125) / 2);
    await touch(page, .51, .20 - pad - .012);
    results[tier] = (await room(page)).seen;
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }
  assert.deepEqual(results, {t1:1, t3:0}, '8~10세는 너그럽게, 14~19세는 좁게 판정한다');
}

// 아홉째 재앙 1분 가족 카드: 원정 밖(왕궁 탐험 일지)에서는 흑암의 장을 끝까지 지나간 뒤에만 연다.
async function family(browser, origin) {
  const marks = {first:true, homes:true, light:[0], room:[0], decision:true};
  const seen = {};
  for (const [name, palace] of [['흑암 장 읽는 중', {chapter:8, beat:2, darknessMarks:marks}], ['흑암 장 지나감', {chapter:9, beat:0, darknessMarks:marks}],
    ['흑암을 보지 않고 열째로', {chapter:9, beat:0}]]) {
    const page = await open(browser, origin, {width:390, height:844}, {hash:'#palace'});
    await page.locator('.watch-journal-btn').waitFor();
    await page.evaluate(value => { BO.app2d.state.palace = value; BO.app2d.save(); }, palace);
    await page.reload();
    await page.locator('.watch-journal-btn').click();
    await page.locator('.watch-dialog[open]').waitFor();
    const card = page.locator('[data-darkness-family]');
    seen[name] = await card.count();
    if (seen[name]) {
      await card.click();
      const dialog = page.locator('dialog.darkness-family-dialog[open]');
      await dialog.waitFor();
      const text = await dialog.innerText();
      assert.match(text, /흑암이 있는 동안 어디에 빛이 있었나요\?/);
      assert.match(text, /이스라엘 자손이 사는 곳에는 빛이 있었어요\./, '8~10세는 어린이 풀이');
      await page.screenshot({path:path.join(out, 'family-journal-child.png')});
      await dialog.getByRole('button', {name:'보호자와 읽기'}).click();
      assert.match(await dialog.innerText(), /성경은 그 빛이 어디에서 왔는지는 말하지 않습니다/);
      await dialog.getByRole('button', {name:'닫기'}).click();
      await dialog.waitFor({state:'detached'});
      assert.ok(await page.locator('.watch-dialog[open]').isVisible(), '카드를 닫으면 보던 일지로 돌아간다');
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }
  assert.deepEqual(seen, {'흑암 장 읽는 중':0, '흑암 장 지나감':1, '흑암을 보지 않고 열째로':0});

  // 원정 화면: 아홉째 재앙을 마친 나이 칸에만 '다시 보기' 단추가 있고, 앞으로 가는 단추 없이 원정 화면으로 돌아간다.
  for (const [tier, palace, done] of [['t2', {chapter:9, beat:2}, true], ['t1', {chapter:3, beat:0}, false]]) {
    // 원정 저장은 처음 열 때 예전 왕궁 진도에서 옮겨 온다 (campaign.js). 그래서 왕궁 진도를 처음부터 넣어 둔다.
    // 원정은 나이를 따로 기억한다. 그 나이를 원정에서 고른 것으로 해 둔다.
    const page = await open(browser, origin, {width:390, height:844}, {tier, hash:'#campaign', seed:{palace}});
    await page.locator('#campaign-list').waitFor();
    await page.evaluate(t => window.OnyouCampaign.enter('blood', {tier:t}), ['t1', 't2', 't3'].indexOf(tier));
    await page.reload();
    await page.locator('#campaign-list').waitFor();
    const again = page.locator('#campaign-family-again');
    assert.equal(await again.count(), done ? 1 : 0, tier + ' 원정 화면의 가족 카드 단추');
    if (done) {
      await again.tap();
      await page.locator('#campaign-family-card').waitFor();
      assert.match(await page.locator('#campaign-family-card').innerText(), /흑암이 있는 동안 어디에 빛이 있었나요\?/);
      assert.equal(await page.locator('#campaign-next').count(), 0, '다시 연 카드에는 앞으로 가는 단추가 없다');
      await page.screenshot({path:path.join(out, 'family-campaign-again.png')});
      await page.getByRole('button', {name:'원정 화면으로'}).tap();
      await page.locator('#campaign-list').waitFor();
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }
  return seen;
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await fullRun(browser, origin, {width:390, height:844}, true);
    await fullRun(browser, origin, {width:360, height:640}, true);
    await legacy(browser, origin);
    await tiers(browser, origin);
    await family(browser, origin);
    console.log('유월절 문·식탁 짚기: 짚기 전 설명 없음, 빈 곳 원·힌트·이동 0px, 장절, 연타 한 칸, 소리 끔, 예전 저장, 나이별 판정, 360·390, 흑암 가족 카드 일지 입구 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
