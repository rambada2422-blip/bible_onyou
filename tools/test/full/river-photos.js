/* 최종판 P0 (12-16) · 3D를 그릴 수 없는 기기에서 첫째 재앙 강기슭을 장소 그림으로 이어 간다.
 * GPT 최종 품질 검증(gpt/onyou-final-quality-02)의 P0 받아들임 기준:
 *   WebGL 끔·새 8~10세에서 첫 관찰 후 닫았다 열기, 남은 관찰 마치기, 부두→둘째 재앙, 보상 중복 0.
 *   기존 3D 저장과 예전 강기슭 완료 저장도 각각 이어 한다. 그림을 여는 것만으로는 완료를 기록하지 않는다.
 * 세 나이를 모두 돌고 (8~10세는 본편 처음부터 부두·둘째 재앙까지, 11~13세는 묶음 파일, 14~19세는 원본),
 * 320×568 세로와 844×390·568×320 가로에서 카드가 화면 안에 있는지 본다. 진행은 손가락 누름으로만 한다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const { recordFocus } = require('../goshen-focus');
const { quay } = require('../campaign/scenes');

const button = (p, name) => p.getByRole('button', { name, exact: true });
const card = (p, id) => p.locator('.gs-places [data-place="' + id + '"]');
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('bo_riverbank_v1')));
const progress = (p, tier) => p.evaluate(t => { const s = OnyouCampaign.status(t); return { stage: s.firstStage, count: s.count }; }, tier);
const task = p => p.locator('#gs-task').innerText();

function watch(page, errors) {
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    // WebGL을 끈 브라우저에서 three.js가 남기는 문맥 실패와, 그림 현장으로 바꾼다는 알림은 예상한 것이다.
    if (m.type() === 'error' && !/WebGL|THREE/i.test(m.text())) errors.push('console: ' + m.text());
  });
}
async function fits(page, label) {
  const { width, height } = page.viewportSize();
  const top = await page.locator('#gs-task-box').boundingBox();
  for (const id of ['river', 'bank']) {
    const box = await card(page, id).boundingBox();
    assert(box, label + ' ' + id + ' 카드가 보여야 함');
    assert(box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
      label + ' ' + id + ' 카드가 화면 안에 있어야 함 ' + JSON.stringify(box));
    assert(box.height >= 88 && box.width >= 120, label + ' ' + id + ' 카드가 손가락으로 누를 만큼 커야 함 ' + JSON.stringify(box));
    assert(!top || box.y >= top.y + top.height - 1, label + ' ' + id + ' 카드가 지금 할 일 글에 가리지 않아야 함');
  }
}
// 관측틀까지 마치고 관찰 기록 창에서 그림 카드로 돌아온다.
async function observe(page, id, heading) {
  await card(page, id).tap();
  await recordFocus(page);
  await page.getByRole('heading', { name: heading }).waitFor();
  await button(page, '그림으로 돌아가기').tap();
  await card(page, id).waitFor();
}
async function pickPit(page) {
  const photo = button(page, '내 사진에서 사람들이 판 땅 짚기');
  const r = await photo.boundingBox();
  const shot = (await saved(page)).photo;
  assert.match(shot.image, /^data:image\/jpeg;base64,/, '그림 현장의 사진도 3D와 같은 꼴(JPEG)로 저장');
  assert.deepEqual(shot.outline, await page.evaluate(() => RiverPhotos.pit), '구덩이 테두리는 그림의 구덩이 자리');
  assert.equal(shot.source, 'picture', '그림 현장에서 찍은 사진이라고 표시한다');
  await page.touchscreen.tap(r.x + r.width * .92, r.y + r.height * .12);
  await page.locator('#gs-panel .gs-pick-hint').filter({ hasText: /다시 살펴봐요/ }).waitFor();
  // 구덩이 앞쪽 비탈을 짚어도 구덩이다 (별도 검증 12-16: 예전 테두리는 y 0.76에서 끝나 비탈을 놓쳤다).
  await page.touchscreen.tap(r.x + r.width * .50, r.y + r.height * .80);
}
// [절, 맞는 절인가]. 맞지 않는 절을 붙이면 '다른 대목 살펴보기'에서 사진으로 돌아온다.
async function attach(page, refs) {
  for (const [ref, right] of refs) {
    await button(page, '출 ' + ref + ' 읽기').tap();
    await button(page, '이 말씀을 사진에 연결').tap();
    if (!right) await button(page, '사진과 말씀으로').tap();
  }
}

async function young(browser, origin, out) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = []; watch(page, errors);
  try {
    page.setDefaultTimeout(15000);
    await page.goto(origin + '/index.html');
    await page.locator('#title-main').tap();
    await page.locator('.tier').first().tap();
    await page.locator('.char').first().tap();
    await button(page, '출발 준비 완료').tap();
    await page.locator('.hub #campaign-open').tap();
    await page.locator('#campaign-continue').tap();
    await page.waitForURL(/mission=riverbank/);
    await card(page, 'river').waitFor();
    assert.equal(await page.getByText('현장을 열 수 없어요').count(), 0, '막다른 안내 대신 그림 현장이 열린다');
    assert.equal(await page.locator('#gs-stick').isVisible(), false, '그림 현장에는 조이스틱이 없다');
    assert.equal(await task(page), '그림을 눌러 두 장소를 살펴봐요');
    assert.deepEqual(await page.locator('.gs-places [data-goal="true"]').evaluateAll(n => n.map(b => b.dataset.place)), ['river', 'bank']);
    assert.deepEqual(await progress(page, 0), { stage: 'riverbank', count: 0 }, '그림을 여는 것만으로는 아무것도 마치지 않는다');
    await fits(page, '390×844');
    await page.screenshot({ path: path.join(out, '1_강기슭그림_390.png') });

    // 첫 관찰 → 닫았다 다시 열기
    await card(page, 'river').tap();
    await page.locator('#gs-panel .gs-focus').waitFor();
    await page.screenshot({ path: path.join(out, '2_관측틀_390.png') });
    await recordFocus(page);
    await page.getByRole('heading', { name: '피로 변한 나일강' }).waitFor();
    await button(page, '그림으로 돌아가기').tap();
    assert.deepEqual((await saved(page)).seen, ['river']);
    assert.equal(await task(page), '파낸 땅 그림을 눌러 살펴봐요');
    assert.deepEqual(await progress(page, 0), { stage: 'riverbank', count: 0 });
    await page.reload();
    await card(page, 'bank').waitFor();
    assert.equal(await card(page, 'river').getAttribute('data-done'), 'true', '다시 열어도 강물 기록이 남아 있다');
    assert.equal(await card(page, 'bank').getAttribute('data-goal'), 'true');

    // 남은 관찰 → 사진 → 빈 곳 오답 → 구덩이
    await observe(page, 'bank', '물을 구하는 강기슭');
    assert.equal(await task(page), '강기슭 그림을 눌러 애굽 사람들이 판 땅을 찍어요');
    assert.equal(await card(page, 'bank').locator('strong').innerText(), '강기슭 사진 찍기');
    await card(page, 'bank').tap();
    await page.getByRole('heading', { name: '사진에서 파낸 땅을 짚어 봐요' }).waitFor();
    await page.screenshot({ path: path.join(out, '3_구덩이짚기_390.png') });
    await pickPit(page);
    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(await progress(page, 0), { stage: 'quay', count: 0 });
    const reward = JSON.stringify((await saved(page)).reward);
    assert.equal(await button(page, '구덩이 상세 사진 보기').count(), 0, '내 사진과 같은 그림을 이전 탐사 사진으로 다시 열지 않는다');
    await page.screenshot({ path: path.join(out, '4_가족카드_390.png') });

    // 다시 열어도 같은 가족 카드, 보상은 한 번
    await page.reload();
    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(await progress(page, 0), { stage: 'quay', count: 0 });
    assert.equal(JSON.stringify((await saved(page)).reward), reward, '보상이 겹치지 않는다');
    await button(page, '그 뒤 바로의 반응').tap();
    await button(page, '나일강 부두로').tap();
    const cdp = await context.newCDPSession(page);
    await quay(page, cdp, 0);
    assert.deepEqual(await progress(page, 0), { stage: 'done', count: 1 });
    await page.locator('#frogContinue').tap();
    await page.waitForURL(/#frogs/);
    assert.deepEqual(await progress(page, 0), { stage: 'done', count: 1 });
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function middle(browser, origin, out) {
  // 아이에게 가는 묶음 파일 (그림 두 장이 파일 안에 들어 있다).
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = []; watch(page, errors);
  try {
    page.setDefaultTimeout(15000);
    await page.goto(origin + '/goshen.html?mission=riverbank&tier=middle&sound=off');
    await card(page, 'potter').waitFor();
    for (const id of ['river', 'bank']) {
      const image = await card(page, id).locator('img').evaluate(i => i.decode().then(() => ({ src: i.src.slice(0, 11), width: i.naturalWidth })));
      assert.equal(image.src, 'data:image/', id + ' 그림이 묶음 안에 있다');
      assert(image.width > 300, id + ' 그림이 읽힌다');
    }
    await fits(page, '360×800');
    await observe(page, 'river', '피로 변한 나일강');
    await observe(page, 'bank', '물을 구하는 강기슭');
    assert.equal(await task(page), '토기장이의 손짓을 보고 사진 찍을 곳 찾기');
    assert.equal(await card(page, 'bank').locator('strong').innerText(), '파낸 땅 살피기', '토기장이의 손짓을 보기 전에는 사진을 찍지 않는다');
    assert.equal(await card(page, 'potter').getAttribute('data-goal'), 'true');
    await page.screenshot({ path: path.join(out, '5_토기장이_360.png') });
    await card(page, 'potter').tap();
    await page.getByRole('heading', { name: '토기장이가 가리키는 계단' }).waitFor();
    await button(page, '손짓을 따라가기').tap();
    await page.waitForFunction(() => document.querySelector('.gs-places [data-place="bank"]')?.dataset.point === 'true');
    assert.equal(await card(page, 'potter').locator('small').innerText(), '손짓 봄', '토기장이 칸은 기록함이 아니라 손짓 봄 (앞에 ✓는 그림으로 붙인다)');
    assert.equal(await card(page, 'bank').locator('strong').innerText(), '강기슭 사진 찍기');
    await card(page, 'bank').tap();
    await attach(page, [['7:17', false], ['7:24', true], ['7:21', true]]);
    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual((await saved(page)).photo.refs.sort(), ['7:21', '7:24']);
    assert.deepEqual(await progress(page, 1), { stage: 'quay', count: 0 });
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function older(browser, origin, out) {
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = []; watch(page, errors);
  try {
    page.setDefaultTimeout(15000);
    await page.goto(origin + '/goshen/index.html?mission=riverbank&tier=older&sound=off');
    await card(page, 'bank').waitFor();
    assert.equal(await card(page, 'potter').count(), 0, '토기장이 카드는 11~13세에만 있다');
    await fits(page, '320×568');
    await page.screenshot({ path: path.join(out, '6_강기슭그림_320.png') });
    for (const [width, height] of [[844, 390], [568, 320]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      await fits(page, width + '×' + height);
      await page.screenshot({ path: path.join(out, '7_강기슭그림_' + width + '가로.png') });
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await observe(page, 'river', '피로 변한 나일강');
    // 도움말: 빛나는 그림을 짚어 준다.
    await page.locator('#gs-help').tap();
    await button(page, '빛나는 곳 보기').tap();
    await page.waitForFunction(() => document.querySelector('.gs-places [data-place="bank"]')?.dataset.point === 'true');
    await observe(page, 'bank', '물을 구하는 강기슭');
    await card(page, 'bank').tap();
    await attach(page, [['7:21', false], ['7:17', true]]);
    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(await progress(page, 2), { stage: 'quay', count: 0 });
    // 두 장소 다시 보기: 사진을 찍으라고 하지 않고, 두 그림을 다시 살핀다.
    await button(page, '그 뒤 바로의 반응').tap();
    await button(page, '두 장소 다시 보기').tap();
    await card(page, 'river').waitFor();
    assert.equal(await task(page), '두 그림을 다시 눌러 살펴봐요');
    assert.deepEqual(await page.locator('.gs-places [data-goal="true"]').evaluateAll(n => n.map(b => b.dataset.place)), ['river', 'bank']);
    assert.equal(await card(page, 'bank').locator('strong').innerText(), '파낸 땅 살피기');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

// 3D 기기에서 만든 저장을 그림 현장에서 잇는다. 3D에서 쓰는 자리·주머니·물가 기록은 건드리지 않는다.
async function oldSaves(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = []; watch(page, errors);
  try {
    page.setDefaultTimeout(15000);
    // 강기슭 밖의 같은 출처 화면에서 저장을 넣는다 (강기슭이 열린 채로 넣으면 그 창이 다른 창의 기록으로 본다).
    await page.goto(origin + '/index.html');
    const halfway = { tier: 'young', seen: ['river'], pos: { x: 3.1, z: .7 }, phase: 'field', translated: false, pouch: true, lookout: true,
      photo: null, reward: null, water: { fish: false, smell: true, shot: null }, focus: { river: 2 }, checkpoint: { x: -3.6, z: .4 } };
    await page.evaluate(v => localStorage.setItem('bo_riverbank_v1', JSON.stringify(v)), halfway);
    await page.goto(origin + '/goshen/index.html?mission=riverbank');
    await card(page, 'bank').waitFor();
    assert.equal(await card(page, 'river').getAttribute('data-done'), 'true', '3D에서 본 강물이 그림 현장에도 기록되어 있다');
    await observe(page, 'bank', '물을 구하는 강기슭');
    const after = await saved(page);
    assert.deepEqual(after.seen, ['river', 'bank']);
    for (const key of ['pos', 'pouch', 'lookout', 'water', 'translated']) assert.deepEqual(after[key], halfway[key], key + '를 그대로 둔다');
    assert.equal(after.focus.river, 2);

    // 예전에 3D에서 강기슭을 마친 저장: 가족 카드가 열리고, 다시 쓰지도 완료를 두 번 세지도 않는다.
    const done = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 8; c.height = 6;
      const g = c.getContext('2d'); g.fillStyle = '#b76'; g.fillRect(0, 0, 8, 6);
      const record = { tier: 'young', seen: ['river', 'bank'], pos: { x: 4, z: -1 }, phase: 'family', translated: false, pouch: false, lookout: false,
        photo: { image: c.toDataURL('image/jpeg', .8), outline: [[.2, .2], [.8, .2], [.8, .8], [.2, .8]], refs: [] },
        reward: { part: 'riverbank', entry: 'riverbank-digging' }, water: { fish: false, smell: false, shot: null } };
      localStorage.setItem('bo_riverbank_v1', JSON.stringify(record));
      return localStorage.getItem('bo_riverbank_v1');
    });
    await page.reload();
    await page.getByRole('heading', { name: '강기슭에 남긴 한 장' }).waitFor();
    assert.deepEqual(await progress(page, 0), { stage: 'quay', count: 0 });
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => localStorage.getItem('bo_riverbank_v1')), done, '마친 기록은 열기만 해서는 다시 쓰지 않는다');
    await button(page, '그 뒤 바로의 반응').tap();
    await button(page, '나일강 부두로').waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function run(out) {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--disable-webgl'] });
  try {
    const origin = await gameOrigin(browser);
    await young(browser, origin, out);
    await middle(browser, origin, out);
    await older(browser, origin, out);
    await oldSaves(browser, origin);
    console.log('WebGL 없는 강기슭 그림 현장 · 8~10세 본편→두 그림→다시 열기→구덩이→부두→둘째 재앙(첫째 1/10, 보상 1번) · 11~13세 묶음 파일 토기장이·두 절 · 14~19세 320 세로·가로 두 크기 · 3D 저장과 예전 완료 저장 이어 하기 · no errors');
  } finally { await browser.close(); }
}

if (!process.argv[2]) {
  console.error('첫 번째 인자로 화면 사진을 저장할 폴더를 지정하세요.');
  process.exitCode = 1;
} else {
  run(path.resolve(process.argv[2])).catch(error => { console.error(error); process.exitCode = 1; });
}
