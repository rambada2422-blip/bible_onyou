// 12-16 저장 점검 H1~H6 (BO-CLAUDE-FINAL-03 4번): 진행 기록이 사라질 수 있던 곳을 화면 조작으로 확인한다.
// - 정상 기록은 아이가 한 번 더 고르기 전에는 지우지 않는다 (3D '처음부터 다시' 세 곳).
// - 읽지 못한 기록은 그 위에 쓰기 전에 이 기기 안에 따로 남긴다 (3D 본편·호렙 첫 탐사·나일 부두·개구리·바닷길).
// - 페이지를 열기만 해서는 쓰지 않고, 다른 창이 새로 쓴 기록은 덮지 않는다 (나일 부두).
// - 지금 없는 장면의 메모 하나 때문에 2D 기록 전체를 버리지 않는다.
// 저장소는 처음 한 번만 준비하고, 그 뒤로는 게임이 쓴 값을 읽기만 한다.
// node tools/build3d.js && node tools/test/full/save-guard.js dist/check/save-guard
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const out = path.resolve(process.argv[2] || 'dist/check/save-guard');
// 셋째 인자로 경우 이름을 주면 그 경우만 돈다 (예: quay,fields). 고치기 전 코드에서 하나씩 실패하는지 볼 때 쓴다.
const only = process.argv[3] ? process.argv[3].split(',') : null;
const KEY3D = 'bo3d.save.v1';

async function open(browser, url, seed, size = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(25000);
  await page.addInitScript(seed => {
    window.BO3D_TEST = true;
    if (sessionStorage.getItem('save-guard-seeded')) return;
    sessionStorage.setItem('save-guard-seeded', '1');
    for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, value);
  }, seed);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
}
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
// 닫힌 dialog는 역할 검색에서 바로 빠지지만, 고른 일은 'close' 이벤트에서 한다. 창이 문서에서 빠질 때까지 기다린다.
const closed = page => page.waitForFunction(() => !document.querySelector('dialog.reset-dialog'));
// 아이가 다른 앱으로 넘어갔다가 돌아오는 것처럼 화면 숨김을 보낸다.
const setHidden = (page, hidden) => page.evaluate(hidden => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
async function done({ context, page, errors }, name) {
  await page.screenshot({ path: path.join(out, name + '.jpg'), quality: 80 });
  assert.deepEqual(errors, [], name + ' 화면 오류');
  await context.close();
}

// H1. 3D '처음부터 다시'는 확인 창부터 연다. 취소·Esc로 닫으면 기록은 그대로, '기록 지우고 새로 시작'에서만 지운다.
async function restart3d(browser, origin) {
  const record = { stage: 'free', route: 'EX-01', tier: 't2', ch: 'hyu', parts: 3, dex: { sheep: '' }, clues: {}, muted: true, horebNote: '양 떼를 따라 산으로 갔다' };
  const raw = JSON.stringify(record);
  const run = await open(browser, origin + '/preview3d.html', { [KEY3D]: raw });
  const { page } = run;
  const dialog = page.getByRole('dialog', { name: '기록을 지우고 처음부터 할까요?' });
  const restart = page.getByRole('button', { name: '처음부터 다시', exact: true });
  await restart.tap();
  await dialog.waitFor();
  assert.equal(await read(page, KEY3D), raw, '확인 창을 열기만 해서는 기록이 그대로');
  const what = await dialog.innerText();
  for (const part of [/찾은 부품 3개/, /도감 사진 1장/, /내가 쓴 탐험 기록/, /지운 기록은 되돌릴 수 없어요/, /지도와 다른 장면의 기록은 그대로예요/])
    assert.match(what, part, '무엇이 지워지는지 보여 준다');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), '취소하고 계속하기', '처음 초점은 취소');
  await page.screenshot({ path: path.join(out, '01-3d-확인창.jpg'), quality: 80 });
  await dialog.getByRole('button', { name: '취소하고 계속하기' }).tap();
  await closed(page);
  assert.equal(await read(page, KEY3D), raw, '취소하면 기록이 그대로');
  await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).waitFor();
  await restart.tap();
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await closed(page);
  assert.equal(await read(page, KEY3D), raw, 'Esc로 닫아도 기록이 그대로');
  await restart.tap();
  await dialog.getByRole('button', { name: '기록 지우고 새로 시작' }).tap();
  await closed(page);
  assert.equal(await read(page, KEY3D), null, '지우기를 고른 뒤에만 지운다');
  await page.getByRole('button', { name: '탐험 시작', exact: true }).waitFor();
  await done(run, '02-3d-지운뒤');

  // 보상 화면 '처음부터'와 끝 카드 '처음부터 다시'도 같은 확인 창을 쓴다.
  for (const [stage, label, erase] of [['reward', '처음부터', false], ['end', '처음부터 다시', true]]) {
    const other = await open(browser, origin + '/preview3d.html', { [KEY3D]: JSON.stringify({ ...record, stage }) });
    const p = other.page;
    await p.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
    const button = p.getByRole('button', { name: label, exact: true });
    await button.waitFor();
    const before = await read(p, KEY3D);
    assert.notEqual(before, null);
    await button.tap();
    const sheet = p.getByRole('dialog', { name: '기록을 지우고 처음부터 할까요?' });
    await sheet.waitFor();
    assert.equal(await read(p, KEY3D), before, stage + ' 화면: 확인 창만 열어서는 그대로');
    if (erase) {
      await sheet.getByRole('button', { name: '기록 지우고 새로 시작' }).tap();
      await closed(p);
      assert.equal(await read(p, KEY3D), null);
      await p.getByRole('button', { name: '탐험 시작', exact: true }).waitFor();
    } else {
      await sheet.getByRole('button', { name: '취소하고 계속하기' }).tap();
      await closed(p);
      assert.equal(await read(p, KEY3D), before, stage + ' 화면: 취소하면 그대로');
      await p.getByRole('button', { name: '계속 탐험하기', exact: true }).waitFor();
    }
    await done(other, '03-3d-' + stage);
  }
}

// H2. 3D 본편 기록을 읽지 못하면 새 게임 화면을 열되, 첫 저장 전에 원문을 따로 남긴다.
async function unreadable3d(browser, origin) {
  const samples = [['부품수', '{"stage":"free","route":"EX-01","tier":"t2","ch":"hyu","parts":99}'], ['깨진글', '{broken']];
  for (const [name, raw] of samples) {
    const run = await open(browser, origin + '/preview3d.html', { [KEY3D]: raw });
    const { page } = run;
    const start = page.getByRole('button', { name: '탐험 시작', exact: true });
    await start.waitFor();
    assert.equal(await page.getByRole('button', { name: '이어서 탐험하기' }).count(), 0);
    assert.equal(await read(page, KEY3D), raw, '열기만 해서는 쓰지 않는다');
    await start.tap();
    await page.waitForFunction(([key, raw]) => localStorage.getItem(key) !== raw, [KEY3D, raw]);
    assert.equal(await read(page, KEY3D + '.unreadable'), raw, name + ': 못 읽은 원문을 따로 남긴다');
    assert.match(JSON.parse(await read(page, KEY3D)).stage, /^(?:route|horeb)$/, '새 탐험은 이어서 저장된다');
    assert.match(await page.locator('#onyou-save-warning').innerText(), /예전 기록을 읽지 못해 따로 보관했어요/);
    await done(run, '04-3d-못읽음-' + name);
  }
}

// H4. 호렙 첫 탐사: 이어 갈 수 없는 기록은 화면을 숨길 때도, 나이를 고를 때도 따로 남긴 뒤에만 덮는다.
async function prologue(browser, origin) {
  const key = 'bo_horeb_prologue_v1', raw = '{"tier":"t9","phase":"altar"}';
  const run = await open(browser, origin + '/preview3d.html?mission=prologue', { [key]: raw });
  const { page } = run;
  const age = page.getByRole('button', { name: '11~13세', exact: true });
  await age.waitFor();
  await setHidden(page, true);
  await page.waitForFunction(([key, raw]) => localStorage.getItem(key) !== raw || localStorage.getItem(key + '.unreadable') === raw, [key, raw]);
  assert.equal(await read(page, key + '.unreadable'), raw, '화면을 숨길 때 덮기 전에 원문을 남긴다');
  await setHidden(page, false);
  await age.tap();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').phase === 'flock', key);
  assert.equal(await read(page, key + '.unreadable'), raw, '보관한 원문은 그대로');
  await done(run, '05-호렙첫탐사');
}

// H3. 나일 부두: 열기만 해서는 쓰지 않고, 깨진 기록은 따로 남긴 뒤 쓰고, 다른 창이 마친 기록을 덮지 않는다.
async function quay(browser, origin) {
  const key = 'onyou.nile-quay.v1';
  const run = await open(browser, origin + '/river-quay.html', { [key]: '{broken' });
  const { page, context } = run;
  await page.locator('#age2').waitFor();
  // 부두는 열 때도 쓴다 (원정이 주소로 넘긴 나이·소리를 남기려고). 그 전에 깨진 원문을 따로 남겨야 한다.
  await page.waitForFunction(key => localStorage.getItem(key) !== '{broken', key);
  assert.equal(await read(page, key + '.unreadable'), '{broken', '열 때 새 기록을 쓰기 전에 깨진 부두 기록을 따로 남긴다');
  assert.match(await page.locator('#onyou-save-warning').innerText(), /따로 보관했어요/);
  await page.locator('#age2').tap();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).age === 2, key);
  assert.equal(await read(page, key + '.unreadable'), '{broken');
  // 다른 창에서 11~13세 부두를 마쳤다. 그 창은 열 때 바뀐 것이 없으니 기록을 다시 쓰지 않는다.
  const opened = await read(page, key);
  const other = await context.newPage();
  await other.goto(origin + '/river-quay.html');
  await other.locator('#age2').waitFor();
  await other.waitForTimeout(300);
  assert.equal(await read(other, key), opened, '정상 기록은 열기만 해서는 다시 쓰지 않는다');
  await other.evaluate(key => {
    const game = JSON.parse(localStorage.getItem(key));
    game.slots[1].completed = true;
    localStorage.setItem(key, JSON.stringify(game));
  }, key);
  const finished = await read(other, key);
  await other.close();
  await setHidden(page, true);
  await page.waitForTimeout(200);
  assert.equal(await read(page, key), finished, '먼저 연 창이 숨겨져도 다른 창이 마친 기록을 덮지 않는다');
  assert.match(await page.locator('#onyou-save-warning').innerText(), /다른 창에서 기록이 바뀌었어요/);
  await setHidden(page, false);
  await done(run, '06-나일부두');
}

// H6. 재앙 현장(개구리)과 바닷길은 깨진 기록을 들어가자마자 덮지 않고 따로 남긴다.
async function fields(browser, origin) {
  const frogKey = 'onyou.frog-court.v2.1';
  const frog = await open(browser, origin + '/river-quay.html', { [frogKey]: '{broken' });
  await frog.page.locator('#age1').tap();
  await frog.page.locator('#frogsOpen').tap();
  await frog.page.waitForFunction(key => localStorage.getItem(key) !== '{broken', frogKey);
  assert.equal(await read(frog.page, frogKey + '.unreadable'), '{broken', '개구리 현장: 못 읽은 원문을 남긴 뒤 쓴다');
  assert.equal(typeof JSON.parse(await read(frog.page, frogKey)), 'object');
  await done(frog, '07-개구리');

  const seaKey = 'onyou.crossing.v1', seaRaw = '{"v":1,"x":0,"z":999}';
  const sea = await open(browser, origin + '/expedition.html', { [seaKey]: seaRaw });
  await sea.page.locator('#cx-start').click();
  await sea.page.waitForFunction(([key, raw]) => localStorage.getItem(key) !== raw, [seaKey, seaRaw]);
  assert.equal(await read(sea.page, seaKey + '.unreadable'), seaRaw, '바닷길: 이어 걸을 수 없는 기록을 남긴 뒤 쓴다');
  assert.equal(JSON.parse(await read(sea.page, seaKey)).v, 1);
  await done(sea, '08-바닷길');
}

// H5. 지금 없는 장면의 메모가 있어도 2D 기록은 그대로 열리고, 그 메모는 oldNotes로 남는다.
async function notes2d(browser, origin) {
  const saved = { v: 1, tier: 't2', char: 'hyu', done: { 'EX-00': true }, cards: [], notes: { 'EX-00': '벽돌 마당', 'EX-99': '없어진 장면의 메모' }, routed: true };
  const raw = JSON.stringify(saved);
  const run = await open(browser, origin + '/index.html', { bo_demo_v1: raw });
  const { page } = run;
  await page.waitForFunction(() => window.BO?.app2d);
  await page.evaluate(() => BO.app2d.save());
  const now = JSON.parse(await read(page, 'bo_demo_v1'));
  assert.equal(await read(page, 'bo_demo_v1.unreadable'), null, '기록 전체를 못 읽은 기록으로 보지 않는다');
  assert.deepEqual(now.done, { 'EX-00': true }, '마친 장면이 그대로');
  assert.deepEqual(now.notes, { 'EX-00': '벽돌 마당' });
  assert.deepEqual(now.oldNotes, { 'EX-99': '없어진 장면의 메모' }, '없어진 장면의 메모는 oldNotes에 남는다');
  await done(run, '09-2d-메모');
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  try {
    const origin = await gameOrigin(browser);
    for (const step of [restart3d, unreadable3d, prologue, quay, fields, notes2d])
      if (!only || only.includes(step.name)) await step(browser, origin);
    console.log('저장 보호: 3D 처음부터 다시 확인 창 3곳, 못 읽은 기록 보관 (3D·첫 탐사·부두·개구리·바닷길), 부두 다른 창 보호, 2D 없어진 장면 메모 · 오류 없음 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
