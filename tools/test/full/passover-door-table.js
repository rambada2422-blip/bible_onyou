// 유월절 방 → 휴의 관찰경 → 문·식탁을 그림에서 짚어 찾기 (동시10-09, 2026-12-09).
// 짚기 전에는 설명이 안 보이는지, 빈 곳을 짚으면 그 자리에 원과 힌트 한 줄이 뜨고 그림이 0px 움직이는지,
// 맞는 자리를 짚으면 설명과 장절이 열리는지, 같은 자리 연타로 두 번 쌓이지 않는지, 나이별 판정 폭,
// 키보드 자리 단추, 방 그림의 핀, 소리 끔, 예전 저장을 360×640·390×844에서 본다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/passover-door-table');
const KEY = 'bo_demo_v1';
const DOOR = {prompt:'그림에서 문에 표시가 된 곳을 짚어 보세요.', hint:'문 기둥과 위쪽 가로대를 살펴보세요.',
  lintel:'문 위쪽 가로대에 어린 양의 피를 발랐어요.', post:'문 양옆 기둥에 어린 양의 피를 발랐어요.'};
const TABLE = {prompt:'그림에서 식탁에 차린 음식을 짚어 보세요.', hint:'접시와 그릇을 살펴보세요.',
  lamb:'불에 구운 어린 양이에요.', bread:'누룩을 넣지 않은 빵, 무교병이에요.', herbs:'구운 고기와 함께 먹는 쓴 나물이에요.'};
// 짚기 전에 화면 어디에도 보이면 안 되는 답의 낱말 (자리 단추 이름 포함)
const ANSWERS = /피를|붉은 자국|무교병|어린 양|쓴 나물|누룩/;

// 소리를 낼 수 있는 길을 센다. 게임의 판단은 바꾸지 않는다.
function probe() {
  const heard = window.soundProbe = {plays:0, contexts:0};
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) { heard.plays++; return play.apply(this, args); };
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Original = window[name];
    if (Original) window[name] = class extends Original { constructor(...args) { super(...args); heard.contexts++; } };
  }
}

async function open(browser, origin, {viewport, tier = 't1', passover = null, hash = '#passover-room'}) {
  const context = await browser.newContext({viewport, hasTouch:true, isMobile:true, deviceScaleFactor:1});
  context.errors = [];
  // 소리 끔: 장면 음악 설정을 끈 채로 시작한다 (원정·시안의 '무음'과 같은 값).
  await context.addInitScript(() => localStorage.setItem('bo_scene_music_v1', 'off'));
  await context.addInitScript(probe);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => context.errors.push(e.message));
  await page.goto(origin + '/index.html');
  // 나이 단계는 그 단계의 인물과 함께 있어야 저장으로 인정된다 (app-core.js validSave).
  const char = {t1:'choeon', t2:'hyu', t3:'onwoo'}[tier];
  await page.evaluate(([key, tier, char, passover]) => {
    const s = {v:1, tier, char, done:{}, cards:[], notes:{}, routed:false};
    if (passover) s.passover = passover;
    localStorage.setItem(key, JSON.stringify(s));
  }, [KEY, tier, char, passover]);
  await page.goto(origin + '/index.html' + hash);
  await page.locator('.po-meal .po-chips').waitFor();
  assert.equal(await page.evaluate(() => BO.app2d.state.tier), tier, '나이 단계 저장');
  return page;
}
const button = (page, name) => page.getByRole('button', {name, exact:true});
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).passover, KEY);
// #passover-room은 따로 들른 방이다. 본 진행이 끝났거나 아홉째 전이면 roomVisit, 아니면 본 진행 저장에 적는다.
const room = async page => { const p = await saved(page); return p.roomVisit || p; };
const lens = page => page.locator('dialog.po-lens[open]');
const frame = page => page.locator('dialog.po-lens[open] .po-lens-frame');
const subject = page => page.locator('dialog.po-lens[open] .po-lens-name').innerText();
const book = page => page.locator('dialog.po-lens[open] > button.pf-action').last();
const marks = page => page.locator('dialog.po-lens[open] .po-hunt:not([hidden]) .po-mark').evaluateAll(list => list.map(g => g.dataset.part));
const chips = page => page.locator('.po-chips li.found').allInnerTexts();
const openDialogs = page => page.locator('dialog[open]').count();
async function box(page) {
  const f = await frame(page).boundingBox(), i = await page.locator('dialog.po-lens[open] .po-lens-frame > img').boundingBox();
  return {x:f.x, y:f.y, w:f.width, h:f.height, ix:i.x, iy:i.y, iw:i.width, ih:i.height};
}
function same(a, b, label) {
  for (const k of Object.keys(a)) assert.ok(Math.abs(a[k] - b[k]) < .5, label + ': 그림이 움직였다 ' + k + ' ' + a[k] + ' → ' + b[k]);
}
// 확대한 부분의 비율 좌표를 짚는다 (그림이 움직이지 않으므로 처음 잰 자리 그대로 쓴다).
async function touch(page, at, x, y) { await page.touchscreen.tap(at.x + at.w * x, at.y + at.h * y); }
async function inView(page, locator, label) {
  const b = await locator.boundingBox(), size = page.viewportSize();
  assert.ok(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= size.width + 1 && b.y + b.height <= size.height + 1, label + ' 화면 밖 ' + JSON.stringify(b));
}
async function closeLens(page) {
  await button(page, '방 전체 보기').tap();
  await page.locator('dialog.po-lens').waitFor({state:'detached'});
  await page.waitForTimeout(200);
}
async function quiet(page, label) {
  assert.deepEqual(await page.evaluate(() => window.soundProbe), {plays:0, contexts:0}, label + ': 소리 끔이면 소리 장치를 켜지 않는다');
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  const report = [];
  try {
    // ── 1. 390×844 · 8~10세 · 소리 끔: 핀 → 문 → 빈 곳 → 가로대 → 연타 → 양옆 기둥 → 말씀 → 식탁 ──
    let page = await open(browser, origin, {viewport:{width:390, height:844}});
    assert.deepEqual(await chips(page), []);
    assert.doesNotMatch(await page.locator('.po-detail').innerText(), ANSWERS, '방에 들어오면 답이 보이지 않는다');
    await page.screenshot({path:path.join(out, '00-room.png')});
    // 아직 찾지 않은 왼쪽 핀은 기록 대신 관찰경에서 문 부분을 크게 연다.
    await button(page, '왼쪽 단서 살펴보기').tap();
    await lens(page).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await button(page, '문').getAttribute('aria-pressed'), 'true');
    assert.equal(await subject(page), DOOR.prompt);
    assert.equal((await room(page)).seen, 0, '핀만으로는 기록하지 않는다');
    assert.ok(await book(page).isHidden(), '짚기 전에는 말씀 단추를 숨긴다');
    assert.doesNotMatch(await lens(page).innerText(), ANSWERS, '짚기 전 관찰경에 답이 없다');
    assert.doesNotMatch(await page.locator('dialog.po-lens[open] .po-lens-frame > img').getAttribute('alt'), ANSWERS, '그림 설명(alt)도 짚기 전에는 답을 말하지 않는다');
    for (const name of await lens(page).locator('.po-hunt:not([hidden]) button').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))) {
      assert.doesNotMatch(name, ANSWERS, '자리 단추 이름은 자리만 알린다: ' + name);
    }
    await inView(page, frame(page), '390 문 그림');
    const door = await box(page);
    await page.screenshot({path:path.join(out, '01-door-prompt.png')});

    // 빈 곳(문 너머 나무): 그 자리에 원, 힌트 한 줄, 기록 0, 그림 0px
    await touch(page, door, .50, .60);
    assert.equal(await lens(page).locator('.po-ripple').count(), 1, '빈 곳에 원이 생긴다');
    const ripple = await lens(page).locator('.po-ripple').boundingBox();
    assert.ok(Math.abs(ripple.x + ripple.width / 2 - (door.x + door.w * .5)) < 3 && Math.abs(ripple.y + ripple.height / 2 - (door.y + door.h * .6)) < 3, '원은 짚은 자리에 뜬다');
    assert.equal(await subject(page), DOOR.hint);
    assert.equal((await room(page)).seen, 0);
    assert.deepEqual(await marks(page), []);
    same(door, await box(page), '빈 곳');
    await page.screenshot({path:path.join(out, '02-door-miss.png')});
    await page.waitForTimeout(800);
    assert.equal(await lens(page).locator('.po-ripple').count(), 0, '원은 사라진다');
    same(door, await box(page), '원이 사라진 뒤');

    // 위쪽 가로대의 자국
    await touch(page, door, .52, .27);
    await page.waitForTimeout(600);
    assert.deepEqual(await marks(page), ['lintel']);
    assert.equal(await subject(page), DOOR.lintel);
    let s = await room(page);
    assert.equal(s.seen, 1, '문의 첫 자리를 찾으면 문 한 칸');
    assert.deepEqual(s.door, {lintel:[.52, .27]});
    assert.ok(await book(page).isVisible(), '찾은 뒤에는 말씀 단추가 보인다');
    assert.equal(await book(page).innerText(), '이 단서의 말씀 · 출 12:7');
    assert.equal(await openDialogs(page), 1, '짚은 뒤 말씀이 저절로 열리지 않는다');
    same(door, await box(page), '처음 찾은 뒤 (말씀 단추 자리 확보)');
    // 같은 자리 연타: 동그라미도 칸도 늘지 않고, 처음 짚은 자리를 지킨다
    await touch(page, door, .40, .25);
    await touch(page, door, .40, .25);
    await touch(page, door, .40, .25);
    await page.waitForTimeout(400);
    assert.deepEqual(await marks(page), ['lintel'], '연타해도 동그라미 하나');
    s = await room(page);
    assert.equal(s.seen, 1);
    assert.deepEqual(s.door, {lintel:[.52, .27]}, '처음 짚은 자리를 지킨다');
    assert.equal(await openDialogs(page), 1, '연타가 말씀을 열지 않는다');
    // 양옆 기둥은 같은 발견 (양발처럼)
    await touch(page, door, .82, .74);
    await page.waitForTimeout(500);
    assert.deepEqual((await marks(page)).sort(), ['lintel', 'post']);
    assert.equal(await subject(page), DOOR.post);
    await touch(page, door, .17, .72);
    await page.waitForTimeout(300);
    assert.deepEqual((await marks(page)).sort(), ['lintel', 'post'], '왼쪽 기둥도 같은 발견');
    s = await room(page);
    assert.equal(s.seen, 1, '문은 한 칸만');
    assert.deepEqual(s.door.post, [.82, .74]);
    same(door, await box(page), '세 곳을 짚은 뒤');
    await page.screenshot({path:path.join(out, '03-door-found.png')});
    // 말씀 단추를 직접 눌러야 원문이 열린다
    await book(page).tap();
    await page.waitForTimeout(400);
    assert.equal(await openDialogs(page), 2);
    assert.match(await page.locator('body').innerText(), /그 피로 양을 먹을 집 문 좌우 설주와 인방에 바르고/);
    // 12:7 바로 아래 낱말 풀이 (대표 결정 2026-12-10). 절이 아니라 덧붙인 한 줄이고, 창에 한 번만 붙는다.
    assert.deepEqual(await page.evaluate(() => {
      const scroll = document.querySelector('dialog.by-scroll[open]'), next = scroll.querySelector('[data-verse="12:7"]').nextElementSibling;
      return [next.className, next.innerText.replace(/\s+/g, ' '), scroll.querySelectorAll('.wf-gloss').length];
    }), ['wf-gloss', '낱말 풀이 설주는 문 양옆 기둥이고, 인방은 문 위쪽 가로대예요.', 1]);
    await page.screenshot({path:path.join(out, '03b-door-verse-gloss.png')});
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // 식탁: 이름 단추만으로는 기록하지 않는다
    await button(page, '식탁').tap();
    await page.waitForTimeout(400);
    assert.equal(await subject(page), TABLE.prompt);
    assert.equal((await room(page)).seen, 1, '식탁 이름만으로는 기록하지 않는다');
    assert.ok(await book(page).isHidden());
    assert.doesNotMatch(await lens(page).innerText(), ANSWERS);
    const table = await box(page);
    await page.screenshot({path:path.join(out, '04-table-prompt.png')});
    await touch(page, table, .92, .15);   // 뒤 벽
    assert.equal(await subject(page), TABLE.hint);
    assert.equal((await room(page)).seen, 1);
    same(table, await box(page), '식탁 빈 곳');
    await touch(page, table, .30, .60);   // 무교병
    await page.waitForTimeout(500);
    assert.equal(await subject(page), TABLE.bread);
    assert.equal((await room(page)).seen, 3);
    assert.equal(await book(page).innerText(), '이 단서의 말씀 · 출 12:8');
    await touch(page, table, .60, .33);   // 구운 어린 양
    await page.waitForTimeout(300);
    assert.equal(await subject(page), TABLE.lamb);
    await touch(page, table, .68, .65);   // 쓴 나물
    await page.waitForTimeout(600);
    assert.equal(await subject(page), TABLE.herbs);
    assert.deepEqual((await marks(page)).sort(), ['bread', 'herbs', 'lamb']);
    s = await room(page);
    assert.equal(s.seen, 3, '식탁도 한 칸만');
    same(table, await box(page), '식탁 세 곳을 짚은 뒤');
    await page.screenshot({path:path.join(out, '05-table-found.png')});
    await closeLens(page);
    assert.deepEqual(await chips(page), ['✓ 문', '✓ 식탁']);
    assert.match(await page.locator('.po-detail').innerText(), /식탁[\s\S]*출 12:8[\s\S]*무교병은 누룩을 넣지 않은 빵/);
    assert.equal(await button(page, '단서 1개 더 찾아보세요 · 2/3').count(), 1);
    // 찾은 단서의 핀은 예전처럼 방에서 설명을 다시 보여 준다
    await button(page, '문 단서 다시 보기').tap();
    await page.waitForTimeout(200);
    assert.equal(await openDialogs(page), 0);
    assert.match(await page.locator('.po-detail').innerText(), /문[\s\S]*출 12:3-7, 13, 23, 28/);
    // 앱을 다시 열면 관찰경이 마지막에 보던 식탁과 동그라미 그대로
    await button(page, '휴의 관찰경').tap();
    await lens(page).waitFor();
    await page.reload();
    await lens(page).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await button(page, '식탁').getAttribute('aria-pressed'), 'true');
    assert.deepEqual((await marks(page)).sort(), ['bread', 'herbs', 'lamb']);
    assert.equal(await subject(page), TABLE.herbs);
    await button(page, '문').tap();
    await page.waitForTimeout(300);
    assert.deepEqual((await marks(page)).sort(), ['lintel', 'post']);
    await closeLens(page);
    await quiet(page, '390');
    assert.deepEqual(page.context().errors, []);
    report.push('390×844 8~10세 무음: 짚기 전 답 0, 빈 곳 0px, 문·식탁 한 칸씩, 연타 1회, 다시 열기');
    await page.context().close();

    // ── 2. 나이별 판정: 왼쪽 기둥 자국 바로 아래 (자국 밖 20px) ──
    for (const [tier, hit] of [['t1', true], ['t2', false], ['t3', false]]) {
      page = await open(browser, origin, {viewport:{width:390, height:844}, tier});
      await button(page, '휴의 관찰경').tap();
      await lens(page).waitFor();
      await button(page, '문').tap();
      await page.waitForTimeout(300);
      const at = await box(page);
      const below = .80 + 20 / at.h;
      await touch(page, at, .17, below);
      await page.waitForTimeout(300);
      assert.equal(await subject(page), hit ? DOOR.post : DOOR.hint, tier + ': 자국 밖 20px');
      assert.equal((await room(page)).seen, hit ? 1 : 0);
      same(at, await box(page), tier + ' 판정 뒤');
      // 자국 위는 어느 나이든 찾는다
      await touch(page, at, .17, .72);
      await page.waitForTimeout(300);
      assert.equal(await subject(page), DOOR.post, tier + ': 자국 위');
      // 식탁 가장자리의 빈 상판 (무교병 접시 끝에서 아래로 25px)은 8~10세에도 빈 곳
      await button(page, '식탁').tap();
      await page.waitForTimeout(300);
      const t = await box(page);
      await touch(page, t, .30, .74 + 25 / t.h + .06);
      assert.equal(await subject(page), TABLE.hint, tier + ': 식탁 상판');
      if (tier === 't3') await page.screenshot({path:path.join(out, '06-t3-narrow.png')});
      await quiet(page, tier);
      assert.deepEqual(page.context().errors, []);
      await page.context().close();
    }
    report.push('판정 폭: 자국 밖 20px은 8~10세만 찾음, 11~13·14~19세는 빈 곳');

    // ── 3. 360×640 · 14~19세 · 키보드 자리 단추와 방 그림 직접 짚기 ──
    page = await open(browser, origin, {viewport:{width:360, height:640}, tier:'t3'});
    // 방 그림의 위 가로대 자국을 직접 짚으면 문 부분이 크게 열린다 (기록은 아직)
    const picture = await page.locator('.po-meal .po-pins').boundingBox();
    await page.touchscreen.tap(picture.x + picture.width * .22, picture.y + picture.height * .20);
    await lens(page).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await button(page, '문').getAttribute('aria-pressed'), 'true');
    assert.equal(await subject(page), DOOR.prompt);
    assert.equal((await room(page)).seen, 0);
    await inView(page, frame(page), '360 문 그림');
    for (const spot of await lens(page).locator('.po-hunt:not([hidden]) button').all()) {
      const b = await spot.boundingBox();
      assert.ok(b.width >= 44 && b.height >= 44, '자리 단추 44px 이상 ' + JSON.stringify(b));
    }
    const doorSmall = await box(page);
    await page.getByRole('button', {name:'위쪽 가로대 살펴보기'}).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    assert.equal(await subject(page), DOOR.lintel);
    assert.equal((await room(page)).seen, 1);
    same(doorSmall, await box(page), '360 키보드로 찾은 뒤');
    await page.keyboard.press('ArrowRight');   // 다음 단서(식탁)로
    await page.waitForTimeout(300);
    assert.equal(await button(page, '식탁').getAttribute('aria-pressed'), 'true');
    assert.equal(await subject(page), TABLE.prompt);
    await inView(page, frame(page), '360 식탁 그림');
    const tableSmall = await box(page);
    await touch(page, tableSmall, .97, .10);
    assert.equal(await subject(page), TABLE.hint);
    same(tableSmall, await box(page), '360 식탁 빈 곳');
    await page.getByRole('button', {name:'오른쪽 그릇 살펴보기'}).focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    assert.equal(await subject(page), TABLE.herbs);
    assert.equal((await room(page)).seen, 3);
    await page.screenshot({path:path.join(out, '07-360-keyboard.png')});
    await closeLens(page);
    assert.deepEqual(await chips(page), ['✓ 문', '✓ 식탁']);
    await quiet(page, '360');
    assert.deepEqual(page.context().errors, []);
    report.push('360×640 14~19세: 방 그림 직접 짚기 → 관찰경, 키보드 자리 단추, 44px');
    await page.context().close();

    // ── 4. 예전 저장: 이름 단추로 이미 본 문·식탁(seen 3, 자리 없음)은 본 것으로 둔다 ──
    page = await open(browser, origin, {viewport:{width:390, height:844}, passover:{step:9, seen:3, active:true, mealLook:1}, hash:'#passover'});
    assert.deepEqual(await chips(page), ['✓ 문', '✓ 식탁']);
    await button(page, '휴의 관찰경').tap();
    await lens(page).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await button(page, '식탁').getAttribute('aria-pressed'), 'true');
    assert.equal(await subject(page), '‘식탁’은 이미 찾았어요. 그림을 더 살펴볼 수 있어요.');
    assert.ok(await book(page).isVisible(), '이미 찾은 단서는 말씀 단추가 보인다');
    await button(page, '문').tap();
    await page.waitForTimeout(300);
    assert.equal(await subject(page), '‘문’은 이미 찾았어요. 그림을 더 살펴볼 수 있어요.');
    const legacy = await box(page);
    await touch(page, legacy, .52, .27);
    await page.waitForTimeout(400);
    assert.equal(await subject(page), DOOR.lintel);
    assert.deepEqual(await marks(page), ['lintel']);
    s = await saved(page);
    assert.equal(s.seen, 3, '예전 저장의 칸은 그대로');
    assert.deepEqual(s.door, {lintel:[.52, .27]});
    await page.screenshot({path:path.join(out, '08-legacy.png')});
    await closeLens(page);
    assert.deepEqual(await chips(page), ['✓ 문', '✓ 식탁']);
    // 끝난 진행에서 방을 따로 다시 둘러보면 짚은 자리를 함께 가져간다
    await page.evaluate(key => {
      const all = JSON.parse(localStorage.getItem(key));
      all.passover = {step:12, seen:7, recorded:true, door:{lintel:[.5, .26]}, table:{lamb:[.6, .3]}, attire:{foot:[.32, .87]}};
      localStorage.setItem(key, JSON.stringify(all));
    }, KEY);
    await page.goto(origin + '/index.html#passover-room');
    await page.locator('.po-meal .po-chips').waitFor();
    assert.deepEqual(await chips(page), ['✓ 문', '✓ 식탁', '✓ 떠날 차림']);
    s = (await saved(page)).roomVisit;
    assert.deepEqual([s.door, s.table], [{lintel:[.5, .26]}, {lamb:[.6, .3]}], '다시 둘러보기에 짚은 자리 복사');
    await button(page, '휴의 관찰경').tap();
    await lens(page).waitFor();
    await button(page, '문').tap();
    await page.waitForTimeout(300);
    assert.deepEqual(await marks(page), ['lintel']);
    assert.equal(await subject(page), DOOR.lintel);
    await closeLens(page);
    await quiet(page, '예전 저장');
    assert.deepEqual(page.context().errors, []);
    report.push('예전 저장: 칸 보존, 이미 찾았어요 안내, 다시 둘러보기 자리 복사');
    await page.context().close();

    console.log('유월절 문·식탁 짚기 · ' + report.join(' · ') + ' · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
