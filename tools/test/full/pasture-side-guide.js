/* 크리스마스 최종판 (12-18, 고침 68) · 다섯째 재앙 '두 목장의 기록' 가축 현장: 수첩·물병·높은 전망·등불 창을 닫으면 갈 곳 쪽 길을 다시 보여 준다.
 * 11세 이상은 갈 곳 화살표('→　도르래' 등)가 단서를 본 뒤나 알림만 띄우는 동작 단추 뒤에만 몇 초 뜬다. 창을 닫으면 기다린
 * 시간이 0으로 돌아가 샤론도 오지 않는다. 개구리 현장 갈대 덧신(고침 64)·흙마당 작업대(고침 65)·작업장 바깥(고침 67)에서
 * 11세 이상 봇이 같은 창만 거듭 열었던 것과 같은 모양이 이 현장에도 있어 (휴의 수첩, 작업대의 가죽 물병, 숨은 길 높은 전망,
 * 등불로 읽는 수첩), 이제 이 창들을 닫으면 화살표가 6초 뜬다. 문구는 새로 쓰지 않았다.
 *   1. 11~13세 390×844 3D: 처음에는 화살표 없음 → 휴의 수첩 → '현장으로' → 화살표 → 작업대 곁 '물병' → 가죽 물병 창 →
 *      '현장으로' → 화살표 → 높은 전망 곁 '높이 보기' → '수첩에 표시하기' → 높은 전망 창 → '현장으로' → 화살표 →
 *      도르래까지 걸어 '도르래' → 도르래 창.
 *   2. 14~19세 360×740 3D (흙마당에서 등불을 만든 기록): 휴의 수첩 → '현장으로' → 화살표. 휴의 수첩 → '등불로 수첩 읽기' →
 *      밤에 읽는 수첩 → '현장으로' → 화살표.
 *   3. 8~10세 390×844 3D: 화살표는 처음부터 늘 떠 있고, 가죽 물병 창을 닫은 뒤 7초가 지나도 그대로다.
 *   모든 경우: 두 목장을 찍기 전에는 답(출 9:6 등)이 나오지 않는다. 페이지 오류 0.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'dist/check/pasture-side-guide');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const sites = { pulley: [-4.5, 2], egypt: [-6.6, -1.55], israel: [6.1, -1.55], bench: [1.6, 3.45], high: [0, -2.20], shepherd: [7.45, .15] };

// 조이스틱을 누른 채 목표 쪽으로 민다. 목표 곳의 동작 단추가 뜨면 손을 떼고 선 자리를 다시 본다 (quay-pastures.js와 같은 방식).
async function walk(page, cdp, site) {
  const [x, z] = sites[site];
  const field = page.locator('#pastureField');
  const box = await page.locator('#pastureStick').boundingBox();
  assert(box, '이동 조이스틱이 보여야 함');
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const limit = Math.min(box.width, box.height) * 0.4;
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const twoFrames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  let state, pressed = false;
  try {
    const deadline = Date.now() + 50000;
    while (Date.now() < deadline) {
      state = await field.evaluate(el => ({ ...el.dataset }));
      const dx = x - Number(state.x), dz = z - Number(state.z), distance = Math.hypot(dx, dz);
      if (state.near === site && distance < 0.65) {
        if (!pressed) return;
        await send('touchEnd', []);
        pressed = false;
        await twoFrames();
        continue;
      }
      if (!pressed) { await send('touchStart', [center]); pressed = true; }
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await twoFrames();
    }
    throw Error('이동 시간 초과: ' + site + ' ' + JSON.stringify(state));
  } finally {
    if (pressed) await send('touchEnd', []);
  }
}

async function play(browser, age, viewport) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, file, '?tier=' + ['young', 'middle', 'older'][age] + '&sound=off#pasture9');
  const cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(30000);
  const field = page.locator('#pastureField'), panel = page.locator('#pasturePanel');
  const hint = page.locator('#pastureHint'), act = page.locator('#pastureAct');
  const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 });
  const stage = name => page.waitForFunction(v => document.querySelector('#pastureField').dataset.stage === v, name);
  const saved = () => page.evaluate(i => JSON.parse(localStorage.getItem('onyou.two-pastures.v1.' + i)), age);
  const hintGone = () => page.waitForFunction(() => document.querySelector('#pastureHint').hidden, null, { timeout: 25000 });
  const hintShown = async (what) => {
    await page.waitForFunction(() => !document.querySelector('#pastureHint').hidden, null, { timeout: 3000 })
      .catch(() => { throw Error(what + ': 창을 닫아도 갈 곳 화살표가 뜨지 않음'); });
    return (await hint.innerText()).trim();
  };
  // 창 단추를 누르고 창이 닫힐 때까지 기다린다. 창의 'close' 사건이 #pastureField[data-panel]을 지운 뒤에야
  // 아래 동작 단추와 조이스틱이 다시 보인다 (그 전에는 visibility:hidden).
  const close = async (name) => {
    await panel.getByRole('button', { name, exact: true }).tap();
    await panel.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => !('panel' in document.querySelector('#pastureField').dataset));
  };
  const card = async (pattern) => {
    await panel.waitFor({ state: 'visible' });
    assert.match(await panel.innerText(), pattern);
  };
  // 두 목장을 찍기 전에는 답이 보이지 않아야 한다 (quay-pastures.js와 같은 낱말).
  const noAnswer = async () => {
    assert.doesNotMatch(await field.innerText(), /이스라엘 자손이 기르던 가축은 한 마리도|여호와가 이스라엘의 생축과|바로가 보내어 본즉|그래도 바로의 마음은 굳은 그대로였고|출 9:6([^0-9]|$)/);
  };
  const label = ['8~10세', '11~13세', '14~19세'][age];
  const TO_PULLEY = /^[→←↑↓]　도르래$/;
  try {
    if (age === 2) {
      // 흙마당에서 등불을 만든 기록. 가축 현장 수첩에 '등불로 수첩 읽기'가 생긴다.
      await page.evaluate(() => localStorage.setItem('onyou.dust-yard.v1.2',
        JSON.stringify({ started: true, completed: true, step: 'family', wick: true, lamp: true })));
    }
    await page.locator('#pastureOpen').tap();
    await stage('intro');
    await panel.locator('[data-pasture-next]').tap();
    await stage('pulley');
    assert.equal(await field.getAttribute('data-renderer'), '3d');
    if (age === 0) {
      // 8~10세는 처음부터 화살표가 떠 있고, 창을 닫은 뒤에도 그대로다.
      assert.match(await hintShown(label + ' 처음'), TO_PULLEY);
      await walk(page, cdp, 'bench');
      assert.equal(await act.innerText(), '물병');
      await act.tap();
      await card(/탐험대 장비[\s\S]*가죽 물병[\s\S]*물병 입구를 끈으로 단단히 묶었어요/);
      await close('현장으로');
      assert.match(await hintShown(label + ' 가죽 물병 창을 닫은 뒤'), TO_PULLEY);
      await page.waitForTimeout(7000);
      assert(!(await hint.isHidden()), label + ': 창을 닫고 7초 뒤에도 화살표가 그대로 있어야 함');
      await noAnswer();
      await shot('3-8-10세-물병-창-닫은-뒤');
    } else {
      await page.waitForTimeout(1500);
      assert(await hint.isHidden(), '11세 이상은 처음에 화살표가 없음');
      // 휴의 수첩 → 현장으로 → 화살표
      await page.locator('#pastureQuest').tap();
      await card(/휴의 수첩/);
      await noAnswer();
      await close('현장으로');
      assert.match(await hintShown(label + ' 휴의 수첩을 덮은 뒤'), /^→　도르래$/, '처음 자리에서 도르래는 오른쪽');
      await noAnswer();
      await shot(age + '-' + label.replace('~', '-') + '-수첩-덮은-뒤');
      await hintGone();
      if (age === 1) {
        // 작업대 곁 '물병' → 가죽 물병 창 → 현장으로 → 화살표
        await walk(page, cdp, 'bench');
        await hintGone();
        assert.equal(await act.innerText(), '물병');
        await act.tap();
        await card(/탐험대 장비[\s\S]*가죽 물병[\s\S]*물병 입구를 끈으로 단단히 묶었어요/);
        assert.equal((await saved()).bottle, true);
        await close('현장으로');
        assert.match(await hintShown(label + ' 가죽 물병 창을 닫은 뒤'), /^←　도르래$/, '작업대에서 도르래는 왼쪽');
        await noAnswer();
        await shot('1-11-13세-물병-창-닫은-뒤');
        await hintGone();
        // 높은 전망 곁 '높이 보기' → 수첩에 표시하기 → 높은 전망 창 → 현장으로 → 화살표
        await walk(page, cdp, 'high');
        await hintGone();
        assert.equal(await act.innerText(), '높이 보기');
        await act.tap();
        await stage('high');
        await page.locator('#pastureShutter').tap();
        await card(/숨은 길[\s\S]*높은 전망[\s\S]*두 목장이 한눈에 보이는 높은 자리/);
        assert.equal((await saved()).overlook, true);
        await close('현장으로');
        assert.match(await hintShown(label + ' 높은 전망 창을 닫은 뒤'), TO_PULLEY);
        await noAnswer();
        await shot('1-11-13세-높은-전망-닫은-뒤');
        // 화살표가 가리킨 도르래까지 가면 할 일이 이어진다.
        await walk(page, cdp, 'pulley');
        assert.equal(await act.innerText(), '도르래');
        await act.tap();
        await stage('hoist');
        await card(/도르래[\s\S]*상자 싣기/);
      } else {
        // 휴의 수첩 → 등불로 수첩 읽기 → 밤에 읽는 수첩 → 현장으로 → 화살표
        await page.locator('#pastureQuest').tap();
        await card(/휴의 수첩/);
        await panel.getByRole('button', { name: '등불로 수첩 읽기', exact: true }).tap();
        await card(/기름 등불[\s\S]*밤에 읽는 수첩/);
        await noAnswer();
        await close('현장으로');
        assert.match(await hintShown(label + ' 밤에 읽는 수첩을 닫은 뒤'), TO_PULLEY);
        await noAnswer();
        await shot('2-14-19세-등불-수첩-닫은-뒤');
      }
    }
    assert.deepEqual(errors, [], label + ' 페이지 오류');
    return label + ' ' + viewport.width + 'x' + viewport.height;
  } catch (error) {
    await shot(age + '-실패').catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    proxy,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  try {
    const done = [];
    done.push(await play(browser, 1, { width: 390, height: 844 }));
    done.push(await play(browser, 2, { width: 360, height: 740 }));
    done.push(await play(browser, 0, { width: 390, height: 844 }));
    console.log('ok: ' + done.join(' · '));
    console.log('다섯째 재앙 가축 현장: 수첩·물병·높은 전망·등불 수첩 창을 닫으면 갈 곳 화살표 6초 · 3건 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
