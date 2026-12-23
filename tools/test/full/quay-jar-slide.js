// 크리스마스 최종판 (12-18) 고침 69 · 나일강 부두의 물항아리에 정면으로 밀어도 멈추지 않고 둘레를 따라 미끄러진다.
// 11~13세는 뱃사공의 '빈 물항아리' 이야기 뒤 강둑으로 간다. 뱃사공 곁(동쪽)에서 강둑 쪽으로 곧장 밀면 길이 항아리 왼쪽 위에 닿는다.
// 예전 이동은 가로와 세로를 따로 막아서, 그 자리에서는 두 축이 함께 막혀 아무리 밀어도 서 있었다 (아이 흉내 67판: 약 100초 제자리).
// 시험: 화면 터치로 부두 → 뱃사공까지 간 뒤 뱃사공 곁 (-3.4, 1.55)에서 '숨기'로 몸을 낮추고 강둑 쪽으로 계속 밀어
//   1) 6초 안에 항아리 한가운데 줄을 넘어 동쪽(x > -0.85)으로 돌아가야 하고, 2) 그동안 항아리 안(반지름 0.72)으로 들어가지 않아야 한다.
//   몸을 낮추면 옹기(물항아리) 곁에서는 경비병 시야가 끊긴다 (게임 안내 글 그대로). 그래서 경비병 순찰과 상관없이 미끄러짐만 본다.
//   (몸을 낮추지 않고 밀면 항아리를 빠르게 돌아 나가 경비병 시야에 드는 때가 있다. 그 뒤 강둑까지 몰래 가는 것은 원래 놀이라 이 시험은 보지 않는다.)
// 모든 조작은 화면 터치로 한다. 걷기·관측 도우미는 nile-quay.js와 같은 방식이다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/quay-jar-slide');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const landmarks = { dock: [-8, -2.6], boatman: [-4, 1.9] };
const cover = { x: -1, z: 0.4 }, bank = { x: 8, z: -2.4 }, start = { x: -3.4, z: 1.55 };

const where = page => page.locator('#world').evaluate(el => ({
  x: Number(el.dataset.x), z: Number(el.dataset.z), near: el.dataset.near || '', stage: el.dataset.stage || '',
  knock: !document.getElementById('knock').hidden
}));
const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function stick(page) {
  const box = await page.locator('#stick').boundingBox();
  assert(box, '조이스틱이 보여야 함');
  return { center: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, reach: Math.min(box.width, box.height) * 0.4 };
}

async function walk(page, touch, landmark) {
  const [x, z] = landmarks[landmark];
  const { center, reach } = await stick(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
  try {
    const deadline = Date.now() + 45000;
    let position;
    while (Date.now() < deadline) {
      position = await where(page);
      if (position.near === landmark) return;
      const dx = x - position.x, dz = z - position.z, distance = Math.hypot(dx, dz);
      assert(distance > 0.05, landmark + ' 앞에서 행동할 수 없음 · ' + JSON.stringify(position));
      const travel = reach * Math.min(1, distance / 2.5);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x + travel * dx / distance, y: center.y + travel * dz / distance }] });
      await frames(page);
    }
    throw Error(landmark + '까지 걸어가지 못함 · ' + JSON.stringify(position));
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

// 정한 자리 가까이(0.12 안)까지 천천히 다가간다.
async function approach(page, touch, point) {
  const { center, reach } = await stick(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
  try {
    const deadline = Date.now() + 30000;
    let position;
    while (Date.now() < deadline) {
      position = await where(page);
      const dx = point.x - position.x, dz = point.z - position.z, distance = Math.hypot(dx, dz);
      if (distance < 0.12) return position;
      const travel = reach * Math.max(0.25, Math.min(1, distance / 2.5));
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x + travel * dx / distance, y: center.y + travel * dz / distance }] });
      await frames(page);
    }
    throw Error('뱃사공 곁 시작 자리까지 가지 못함 · ' + JSON.stringify(position));
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
  }
}

// 아이처럼 강둑 쪽을 향해 스틱을 끝까지 밀고 있는다. 항아리 한가운데 줄을 넘어 동쪽으로 돌아가면 멈춘다.
async function pushTowardBank(page, touch, seconds) {
  const { center, reach } = await stick(page);
  const track = [];
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
  const began = Date.now();
  try {
    while (Date.now() - began < seconds * 1000) {
      const position = await where(page);
      track.push({ t: (Date.now() - began) / 1000, ...position, gap: Math.hypot(position.x - cover.x, position.z - cover.z) });
      if (position.x > -0.85 || position.knock) break;
      const dx = bank.x - position.x, dz = bank.z - position.z, distance = Math.hypot(dx, dz);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }] });
      await frames(page);
    }
  } finally {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  return track;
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

module.exports = { where, stick, walk, approach, photograph };

if (require.main === module) (async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, file);
  const photo = name => page.screenshot({ path: path.join(output, name + '.jpg'), quality: 84 });
  try {
    const touch = await context.newCDPSession(page);
    const tap = id => page.locator('#' + id).tap();
    const choose = name => page.locator('#panel').getByRole('button', { name, exact: true }).tap();
    const stage = expected => page.waitForFunction(value => document.querySelector('#world').dataset.stage === value, expected);
    await tap('age1');
    await tap('enter');
    await choose('현장으로');
    await stage('dock');
    await walk(page, touch, 'dock');
    await tap('act');
    await photograph(page);
    await stage('boatman');
    await walk(page, touch, 'boatman');
    await tap('act');
    assert.equal(await page.locator('#panel-name').innerText(), '빈 물항아리');
    await choose('발자국 따라가기');
    await stage('bank');

    let track = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const from = await approach(page, touch, start);
      if (await page.locator('#hide').getAttribute('aria-pressed') !== 'true') await tap('hide');
      assert.equal(await page.locator('#hide').getAttribute('aria-pressed'), 'true', '몸을 낮춰야 함');
      track = await pushTowardBank(page, touch, 6);
      const last = track[track.length - 1];
      // 경비병에게 들키면 처음 자리로 돌아간다. 그때는 한 번만 다시 해 본다 (항아리 앞 멈춤과는 다른 일).
      if (last.knock && attempt === 0) { console.log('경비병에게 들켜 다시 시도 · 출발 ' + from.x.toFixed(2) + ',' + from.z.toFixed(2)); await page.waitForTimeout(2500); continue; }
      break;
    }
    const last = track[track.length - 1];
    console.log('지나간 길 (초 x,z): ' + track.map(p => p.t.toFixed(2) + ' ' + p.x.toFixed(2) + ',' + p.z.toFixed(2) + (p.knock ? ' 들킴' : '')).join(' / '));
    const closest = Math.min(...track.map(p => p.gap));
    let still = 0, longest = 0;
    for (let i = 1; i < track.length; i++) {
      const moved = Math.hypot(track[i].x - track[i - 1].x, track[i].z - track[i - 1].z) > 0.005;
      still = moved ? 0 : still + (track[i].t - track[i - 1].t);
      longest = Math.max(longest, still);
    }
    assert(!last.knock, '항아리 곁을 지나기 전에 경비병에게 들킴 · ' + JSON.stringify(last));
    assert(closest >= 0.7, '물항아리 안으로 들어감 · 가장 가까이 ' + closest.toFixed(2));
    assert(last.x > -0.85, '뱃사공 곁에서 강둑 쪽으로 6초를 밀어도 물항아리 앞에서 멈춤 · ' + last.x.toFixed(2) + ',' + last.z.toFixed(2) +
      ' (제자리 ' + longest.toFixed(1) + '초)');
    await photo('11~13세-항아리-지남');
    console.log('11~13세 · 뱃사공 곁에서 강둑 쪽으로 밀어 ' + last.t.toFixed(1) + '초에 물항아리 둘레를 따라 동쪽으로 돌아감 · 가장 가까이 ' + closest.toFixed(2) +
      ' · 가장 길게 선 때 ' + longest.toFixed(1) + '초');
    assert.deepEqual(errors, [], '브라우저 실행 오류');
    console.log('나일강 부두 물항아리 · 정면으로 밀어도 둘레를 따라 지나감 · no errors');
  } catch (error) {
    await photo('11~13세-실패').catch(() => {});
    throw error;
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
