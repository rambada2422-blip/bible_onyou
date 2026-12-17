/* 크리스마스 최종판 (12-18, 고침 65) · 셋째 재앙 '티끌과 술객의 증언' 흙마당: 작업대·전망·수첩 창을 닫으면 흙 쪽 길을 다시 보여 준다.
 * 아이 흉내 65판 (11~13세)에서 찾음: 11세 이상은 흙 쪽 길 화살표('→ ⚲')가 '관찰'을 누른 뒤나 샤론의 단서 뒤에만 몇 초 뜬다.
 * 화살표를 따라 오른쪽으로 걷다 작업대 곁에 서면 금빛 동작 단추가 '살피기'가 되고, 누를 때마다 작업대 아래(실) →
 * '조립'(기름 등불) → 작업대('작업대에 돌려놓기') 창이 차례로 뜬다. 창을 닫아도 화살표는 켜지지 않았고, 창을 닫으면
 * 기다린 시간이 0으로 돌아가 샤론도 오지 않아, 봇이 약 63초 동안 작업대 창과 휴의 수첩만 되풀이해 열었다.
 * 개구리 현장 갈대 덧신(고침 64)처럼, 이제 작업대·우리 곁 전망·휴의 수첩·밤에 읽는 수첩 창을 닫으면 화살표가 6초 뜬다.
 * 문구는 새로 쓰지 않았다.
 *   1. 11~13세 390×844 3D: 처음에는 화살표 없음 → 작업대 곁으로 → '살피기' (작업대 아래) → '현장으로' → 화살표 →
 *      '조립' (기름 등불) → '현장으로' → 화살표 → '살피기' (작업대) → '작업대에 돌려놓기' → '계속' → 화살표 →
 *      흙마당까지 걸어 '확대경' → 확대경이 열림.
 *   2. 14~19세 360×740 3D: 휴의 수첩 → '현장으로' → 화살표. 우리 곁 전망 '관찰' → 숨은 길 창 → '현장으로' → 화살표,
 *      전망 기록 true. 작업대에서 등불을 만든 뒤 샤론의 가방 → '등불로 수첩 읽기' → '현장으로' → 화살표.
 *   3. 8~10세 390×844 3D: 화살표는 처음부터 늘 떠 있고, 작업대 창을 닫은 뒤에도 그대로다.
 *   모든 경우: 확대경으로 찾기 전에는 답('이가 움직여요', 출 8:17)이 나오지 않는다. 페이지 오류 0.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'dist/check/dust-bench-guide');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const places = { soil: [0, -0.8], bench: [-3, 2.5], pen: [-8, 3.5] };
const ARROW = /^[→↑] ⚲$/;

// 조이스틱을 누른 채 목표 쪽으로 민다. 목표 곳의 동작 단추가 뜨면 손을 뗀다 (dust-loupe-help.js와 같은 방식).
async function walk(page, cdp, site) {
  const [x, z] = places[site];
  const field = page.locator('#dustField');
  const box = await page.locator('#dustStick').boundingBox();
  assert(box, '조이스틱이 보여야 함');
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
      if (state.near === site && distance < 0.8) return;
      const reach = limit * Math.min(1, distance / 2.5);
      assert(distance > 0.025, '도착한 곳에 행동이 뜨지 않음: ' + JSON.stringify(state));
      await send('touchMove', [{ x: center.x + reach * dx / distance, y: center.y + reach * dz / distance }]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    throw Error('이동 시간 초과: ' + site + ' ' + JSON.stringify(state));
  } finally {
    await send('touchEnd', []);
  }
}

async function play(browser, age, viewport) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, offline: true });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const page = await openOfflineBundle(context, file, '?tier=' + ['young', 'middle', 'older'][age] + '&sound=off#frogs');
  const cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(12000);
  const field = page.locator('#dustField'), panel = page.locator('#dustPanel');
  const hint = page.locator('#dustHint'), act = page.locator('#dustAct');
  const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 });
  const stage = goal => page.waitForFunction(s => document.querySelector('#dustField').dataset.stage === s, goal);
  const near = () => field.getAttribute('data-near');
  const saved = () => page.evaluate(i => JSON.parse(localStorage.getItem('onyou.dust-yard.v1.' + i)), age);
  const hintGone = () => page.waitForFunction(() => document.querySelector('#dustHint').hidden, null, { timeout: 25000 });
  const hintShown = async (what) => {
    await page.waitForFunction(() => !document.querySelector('#dustHint').hidden, null, { timeout: 3000 })
      .catch(() => { throw Error(what + ': 창을 닫아도 흙 쪽 화살표가 뜨지 않음'); });
    return (await hint.innerText()).trim();
  };
  // 창 단추를 누르고 창이 닫힐 때까지 기다린다.
  const close = async (name) => {
    await panel.getByRole('button', { name, exact: true }).tap();
    await panel.waitFor({ state: 'hidden' });
    // 창의 'close' 사건이 #dustField[data-panel]을 지운 뒤에야 아래 동작 단추가 다시 보인다 (그 전에는 visibility:hidden).
    await page.waitForFunction(() => !('panel' in document.querySelector('#dustField').dataset));
  };
  const card = async (pattern) => {
    await panel.waitFor({ state: 'visible' });
    assert.match(await panel.innerText(), pattern);
  };
  async function noAnswer() {
    assert.doesNotMatch(await field.innerText(), /이가 움직여요|이로 변했어요|출\s*8:1[67]\b/);
  }
  const label = ['8~10세', '11~13세', '14~19세'][age];
  try {
    // 둘째 재앙을 마친 기록으로 셋째 재앙에 들어간다 (dust-loupe-help.js와 같은 길).
    await page.evaluate(i => localStorage.setItem('onyou.frog-court.v2.' + i,
      JSON.stringify({ started: true, completed: true, step: 'family', photos: {} })), age);
    await page.locator('#frogsOpen').tap();
    await page.locator('#dustContinue').tap();
    await panel.locator('[data-dust-next]').tap();
    await stage('search');
    assert.equal(await field.getAttribute('data-renderer'), '3d');
    if (age === 0) {
      // 8~10세는 처음부터 화살표가 떠 있고, 작업대 창을 닫은 뒤에도 그대로다.
      assert.match(await hintShown(label + ' 처음'), /⚲/);
      await walk(page, cdp, 'bench');
      assert.equal(await act.innerText(), '살피기');
      await act.tap();
      await card(/숨은 길[\s\S]*작업대 아래[\s\S]*심지로 쓸 실을 찾았어요/);
      await close('현장으로');
      assert.match(await hintShown(label + " 작업대 '살피기' 창을 닫은 뒤"), ARROW);
      await noAnswer();
      await shot('3-8-10세-작업대-창-닫은-뒤');
    } else if (age === 1) {
      assert(await hint.isHidden(), '11세 이상은 처음에 화살표가 없음');
      await walk(page, cdp, 'bench');
      assert(await hint.isHidden(), '걷기만 해서는 화살표가 켜지지 않음');
      assert.equal(await near(), 'bench');
      assert.equal(await act.innerText(), '살피기');
      await shot('1-11-13세-작업대-살피기-전');
      // 작업대 아래 (실) → 현장으로 → 화살표
      await act.tap();
      await card(/숨은 길[\s\S]*작업대 아래[\s\S]*심지로 쓸 실을 찾았어요/);
      await close('현장으로');
      assert.match(await hintShown(label + " 작업대 '살피기' (작업대 아래) 창을 닫은 뒤"), ARROW);
      assert.equal((await saved())?.wick, true, '실 기록');
      await noAnswer();
      await shot('1-11-13세-작업대-창-닫은-뒤');
      // 조립 (기름 등불) → 현장으로 → 화살표
      await hintGone();
      assert.equal(await act.innerText(), '조립');
      await act.tap();
      await card(/탐험대 장비[\s\S]*기름 등불[\s\S]*밤에 수첩을 읽을 때 쓸 수 있어요/);
      await close('현장으로');
      assert.match(await hintShown(label + " 작업대 '조립' (기름 등불) 창을 닫은 뒤"), ARROW);
      assert.equal((await saved())?.lamp, true, '등불 기록');
      // 작업대 → 작업대에 돌려놓기 → 계속 → 화살표
      await hintGone();
      assert.equal(await act.innerText(), '살피기');
      await act.tap();
      await card(/작업대[\s\S]*작업대에 돌려놓기/);
      await panel.getByRole('button', { name: '작업대에 돌려놓기', exact: true }).tap();
      await card(/등잔에서 심지를 빼고, 등잔과 실을 작업대에 돌려놓았어요/);
      await close('계속');
      assert.match(await hintShown(label + " '작업대에 돌려놓기' 창을 닫은 뒤"), ARROW);
      const kit = await saved();
      assert.deepEqual([kit?.wick, kit?.lamp, kit?.kitReturned], [false, false, true], '돌려놓은 기록');
      await stage('search');
      await noAnswer();
      // 화살표를 따라 흙마당까지 가면 평소처럼 확대경이 열린다.
      await walk(page, cdp, 'soil');
      assert.equal(await act.innerText(), '확대경');
      await act.tap();
      await stage('lens');
      assert(await page.locator('#dustLoupe').isVisible(), '확대경이 열림');
    } else {
      assert(await hint.isHidden(), '11세 이상은 처음에 화살표가 없음');
      // 휴의 수첩 → 현장으로 → 화살표
      await page.locator('#dustQuest').tap();
      await card(/휴의 수첩[\s\S]*땅의 티끌을 확대해서 살펴보기[\s\S]*확대경으로 찾아봐요/);
      await close('현장으로');
      assert.match(await hintShown(label + ' 휴의 수첩을 덮은 뒤'), /^→ ⚲$/, '처음 자리에서 흙마당은 오른쪽');
      await noAnswer();
      await shot('2-14-19세-수첩-덮은-뒤');
      // 우리 곁 전망 → 현장으로 → 화살표
      await hintGone();
      await walk(page, cdp, 'pen');
      assert.equal(await act.innerText(), '관찰');
      await act.tap();
      await card(/숨은 길[\s\S]*우리 곁 전망[\s\S]*목자와 염소가 함께 보이는 자리/);
      await close('현장으로');
      assert.match(await hintShown(label + " 우리 곁 전망 '관찰' 창을 닫은 뒤"), /^→ ⚲$/, '전망에서 흙마당은 오른쪽');
      assert.equal((await saved())?.overlook, true, '전망 기록');
      // 등불을 만든 뒤 샤론의 가방 → 등불로 수첩 읽기 → 현장으로 → 화살표
      await hintGone();
      await walk(page, cdp, 'bench');
      await hintGone();
      assert.equal(await act.innerText(), '살피기');
      await act.tap();
      await card(/작업대 아래/);
      await close('현장으로');
      assert.match(await hintShown(label + " 작업대 '살피기' 창을 닫은 뒤"), ARROW);
      await hintGone();
      assert.equal(await act.innerText(), '조립');
      await act.tap();
      await card(/기름 등불/);
      await close('현장으로');
      assert.match(await hintShown(label + " 작업대 '조립' 창을 닫은 뒤"), ARROW);
      await hintGone();
      await page.locator('#dustBag').tap();
      await card(/가방 속 샤론/);
      await panel.getByRole('button', { name: '등불로 수첩 읽기', exact: true }).tap();
      await card(/밤에 읽는 수첩[\s\S]*토기 등잔에 심지를 끼워/);
      await close('현장으로');
      assert.match(await hintShown(label + " 샤론의 가방 '등불로 수첩 읽기' 창을 닫은 뒤"), ARROW);
      await noAnswer();
      await shot('2-14-19세-등불-수첩-닫은-뒤');
    }
    assert.deepEqual(errors, [], label + ' 페이지 오류');
    console.log('ok ' + label + ' ' + viewport.width + 'x' + viewport.height);
  } finally {
    await context.close();
  }
}

(async () => {
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ proxy, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'] });
  try {
    await play(browser, 1, { width: 390, height: 844 });
    await play(browser, 2, { width: 360, height: 740 });
    await play(browser, 0, { width: 390, height: 844 });
  } finally {
    await browser.close();
  }
  // 전체 점검은 끝 표식 'no errors'가 있어야 합격으로 센다 (개구리 현장 시험과 같은 빠짐, 12-18). 페이지 오류는 경우마다 위에서 확인한다.
  console.log('dust bench guide ok · 세 나이 · no errors');
})().catch(error => { console.error(error); process.exit(1); });
