// 크리스마스 최종판 (12-17) · 나일강 부두에서 글을 건너뛰는 8~10세를 위한 신호 (아이 흉내 3판에서 찾음).
// 1. 이미 기록한 곳(부두)과 이미 읽은 곁 장소(궁문 길)에서는 관찰 단추 이름은 남기되 크게 키우지 않는다.
//    지금 갈 곳(강둑)과 아직 안 읽은 곁 장소에서는 그대로 커진다.
// 2. 수첩 물길 짚기: 같은 단계에서 두 번 빗나가면 지금 짚을 핀에 금빛 원, 바르게 짚으면 원이 사라진다.
//    '현장 다시 보기'는 연한 단추라 핀이 먼저 눈에 띈다 (글자 대비는 4.5 이상).
// 모든 조작은 화면 터치로 한다. 기존 nile-quay.js의 걷기·관측 도우미와 같은 방식이다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/quay-kid-cues');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const landmarks = {
  dock: [-8, -2.6],
  inlandWest: [-4, 4.6],
  inlandEast: [6, 4.6],
  eastBank: [6, -3.0],
  palace: [4.68, -2.37],
  bank: [8, -2.4]
};

async function walk(page, touch, landmark) {
  const [x, z] = landmarks[landmark];
  const waypoint = ['inlandWest', 'inlandEast', 'eastBank'].includes(landmark);
  const stick = await page.locator('#stick').boundingBox();
  assert(stick, '조이스틱이 보여야 함');
  const center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  const reach = Math.min(stick.width, stick.height) * 0.4;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
  try {
    const deadline = Date.now() + 45000;
    let position;
    while (Date.now() < deadline) {
      position = await page.locator('#world').evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(position.x), dz = z - Number(position.z);
      const distance = Math.hypot(dx, dz);
      if (waypoint && distance < 0.4) return;
      if (position.near === landmark) return;
      assert(distance > 0.05, landmark + ' 앞에서 행동할 수 없음 · ' + JSON.stringify(position));
      const travel = reach * Math.min(landmark === 'palace' ? 0.12 : 1, distance / 2.5);
      const point = { x: center.x + travel * dx / distance, y: center.y + travel * dz / distance };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error(landmark + '까지 걸어가지 못함 · ' + JSON.stringify(position));
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

async function photograph(page) {
  const focus = page.locator('#focus');
  await focus.waitFor();
  const hasRingState = expected => {
    const ring = document.querySelector('.focus-target b');
    const [red, green] = getComputedStyle(ring).borderColor.match(/[\d.]+/g).map(Number);
    return (green > red) === expected;
  };
  for (let attempt = 0; attempt < 3 && await focus.isVisible(); attempt++) {
    const box = await page.locator('#shutter').boundingBox();
    await page.waitForFunction(hasRingState, false, { timeout: 18000 });
    await page.waitForFunction(hasRingState, true, { timeout: 18000 });
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }
  assert(await focus.isHidden(), '두 원을 겹쳐 찍은 관측을 기록해야 함');
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, file);
  const touch = await context.newCDPSession(page);
  const tap = id => page.locator('#' + id).tap();
  const choose = name => page.locator('#panel').getByRole('button', { name, exact: true }).tap();
  const stage = expected => page.waitForFunction(value => document.querySelector('#world').dataset.stage === value, expected);
  // 한 화면 그린 뒤 관찰 단추 상태: 이름, 커졌는지, 지금 가까운 곳
  const act = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
    const b = document.getElementById('act');
    resolve({ label: b.textContent.trim(), grown: b.classList.contains('near-young'), near: document.getElementById('world').dataset.near });
  }))));
  const hinted = () => page.evaluate(() => [...document.querySelectorAll('.field-map [data-pin].pin-hint')].map(b => b.dataset.pin));
  const pin = id => page.locator('[data-pin="' + id + '"]').tap();
  const photo = name => page.screenshot({ path: path.join(output, name + '.jpg'), quality: 84 });
  const lines = [];
  try {
    await tap('age0');
    await tap('enter');
    await choose('현장으로');
    assert.equal(await page.locator('#world').getAttribute('data-renderer'), '3d');
    await stage('dock');

    // 1-1. 지금 갈 곳(부두)에서는 커지고, 기록한 뒤에는 이름만 남는다.
    await walk(page, touch, 'dock');
    assert.deepEqual(await act(), { label: '관측', grown: true, near: 'dock' }, '기록 전 부두에서는 관찰 단추가 커진다');
    await tap('act');
    await photograph(page);
    await stage('bank');
    assert.deepEqual(await act(), { label: '관측', grown: false, near: 'dock' }, '기록한 부두에서는 이름만 남고 커지지 않는다');
    await photo('1-기록한-부두-단추');
    await tap('act');
    await page.locator('#panel[open]').waitFor();
    await choose('현장으로');
    lines.push('부두: 기록 전 커짐 → 기록 뒤 이름 "관측"은 남고 커지지 않음, 눌러 다시 읽기 됨');

    // 1-2. 아직 안 읽은 곁 장소(궁문 길)는 커지고, 읽은 뒤에는 커지지 않는다.
    for (const waypoint of ['inlandWest', 'inlandEast', 'eastBank']) await walk(page, touch, waypoint);
    await walk(page, touch, 'palace');
    assert.deepEqual(await act(), { label: '살피기', grown: true, near: 'palace' }, '아직 안 읽은 궁문 길은 커진다');
    await tap('act');
    await page.locator('#panel[open]').waitFor();
    await choose('현장으로');
    assert.deepEqual(await act(), { label: '살피기', grown: false, near: 'palace' }, '읽은 궁문 길은 커지지 않는다');
    lines.push('궁문 길: 읽기 전 커짐 → 읽은 뒤 커지지 않음');

    // 1-3. 지금 갈 곳(강둑)은 그대로 커진다.
    await walk(page, touch, 'bank');
    assert.deepEqual(await act(), { label: '관측', grown: true, near: 'bank' }, '지금 갈 강둑은 커진다');
    await tap('act');
    await photograph(page);

    // 2. 수첩 물길 짚기
    await page.locator('.field-map').waitFor();
    const back = page.locator('#panel').getByRole('button', { name: '현장 다시 보기', exact: true });
    const backLook = await back.evaluate(b => {
      const rgba = c => c.match(/[\d.]+/g).map(Number);
      const lum = rgb => rgb.slice(0, 3).map(v => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((t, c, i) => t + c * [0.2126, 0.7152, 0.0722][i], 0);
      const paper = rgba(getComputedStyle(b.closest('dialog')).backgroundColor), style = getComputedStyle(b);
      const [r, g, bl, a = 1] = rgba(style.backgroundColor), bg = lum([r, g, bl].map((v, i) => v * a + paper[i] * (1 - a))), ink = lum(rgba(style.color));
      return { quiet: b.classList.contains('quiet'), primary: b.classList.contains('primary'), contrast: (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05), alpha: a };
    });
    assert(backLook.quiet && !backLook.primary && backLook.alpha < 0.2, "'현장 다시 보기'는 연한 단추 " + JSON.stringify(backLook));
    assert(backLook.contrast >= 4.5, "'현장 다시 보기' 글자 대비 4.5 이상 " + backLook.contrast.toFixed(2));
    assert.deepEqual(await hinted(), [], '처음에는 금빛 원이 없다');
    await pin('palace');
    assert.deepEqual(await hinted(), [], '한 번 빗나가면 아직 원이 없다');
    await pin('boatman');
    assert.deepEqual(await hinted(), ['dock'], '첫 단계에서 두 번 빗나가면 부두 핀에 금빛 원');
    const ring = await page.locator('[data-pin="dock"]').evaluate(b => ({ shadow: getComputedStyle(b).boxShadow, top: document.elementFromPoint(b.getBoundingClientRect().x + b.getBoundingClientRect().width / 2, b.getBoundingClientRect().y + b.getBoundingClientRect().height / 2) === b }));
    assert(ring.shadow !== 'none' && ring.top, '금빛 원은 핀에 그려지고 핀을 가리지 않는다 ' + JSON.stringify(ring));
    await photo('2-두번-빗나간-뒤-부두핀');
    assert.equal(await page.locator('#panel-name').innerText(), '강가의 두 흔적', '빗나가도 창은 그대로');
    await pin('dock');
    assert.deepEqual(await hinted(), [], '부두를 바르게 짚으면 원이 사라진다');
    assert.equal(await page.locator('[data-pin="dock"]').getAttribute('aria-pressed'), 'true');
    await pin('palace');
    assert.deepEqual(await hinted(), [], '둘째 단계는 빗나감을 새로 센다');
    await pin('boatman');
    assert.deepEqual(await hinted(), ['bank'], '둘째 단계에서 두 번 빗나가면 삽자국 핀에 금빛 원');
    await photo('3-둘째단계-삽자국핀');
    await pin('bank');
    assert.equal(await page.locator('#panel-name').innerText(), '부두에서 찾은 두 흔적');
    lines.push("수첩 물길: '현장 다시 보기' 연한 단추(대비 " + backLook.contrast.toFixed(1) + "), 빗나감 1번 원 없음 · 2번 부두 핀에 원 → 부두 짚으면 원 사라짐 → 둘째 단계 2번 빗나가면 삽자국 핀에 원 → 완성");
    assert.deepEqual(errors, []);
    for (const line of lines) console.log(line);
    console.log('부두 아이 신호 · ' + lines.length + '건 · no errors');
  } catch (error) {
    await photo('실패').catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error('FAIL', error.stack || error); process.exit(1); });
