// 유월절 방 → 휴의 관찰경 → 떠날 차림 (휴대폰 비교 시안 dist/passover-sian.html).
// 대표 요청 순서: 무음으로 열기 → 빈 곳 한 번 짚기 → 신 한 짝 찾기 → 방을 닫았다 다시 열기.
// 다시 열면 발에 남긴 동그라미가 보이고 '떠날 차림'은 한 칸만 기록되는지, 이름 단추만으로는 기록되지 않는지,
// 예전 저장의 한 칸이 남는지, 세 단서 뒤 '그 밤의 기록'으로 가는지, 한 번의 터치가 말씀까지 열지 않는지 본다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/passover-attire');
const root = path.join(__dirname, '../../..');
const bundle = path.join(root, 'dist/passover-sian.html');
const button = (page, name) => page.getByRole('button', {name, exact:true});
const room = page => page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1') || 'null')?.passover);
const foundChips = page => page.locator('.po-chips li.found').allInnerTexts();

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

async function open(browser, origin, {viewport = {width:390, height:844}, reducedMotion = 'no-preference'} = {}) {
  const context = await browser.newContext({viewport, hasTouch:true, isMobile:true, deviceScaleFactor:1, reducedMotion});
  context.errors = [];
  context.origin = origin;
  await context.addInitScript(probe);
  await context.route(/\/passover-sian\.html(\?|$)/, r => r.fulfill({path:bundle, contentType:'text/html;charset=utf-8'}));
  return visit(context);
}
async function visit(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(60000);
  page.on('pageerror', e => context.errors.push(e.message));
  await page.goto(context.origin + '/passover-sian.html', {waitUntil:'domcontentloaded'});
  await page.locator('#sian-start').waitFor();
  return page;
}
async function launch(page, name) {
  await page.locator('#sian-start button').filter({hasText:name}).first().tap();
  await page.locator('.po-meal .po-chips').waitFor();
}
async function lensOpen(page) {
  await button(page, '휴의 관찰경').tap();
  const lens = page.locator('dialog.po-lens[open]');
  await lens.waitFor();
  return lens;
}
// 세로 그림의 비율 좌표를 짚는다.
async function touch(page, x, y) {
  const r = await page.locator('.po-lens .po-lens-frame').boundingBox();
  await page.touchscreen.tap(r.x + r.width * x, r.y + r.height * y);
}
const subject = page => page.locator('.po-lens .po-lens-name').innerText();
const marks = page => page.locator('.po-lens .po-attire .po-mark').evaluateAll(list => list.map(g => g.dataset.part));
// 문·식탁은 관찰경의 확대 그림에서 자리를 짚어야 기록된다 (동시10-09). 문은 위쪽 가로대, 식탁은 무교병.
async function roomSpot(page, part, x, y) {
  await page.locator('dialog.po-lens[open] .po-hunt:not([hidden])').waitFor();
  await touch(page, x, y);
  await page.locator('dialog.po-lens[open] .po-hunt:not([hidden]) .po-mark[data-part="' + part + '"]').waitFor();
}
const openDialogs = page => page.locator('dialog[open]').count();

async function inView(page, locator, label) {
  const box = await locator.boundingBox(), size = page.viewportSize();
  assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1, label + ' 화면 밖 ' + JSON.stringify(box));
}

(async () => {
  await fs.mkdir(out, {recursive:true});
  execFileSync(process.execPath, [path.join(root, 'tools/build-passover-sian.js')], {stdio:'ignore'});
  const browser = await chromium.launch({proxy});
  const origin = await gameOrigin(browser);
  try {
    // ── 1. 대표 요청 순서 (390×844, 무음) ──
    let page = await open(browser, origin);
    const context = page.context();
    await page.screenshot({path:path.join(out, '01-launcher.png')});
    await launch(page, '무음으로 열기');
    assert.equal(await page.evaluate(() => localStorage.getItem('bo_scene_music_v1')), 'off');
    let lens = await lensOpen(page);
    assert.equal(await subject(page), '가까이 볼 곳을 골라 보세요.');
    await button(page, '떠날 차림').tap();
    await page.waitForTimeout(400);
    assert.ok(await lens.locator('.po-attire').isVisible(), '떠날 차림을 누르면 세로 그림이 먼저 열린다');
    assert.equal(await subject(page), '그림에서 떠날 준비가 된 곳을 짚어 보세요.');
    assert.equal((await room(page)).seen, 0, '이름 단추만으로는 기록하지 않는다');
    assert.equal(await openDialogs(page), 1, '한 번의 터치로 말씀 두루마리까지 열리지 않는다');
    assert.ok(await lens.locator('.po-lens-mat + strong + .po-lens-choices + button').isHidden(), '짚기 전에는 말씀 단추를 숨긴다');
    await inView(page, lens.locator('.po-lens-frame'), '세로 그림');
    const frameBox = await lens.locator('.po-lens-frame').boundingBox();
    assert.ok(frameBox.height >= 380, '그림이 크게 열린다: 높이 ' + frameBox.height);
    await page.screenshot({path:path.join(out, '02-attire-open.png')});

    // 빈 곳: 작은 원이 번졌다 사라지고, 기록과 그림은 그대로
    await touch(page, .10, .60);
    assert.equal(await lens.locator('.po-ripple').count(), 1, '빈 곳에 원이 생긴다');
    await page.screenshot({path:path.join(out, '03-empty-ripple.png')});
    assert.equal((await room(page)).seen, 0);
    assert.deepEqual(await marks(page), []);
    assert.equal(await subject(page), '그림에서 떠날 준비가 된 곳을 짚어 보세요.');
    await page.waitForTimeout(800);
    assert.equal(await lens.locator('.po-ripple').count(), 0, '원은 사라진다');
    assert.ok(await lens.locator('.po-attire').isVisible(), '그림은 그대로 남는다');

    // 신 한 짝 (화면 왼쪽 발 = 그림 속 사람의 오른발)
    await touch(page, .32, .87);
    await page.waitForTimeout(700);
    assert.deepEqual(await marks(page), ['foot']);
    assert.equal(await subject(page), '발에 신을 신었어요.');
    let saved = await room(page);
    assert.equal(saved.seen, 4, '첫 부위를 찾으면 떠날 차림 한 칸');
    assert.deepEqual(saved.attire.foot, [.32, .87]);
    assert.equal(await openDialogs(page), 1, '짚은 뒤 화면이 바뀌어도 말씀이 저절로 열리지 않는다');
    assert.ok(await page.locator('dialog.po-lens[open] > button.pf-action').last().isVisible(), '찾은 뒤에는 말씀 단추가 보인다');
    assert.match(await page.locator('dialog.po-lens[open] > button.pf-action').last().innerText(), /출 12:11/);
    await page.screenshot({path:path.join(out, '04-foot-found.png')});
    // 다른 발도 같은 발견
    await touch(page, .58, .86);
    await page.waitForTimeout(500);
    assert.deepEqual(await marks(page), ['foot'], '양쪽 발은 같은 발견');
    assert.equal(await subject(page), '발에 신을 신었어요.');
    saved = await room(page);
    assert.equal(saved.seen, 4);
    assert.deepEqual(saved.attire.foot, [.32, .87], '처음 짚은 자리를 지킨다');

    // 관찰경을 닫으면 방, 다시 열면 내가 짚은 곳
    await button(page, '방 전체 보기').tap();
    await lens.waitFor({state:'detached'});
    assert.deepEqual(await foundChips(page), ['✓ 떠날 차림']);
    assert.match(await page.locator('.po-detail').innerText(), /출 12:11, 28[\s\S]*허리띠를 띠고 신을 신고 손에 지팡이를 들도록/);
    assert.equal(await page.getByRole('button', {name:/단서 2개 더 찾아보세요 · 1\/3/}).count(), 1);
    await page.screenshot({path:path.join(out, '05-room-one-clue.png')});
    lens = await lensOpen(page);
    assert.ok(await lens.locator('.po-attire').isVisible(), '다시 열면 떠날 차림 그림');
    assert.deepEqual(await marks(page), ['foot'], '다시 열어도 발 동그라미');
    assert.equal(await subject(page), '발에 신을 신었어요.');
    await page.screenshot({path:path.join(out, '06-lens-reopened.png')});
    await button(page, '방 전체 보기').tap();
    await lens.waitFor({state:'detached'});

    // 방을 닫았다 다시 열기: '← 시안 메뉴' → '이어서 열기'
    await page.getByRole('button', {name:'← 시안 메뉴'}).tap();
    await page.locator('#sian-start').waitFor();
    await launch(page, '이어서 열기');
    assert.deepEqual(await foundChips(page), ['✓ 떠날 차림'], '방을 다시 열어도 한 칸');
    lens = await lensOpen(page);
    assert.deepEqual(await marks(page), ['foot']);
    const reopenedRoom = path.join(out, '07-room-reopened-lens.png');
    await page.screenshot({path:reopenedRoom});
    await button(page, '방 전체 보기').tap();
    await lens.waitFor({state:'detached'});
    await page.screenshot({path:path.join(out, '08-room-reopened.png')});
    let heard = await page.evaluate(() => window.soundProbe);
    assert.deepEqual(heard, {plays:0, contexts:0}, '무음: 소리 장치를 켜지 않는다');
    assert.deepEqual(context.errors, []);

    // 앱을 닫았다 열기(새로고침): 관찰경이 열린 채 닫아도 같은 그림과 동그라미
    lens = await lensOpen(page);
    await page.close();
    page = await visit(context);
    await launch(page, '이어서 열기');
    lens = page.locator('dialog.po-lens[open]');
    await lens.waitFor();
    assert.deepEqual(await marks(page), ['foot'], '앱을 다시 열어도 발 동그라미');
    assert.deepEqual(await foundChips(page), ['✓ 떠날 차림']);

    // 나머지 부위는 자유: 손·허리를 더 찾아도 한 칸
    await touch(page, .80, .16);
    await touch(page, .40, .21);
    await page.waitForTimeout(400);
    assert.deepEqual((await marks(page)).sort(), ['foot', 'hand', 'waist']);
    assert.equal(await subject(page), '허리에 띠를 맸어요.');
    assert.equal((await room(page)).seen, 4);
    // 지팡이 아래쪽도 지팡이를 쥔 손의 발견
    await touch(page, .75, .60);
    assert.equal(await subject(page), '손에 지팡이를 잡았어요.');
    assert.equal((await page.locator('.po-lens .po-attire .po-mark').count()), 3);
    await page.screenshot({path:path.join(out, '09-three-parts.png')});
    // 말씀 단추는 직접 눌러야 출 12:11을 연다
    await page.locator('dialog.po-lens[open] > button.pf-action').last().tap();
    await page.waitForTimeout(400);
    assert.equal(await openDialogs(page), 2, '말씀 단추로 두루마리를 연다');
    assert.match(await page.locator('body').innerText(), /허리에 띠를 띠고 발에 신을 신고 손에 지팡이를 잡고/);
    await page.screenshot({path:path.join(out, '10-scroll-12-11.png')});
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    // 세 단서 → 그 밤의 기록
    if (await openDialogs(page) === 0) lens = await lensOpen(page);
    await button(page, '문').tap();
    await page.waitForTimeout(300);
    assert.equal((await room(page)).seen, 4, '문 이름만으로는 기록하지 않는다');
    await roomSpot(page, 'lintel', .52, .27);
    await button(page, '식탁').tap();
    await page.waitForTimeout(300);
    assert.equal((await room(page)).seen, 5, '식탁 이름만으로는 기록하지 않는다');
    await roomSpot(page, 'bread', .30, .60);
    assert.equal((await room(page)).seen, 7);
    assert.equal(await openDialogs(page), 1, '문·식탁을 한 번씩 짚어도 말씀이 저절로 열리지 않는다');
    await button(page, '방 전체 보기').tap();
    await page.locator('dialog.po-lens').waitFor({state:'detached'});
    assert.deepEqual(await foundChips(page), ['✓ 문', '✓ 식탁', '✓ 떠날 차림']);
    await button(page, '그 밤의 기록으로').tap();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('bo_demo_v1')).passover.step === 10);
    assert.deepEqual(await page.evaluate(() => window.soundProbe), {plays:0, contexts:0});
    assert.deepEqual(context.errors, []);
    await context.close();

    // ── 2. 작은 화면·움직임 줄임: 식탁·떠날 차림을 한 번씩 눌러도 말씀이 열리지 않고, 짚을 곳이 44px 이상 ──
    page = await open(browser, origin, {viewport:{width:320, height:568}, reducedMotion:'reduce'});
    await launch(page, '무음으로 열기');
    lens = await lensOpen(page);
    await button(page, '식탁').tap();
    await page.waitForTimeout(400);
    assert.equal(await openDialogs(page), 1, '320: 식탁 한 번에 두루마리가 열리지 않는다');
    assert.equal((await room(page)).seen, 0, '320: 식탁 이름만으로는 기록하지 않는다');
    await roomSpot(page, 'bread', .30, .60);
    assert.equal(await openDialogs(page), 1, '320: 무교병을 짚어도 두루마리가 열리지 않는다');
    assert.equal((await room(page)).seen, 2);
    await button(page, '떠날 차림').tap();
    await page.waitForTimeout(400);
    assert.equal(await openDialogs(page), 1);
    assert.equal((await room(page)).seen, 2, '320: 떠날 차림 이름만으로는 기록하지 않는다');
    await inView(page, lens.locator('.po-lens-frame'), '320 세로 그림');
    const small = await lens.locator('.po-lens-frame').boundingBox();
    // 좁은 띠 끝(그림 폭 17%)은 320 화면에서 44px보다 좁아 양옆을 넓혀 받는다: 띠 끝 바로 왼쪽을 짚어도 허리
    assert.ok(small.width * .17 < 44, '띠 끝 폭 ' + small.width * .17);
    await touch(page, .28 - (44 / small.width - .17) / 2 + .003, .36);
    await page.waitForTimeout(200);
    assert.equal(await subject(page), '허리에 띠를 맸어요.', '좁은 자리 판정 폭 ' + small.width);
    assert.equal((await room(page)).seen, 6);
    await touch(page, .05, .05);
    assert.equal(await lens.locator('.po-ripple').count(), 1);
    await page.waitForTimeout(800);
    assert.equal(await lens.locator('.po-ripple').count(), 0, '움직임 줄임에서도 원은 사라진다');
    await page.screenshot({path:path.join(out, '11-small-reduced.png')});
    assert.deepEqual(page.context().errors, []);
    await page.context().close();

    // ── 3. 예전 저장: 예전 방식으로 찾은 한 칸을 지키고, 그림과 키보드로 더 살펴본다 ──
    page = await open(browser, origin);
    await launch(page, '예전 저장으로 새 방식 열기');
    assert.deepEqual(await foundChips(page), ['✓ 떠날 차림']);
    lens = await lensOpen(page);
    assert.ok(await lens.locator('.po-attire').isVisible());
    assert.equal(await subject(page), '‘떠날 차림’은 이미 찾았어요. 그림을 더 살펴볼 수 있어요.');
    assert.ok(await page.locator('dialog.po-lens[open] > button.pf-action').last().isVisible(), '이미 찾은 단서는 말씀 단추가 보인다');
    await lens.getByRole('button', {name:'왼발 살펴보기'}).focus();
    await page.keyboard.press('Enter');
    assert.equal(await subject(page), '발에 신을 신었어요.');
    assert.deepEqual(await marks(page), ['foot']);
    assert.equal((await room(page)).seen, 4);
    await button(page, '방 전체 보기').tap();
    assert.deepEqual(await foundChips(page), ['✓ 떠날 차림']);
    // 방 그림의 오른쪽 핀은 이미 찾은 단서를 다시 보여 준다
    await page.getByRole('button', {name:'떠날 차림 단서 다시 보기'}).tap();
    assert.match(await page.locator('.po-detail').innerText(), /출 12:11, 28/);
    await page.context().close();

    // ── 4. 아직 찾지 않은 방 그림의 오른쪽 핀은 기록 대신 그림을 연다 ──
    page = await open(browser, origin);
    await launch(page, '무음으로 열기');
    await page.getByRole('button', {name:'오른쪽 단서 살펴보기'}).tap();
    lens = page.locator('dialog.po-lens[open]');
    await lens.waitFor();
    assert.ok(await lens.locator('.po-attire').isVisible());
    assert.equal((await room(page)).seen, 0, '핀만으로는 기록하지 않는다');
    await page.context().close();

    // ── 5. 비교: '예전 방식'(승인 전 관찰경)은 이름 단추로 기록된다 ──
    page = await open(browser, origin);
    await launch(page, '예전 방식');
    lens = await lensOpen(page);
    await button(page, '떠날 차림').tap();
    await page.waitForTimeout(300);
    assert.equal(await lens.locator('.po-attire').count(), 0);
    assert.equal((await room(page)).seen, 4);
    await page.screenshot({path:path.join(out, '12-old-way.png')});
    await page.context().close();

    console.log('유월절 떠날 차림 시안: 무음 빈 곳·신 한 짝·닫았다 열기 한 칸, 양발 같은 발견, 세 단서 → 그 밤, 320 한 번 터치, 예전 저장, 핀, 예전 방식 비교 통과 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
