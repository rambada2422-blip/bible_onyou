// Standalone first-plague chapter. All gameplay input comes from the touch screen.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/nile-quay');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const landmarks = {
  dock: [-8, -2.6],
  boatman: [-4, 1.9],
  inlandWest: [-4, 4.6],
  inlandEast: [6, 4.6],
  eastBank: [6, -3.0],
  // Observe the palace from its river side, outside the patrol's reach.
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
      // Approach the edge of the patrol slowly enough to release the stick when the action appears.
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

// Wait for the ring the player sees, then use a real touch at normal game speed.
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

async function checkDashboardContrast(panel) {
  const faint = await panel.evaluate(dialog => {
    const rgba = color => color.match(/[\d.]+/g).map(Number);
    const luminance = rgb => rgb.slice(0, 3).map(value => {
      const c = value / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }).reduce((total, c, i) => total + c * [0.2126, 0.7152, 0.0722][i], 0);
    const paper = rgba(getComputedStyle(dialog).backgroundColor);
    return [...dialog.querySelectorAll('button')].filter(button => {
      const style = getComputedStyle(button), ink = luminance(rgba(style.color));
      const [r, g, b, a = 1] = rgba(style.backgroundColor);
      const background = luminance([r, g, b].map((channel, i) => channel * a + paper[i] * (1 - a)));
      return (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05) < 4.5;
    }).map(button => button.textContent);
  });
  assert.deepEqual(faint, [], '부모·교사 수첩에서 글자와 배경을 구별하기 어려운 단추');
}

async function play(browser, age, viewport) {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, file);
  const touch = await context.newCDPSession(page);
  const tap = id => page.locator('#' + id).tap();
  const choose = name => page.locator('#panel').getByRole('button', { name, exact: true }).tap();
  const stage = async expected => {
    await page.waitForFunction(value => document.querySelector('#world').dataset.stage === value, expected);
  };
  const readSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('onyou.nile-quay.v1')));
  const logbook = page.locator('#content');
  const photo = name => page.screenshot({ path: path.join(output, name + '.jpg'), quality: 84 });
  try {
    await tap('age' + age);
    assert.equal(await page.locator('#age' + age).getAttribute('aria-pressed'), 'true');
    await tap('enter');
    await choose('현장으로');
    assert.equal(await page.locator('#world').getAttribute('data-renderer'), '3d');
    await stage('dock');
    for (const id of ['stick', 'act', 'hide', 'bag', 'quest', 'pause']) {
      const accessible = await page.locator('#' + id).evaluate(el => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && el.contains(top);
      });
      assert(accessible, viewport.width + '×' + viewport.height + ' · 가려진 조작 단추 #' + id);
    }
    await tap('hide');
    assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'true');
    await tap('hide');
    assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'false');
    if (age === 0) await photo('01-부두-입구');
    await tap('quest');
    assert.match(await logbook.innerText(), age === 0 ? /어린이 풀이/ : /출 7:20/);
    await choose('현장으로');

    await walk(page, touch, 'dock');
    await tap('act');
    await tap('cancelFocus');
    assert.equal((await readSave()).slots[age].dock, false, '관찰을 접으면 기록하지 않아야 함');
    await tap('act');
    await photograph(page);
    const next = age === 1 ? 'boatman' : 'bank';
    await stage(next);
    const saved = (await readSave()).slots[age];
    assert.equal(saved.dock, true);
    assert.equal(saved.completed, false);
    await page.reload();
    assert.equal(await page.locator('#enter').innerText(), '탐험 이어 하기');
    await tap('enter');
    await stage(next);
    await page.locator('#world[data-x][data-z]').waitFor();
    const resumed = await page.locator('#world').evaluate(el => [Number(el.dataset.x), Number(el.dataset.z)]);
    assert(Math.hypot(resumed[0] - saved.x, resumed[1] - saved.z) < 0.25, '재개한 위치가 바뀜');
    if (age === 1) {
      await walk(page, touch, 'boatman');
      await tap('act');
      assert.equal(await page.locator('#panel-name').innerText(), '빈 물항아리');
      await choose('발자국 따라가기');
      await stage('bank');
    }
    // Take the inland route around the patrol, then approach the bank from the east.
    for (const waypoint of ['inlandWest', 'inlandEast', 'eastBank']) await walk(page, touch, waypoint);
    if (age === 2) {
      await walk(page, touch, 'palace');
      await photo('04-가로-궁문-현장');
      await tap('act');
      assert.match(await logbook.innerText(), /출 7:23/);
      await choose('현장으로');
    }
    await walk(page, touch, 'bank');
    await tap('act');
    await photograph(page);
    if (age === 0) await photo('02-강둑-지도');
    const pin = id => page.locator('[data-pin="' + id + '"]').tap();
    await pin('palace');
    assert.equal((await readSave()).slots[age].completed, false);
    await pin('dock');
    await pin('boatman');
    assert.equal((await readSave()).slots[age].completed, false);
    await pin('bank');
    if (age === 2) {
      await choose('바로의 발걸음 잇기');
      await pin('dock');
      await pin('palace');
    }
    assert.equal(await page.locator('#panel-name').innerText(), '부두에서 찾은 두 흔적');
    assert.match(await logbook.innerText(), /부속 조각 1개/);
    assert.match(await logbook.innerText(), /1분 가족 카드/);
    assert.match(await logbook.innerText(), /7:24/);
    assert.equal((await readSave()).slots[age].bonus, age === 2);
    if (age === 2) {
      const family = page.getByRole('button', { name: '1분 가족 카드', exact: true });
      const accessible = await family.evaluate(el => {
        const r = el.getBoundingClientRect(), panel = el.closest('dialog').getBoundingClientRect();
        return r.top >= panel.top && r.bottom <= panel.bottom &&
          el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      assert(accessible, '가로 보상 화면을 처음 열었을 때 가족 카드 단추가 보여야 함');
      await photo('03-두-길-보상');
    }
    await choose('1분 가족 카드');
    assert.match(await logbook.innerText(), /7:24/);
    await choose('첫 화면');
    await page.reload();
    assert.equal(await page.locator('#enter').innerText(), '부두 다시 둘러보기');
    await tap('enter');
    await stage('done');
    await walk(page, touch, 'bank');
    await tap('act');
    await pin('dock');
    await pin('bank');
    await choose('1분 가족 카드');
    await choose('첫 화면');
    await tap('adult');
    assert.match(await logbook.innerText(), /첫째 재앙 완료 · 부속 1\/1 · 도감 1\/1/);
    const otherAge = (age + 1) % 3;
    await choose(['8~10세', '11~14세', '15~17세'][otherAge]);
    assert.match(await logbook.innerText(), /시작 전 · 부속 0\/1 · 도감 0\/1/);
    await checkDashboardContrast(page.locator('#panel'));
    console.log(age + '단계 · 터치 탐색, 관측틀, 지도, 저장·재개, 보상 중복 방지 통과');
  } catch (e) {
    await photo('실패-' + age).catch(() => {});
    throw e;
  } finally {
    await context.close();
  }
  assert.deepEqual(errors, [], '브라우저 실행 오류');
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  try {
    const phones = [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
      { width: 844, height: 390 }
    ];
    for (const [age, phone] of phones.entries()) await play(browser, age, phone);
    console.log('나일강 부두 · 세 연령 터치 완주 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
