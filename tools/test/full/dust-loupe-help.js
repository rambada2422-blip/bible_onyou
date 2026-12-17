// 크리스마스 최종판 (12-17) · 셋째 재앙 흙마당 확대경: 이를 못 찾은 아이를 위한 도움 (아이 흉내 5판에서 찾음).
// 이는 땅 위 아주 작은 점(8~11px)이고, 4배 확대경 안에는 확대경 가운데에서 약 25px 안에 있을 때만 보인다.
// 글을 건너뛰고 아무 데나 누르는 아이는 '더 가까이 들여다봐요'만 되풀이해 보았다 (51번, 누를 때마다 기다림 도움도 미뤄짐).
// 이제 확대경 안에 이가 없을 때 세 번 헛짚으면 확대경이 이가 맴도는 자리로 0.8초 동안 미끄러져 가고 2배로 바뀐다.
// 두 번까지는 그대로다. 이가 확대경 안에 보이는 동안 헛짚은 것은 세지 않는다. 새 문구 없음.
// 모든 조작은 화면 터치로 한다. 걷기 도우미는 quay-dust.js와 같다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const output = path.resolve(process.argv[2] || 'dist/check/dust-loupe-help');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');

async function walk(page, cdp, x, z, site) {
  const field = page.locator('#dustField');
  const box = await page.locator('#dustStick').boundingBox();
  assert(box, '이동 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [center]);
  let state;
  try {
    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (site ? state.near === site && distance < 0.8 : distance < 0.4) return;
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + (site || [x, z]) + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const p = await openOfflineBundle(context, file, '?tier=young&sound=off#frogs');
  const cdp = await context.newCDPSession(p);
  p.setDefaultTimeout(16000);
  const tap = id => p.locator('#' + id).tap();
  const panel = p.locator('#dustPanel');
  const stage = s => p.waitForFunction(v => document.querySelector('#dustField').dataset.stage === v, s);
  const loupe = () => p.locator('#dustLoupe').evaluate(el => ({
    lens: [Number(el.dataset.loupeX), Number(el.dataset.loupeY)], target: [Number(el.dataset.targetX), Number(el.dataset.targetY)],
    visible: el.dataset.targetVisible === 'true', locked: el.dataset.locked === 'true'
  }));
  const power = () => p.locator('.dust-optics button[aria-pressed="true"]').innerText();
  const photo = name => p.screenshot({ path: path.join(output, name + '.jpg'), quality: 84 });
  const lines = [];
  try {
    // 둘째 재앙을 마친 8~10세 기록으로 셋째 재앙에 들어간다 (quay-dust.js와 같은 길).
    await p.evaluate(() => localStorage.setItem('onyou.frog-court.v2.0', JSON.stringify({ started: true, completed: true, step: 'family', photos: {} })));
    await tap('frogsOpen');
    await tap('dustContinue');
    await panel.locator('[data-dust-next]').tap();
    await stage('search');
    await walk(p, cdp, 0, -0.8, 'soil');
    await tap('dustAct');
    await stage('lens');
    await p.locator('#dustLoupe').waitFor();
    await p.waitForFunction(() => document.querySelector('#dustLoupe').dataset.loupeX);

    // 처음 확대경 자리에는 이가 보이지 않는다 (아이는 끌어서 찾아야 한다).
    const start = await loupe();
    assert.equal(start.visible, false, '처음 확대경 안에는 이가 보이지 않는다 ' + JSON.stringify(start));
    assert.equal(await power(), '4배');
    // 아이처럼 확대경 가운데를 누른다 (이가 없으니 헛짚음). 두 번까지는 아무것도 움직이지 않는다.
    for (let i = 1; i <= 2; i++) {
      await p.touchscreen.tap(start.lens[0], start.lens[1]);
      await p.waitForTimeout(1200);
      const now = await loupe();
      assert.deepEqual(now.lens, start.lens, i + '번 헛짚은 뒤 확대경은 그대로 ' + JSON.stringify(now));
      assert.equal(now.locked, false);
    }
    assert.match(await p.locator('#dustCue').innerText(), /더 가까이 들여다봐요/);
    await photo('1-두번-헛짚음');
    // 세 번째 헛짚으면 확대경이 이가 맴도는 자리로 미끄러져 가고 2배로 바뀐다.
    await p.touchscreen.tap(start.lens[0], start.lens[1]);
    await p.waitForFunction(() => {
      const d = document.querySelector('#dustLoupe').dataset;
      return d.targetVisible === 'true' && document.querySelector('.dust-optics button[aria-pressed="true"]')?.textContent === '2배';
    }, null, { timeout: 6000 });
    const moved = await loupe();
    const shift = Math.hypot(moved.lens[0] - start.lens[0], moved.lens[1] - start.lens[1]);
    assert(shift > 40, '확대경이 이 쪽으로 옮겨 갔다 ' + shift.toFixed(0) + 'px');
    // 2배 확대경 안에서 이는 계속 보인다 (1.5초 동안 매 화면).
    let seen = 0, frames = 0;
    const until = Date.now() + 1500;
    while (Date.now() < until) { frames++; if ((await loupe()).visible) seen++; await p.evaluate(() => new Promise(r => requestAnimationFrame(r))); }
    assert.equal(seen, frames, '옮긴 뒤 이가 확대경 안에 계속 보인다 ' + seen + '/' + frames);
    await photo('2-세번째-뒤-확대경이-옮겨감');
    // 확대경 안의 이를 누르면 짚히고 사진을 찍을 수 있다 (기기가 바쁘면 이가 기어가므로 다시 짚는다).
    for (let i = 0; i < 6 && !(await loupe()).locked; i++) {
      const at = await loupe();
      await p.touchscreen.tap(at.target[0], at.target[1]);
    }
    assert((await loupe()).locked, '옮겨 간 확대경 안에서 이를 짚는다');
    assert(await p.locator('#dustShutter').isEnabled());
    await tap('dustShutter');
    await stage('found');
    lines.push('확대경: 처음엔 이가 안 보임(4배) → 헛짚음 2번까지 그대로 → 3번째에 ' + shift.toFixed(0) + 'px 옮겨 가고 2배, 1.5초 동안 ' + seen + '/' + frames + '화면 보임 → 이를 짚어 사진');

    assert.deepEqual(errors, []);
    for (const line of lines) console.log(line);
    console.log('흙마당 확대경 도움 · ' + lines.length + '건 · no errors');
  } catch (error) {
    await photo('실패').catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error('FAIL', error.stack || error); process.exit(1); });
