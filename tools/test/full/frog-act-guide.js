/* 크리스마스 최종판 (12-18, 고침 63·64·65) · 둘째 재앙 '개구리가 들어온 집' 현장: 알림만 띄우는 동작 단추도 그릇 쪽 길을 다시 보여 준다.
 * 고침 65: 휴의 수첩 창을 덮어도 그릇 쪽 화살표가 6초 뜬다 (아이 흉내 63·64판에서 봇이 수첩만 세 번 열고 샤론을 기다림).
 * 아이 흉내 61판 (11~13세)에서 찾음: 11세 이상은 그릇 쪽 길 화살표('→　◒')가 단서를 본 뒤 몇 초만 뜬다.
 * 그 사이 빵 굽는 사람 곁에 서면 금빛 동작 단추가 '살피기'가 되는데, 누르면 할 일 글만 다시 뜨고 화살표는 켜지지 않아
 * 봇이 '살피기'만 일곱 번 누르다 '같은 화면 10번'으로 멈췄다. 장면의 빵 굽는 사람을 직접 짚으면 이미
 * '빵 굽는 사람이 있는 마당이에요. 그릇 쪽으로 가요.'와 함께 화살표가 9초 켜진다. 고친 뒤에는 동작 단추도 같다.
 * 아무 곳 곁도 아닐 때의 '관찰'과 그릇을 찍기 전 화덕 곁의 '관찰'도 빈 땅을 짚을 때처럼 화살표를 6초 켠다.
 * 문구는 새로 쓰지 않았다 (장면을 짚을 때 쓰던 글 그대로). 아래 알림 글은 낱말 가운데서 줄을 바꾸지 않는다
 * (390 폭에서 '그릇 쪽으로 가요.'의 '요.'만 다음 줄로 떨어지던 것).
 *   1. 11~13세 390×844 3D: 처음에는 화살표 없음 → '관찰' → 화살표와 할 일 글 → 화살표가 사라진 뒤 빵 굽는 사람 곁으로
 *      → '살피기' → 화살표('→　◒')와 '그릇 쪽으로 가요' → 그대로 그릇까지 걸어 '들여다보기' → 관측틀이 열림.
 *   2. 14~19세 360×740 3D: 갈대 덧신 곁에서 화살표가 없을 때 '제작' → '숨은 길' 창 → '현장으로' → 화살표('→　◒')가
 *      다시 뜬다 (고침 64). 두 번째 '제작'도 같다. 덧신 기록(shoes)은 true.
 *      아이 흉내 62판 (14~19세)·63판 (11~13세)에서 찾음: 창을 닫으면 기다린 시간이 0으로 돌아가 샤론도 오지 않아,
 *      봇이 갈대 덧신 곁 '제작'만 아홉 번씩 눌렀다. 숨은 길 창은 운하 전망도 같은 함수를 쓴다.
 *      이어서 화덕 곁에서 화살표가 사라진 뒤 '관찰' (그릇을 찍기 전) → 화살표('↑　◒')와 할 일 글,
 *      창은 열리지 않고 화덕 기록(oven)은 그대로 false.
 *   3. 8~10세 390×844 3D: 화살표는 처음부터 늘 떠 있고, '살피기'를 눌러도 그대로 떠 있다 (글만 '그릇 쪽으로 가요').
 *   모든 경우: 정답 문구 (출 8:3 등)는 그릇을 찍기 전에는 나오지 않는다. 페이지 오류 0.
 * 휴대폰 실기기가 아닌 Chromium(SwiftShader) 모의 화면이다. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { openOfflineBundle, proxy } = require('../game-server');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'dist/check/frog-act-guide');
const file = path.resolve(process.argv[3] || 'dist/river-quay.html');
const places = { bowl: [5.4, -1.5], house: [1.4, 1.5], oven: [6.8, 1.7], wick: [-2.6, 3.4] };
const SEARCH = '빵 굽는 마당에서 반죽 그릇 들여다보기';
const HOUSE = '빵 굽는 사람이 있는 마당이에요. 그릇 쪽으로 가요.';

// 조이스틱을 누른 채 목표 쪽으로 민다. 목표 곳의 동작 단추가 뜨면 손을 뗀다 (quay-frogs.js와 같은 방식).
async function walk(page, cdp, site) {
  const [x, z] = places[site];
  const field = page.locator('#frogField');
  const box = await page.locator('#frogStick').boundingBox();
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
  const page = await openOfflineBundle(context, file), cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(12000);
  const field = page.locator('#frogField'), panel = page.locator('#frogPanel');
  const hint = page.locator('#frogHint'), note = page.locator('#frogNote'), act = page.locator('#frogAct');
  const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 82 });
  const stage = goal => page.waitForFunction(s => document.querySelector('#frogField').dataset.stage === s, goal);
  const near = () => field.getAttribute('data-near');
  const saved = () => page.evaluate(i => JSON.parse(localStorage.getItem('onyou.frog-court.v2.' + i)), age);
  const hintGone = () => page.waitForFunction(() => document.querySelector('#frogHint').hidden, null, { timeout: 25000 });
  const hintShown = async (what) => {
    await page.waitForFunction(() => !document.querySelector('#frogHint').hidden, null, { timeout: 3000 })
      .catch(() => { throw Error(what + ': 동작 단추를 눌러도 그릇 쪽 화살표가 뜨지 않음'); });
    return (await hint.innerText()).trim();
  };
  // 아래 알림 글의 낱말이 두 줄로 갈리지 않는다 (글자마다 화면 줄을 재어 본다).
  const wordsWhole = async (what) => {
    const r = await page.evaluate(() => {
      const el = document.querySelector('#frogNote'), node = el.firstChild, text = node.textContent;
      const range = document.createRange(), tops = [];
      for (let i = 0; i < text.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1);
        const rect = range.getClientRects()[0]; tops.push(rect ? Math.round(rect.top) : null);
      }
      let i = 0; const broken = [];
      for (const word of text.split(' ')) {
        const t = tops.slice(i, i + word.length).filter(v => v !== null);
        if (new Set(t).size > 1) broken.push(word);
        i += word.length + 1;
      }
      return { lines: new Set(tops.filter(v => v !== null)).size, broken };
    });
    assert.deepEqual(r.broken, [], what + ': 알림 글 낱말이 두 줄로 갈림');
    return r.lines;
  };
  async function noAnswer() {
    assert.doesNotMatch(await field.innerText(), /출\s*8:3\b|떡반죽 그릇에 들어갈찌며|그릇 안에 개구리가 있어요|개구리가 화덕과 반죽 그릇에까지/);
  }
  const label = ['8~10세', '11~13세', '14~19세'][age];
  try {
    await page.locator('#age' + age).tap();
    await page.locator('#frogsOpen').tap();
    assert.match(await panel.innerText(), /운하에서 빵 굽는 마당까지 개구리 소리가 이어져요/);
    await panel.locator('[data-frog-next]').tap();
    await stage('search');
    assert.equal(await field.getAttribute('data-renderer'), '3d');
    if (age === 0) {
      // 8~10세는 처음부터 화살표가 떠 있고, '살피기' 뒤에도 그대로다.
      assert.match(await hintShown(label + ' 처음'), /◒/);
      await walk(page, cdp, 'house');
      assert.equal(await act.innerText(), '살피기');
      await act.tap();
      await page.waitForFunction(t => document.querySelector('#frogNote').textContent === t, HOUSE);
      await wordsWhole(label + ' 살피기 뒤');
      assert.match(await hintShown(label + ' 살피기 뒤'), /^→　◒$/);
      assert(!await panel.isVisible(), '살피기는 창을 열지 않음');
      await noAnswer();
      await shot('3-8-10세-살피기-뒤');
    } else if (age === 1) {
      assert(await hint.isHidden(), '11세 이상은 처음에 화살표가 없음');
      // 휴의 수첩을 덮으면 그릇 쪽 화살표가 6초 뜬다 (고침 65, 흙마당 수첩과 같다).
      await page.locator('#frogQuest').tap();
      await panel.waitFor({ state: 'visible' });
      assert.match(await panel.innerText(), /휴의 수첩[\s\S]*빵 굽는 마당에서 반죽 그릇 들여다보기/);
      await panel.getByRole('button', { name: '현장으로' }).tap();
      await panel.waitFor({ state: 'hidden' });
      assert.match(await hintShown(label + ' 휴의 수첩을 덮은 뒤'), /^→　◒$/, '처음 자리에서 그릇은 오른쪽');
      await noAnswer();
      await hintGone();
      assert.equal(await near(), '');
      assert.equal(await act.innerText(), '관찰');
      await act.tap();
      assert.match(await hintShown(label + " 빈 곳 '관찰'"), /^→　◒$/);
      assert.equal(await note.textContent(), SEARCH);
      assert(!await panel.isVisible());
      await walk(page, cdp, 'house');
      await hintGone();
      assert.equal(await near(), 'house');
      assert.equal(await act.innerText(), '살피기');
      await shot('1-11-13세-살피기-전');
      await act.tap();
      const arrow = await hintShown(label + " 빵 굽는 사람 곁 '살피기'");
      assert.match(arrow, /^→　◒$/, '빵 굽는 사람 곁에서 그릇은 오른쪽');
      assert.equal(await note.textContent(), HOUSE);
      await wordsWhole(label + ' 살피기 뒤');
      assert(!await panel.isVisible(), '살피기는 창을 열지 않음');
      await noAnswer();
      await shot('1-11-13세-살피기-뒤');
      // 화살표를 따라 그릇까지 가면 평소처럼 들여다보기 → 관측틀.
      await walk(page, cdp, 'bowl');
      assert.equal(await act.innerText(), '들여다보기');
      await act.tap();
      await stage('photo');
      assert(await page.locator('#frogShutter').isVisible(), '그릇 관측틀이 열림');
    } else {
      // 갈대 덧신: 숨은 길 창을 닫으면 그릇 쪽 화살표가 다시 뜬다 (고침 64). 두 번 눌러도 같다.
      await walk(page, cdp, 'wick');
      for (const round of [1, 2]) {
        await hintGone();
        assert.equal(await near(), 'wick');
        assert.equal(await act.innerText(), '제작');
        if (round === 1) await shot('2-14-19세-갈대-덧신-제작-전');
        await act.tap();
        await panel.waitFor({ state: 'visible' });
        assert.match(await panel.innerText(), /숨은 길[\s\S]*갈대 덧신[\s\S]*젖은 나무 발판에서도 미끄러지지 않아요/);
        await panel.getByRole('button', { name: '현장으로' }).tap();
        await panel.waitFor({ state: 'hidden' });
        const arrow = await hintShown(label + " 갈대 덧신 '제작' 창을 닫은 뒤 (" + round + '번째)');
        assert.match(arrow, /^→　◒$/, '갈대 덧신 곁에서 그릇은 오른쪽');
        await stage('search');
        assert.equal((await saved())?.shoes, true, '덧신 기록');
        await noAnswer();
        if (round === 1) await shot('2-14-19세-갈대-덧신-창-닫은-뒤');
      }
      await walk(page, cdp, 'oven');
      await hintGone();
      assert.equal(await near(), 'oven');
      assert.equal(await act.innerText(), '관찰');
      await act.tap();
      assert.match(await hintShown(label + " 화덕 곁 '관찰'"), /^↑　◒$/, '화덕 곁에서 그릇은 위쪽');
      assert.equal(await note.textContent(), SEARCH);
      assert(!await panel.isVisible(), '그릇을 찍기 전 화덕은 창을 열지 않음');
      assert.equal((await saved())?.oven ?? false, false, '화덕 기록은 그대로');
      await noAnswer();
      await shot('2-14-19세-화덕-관찰-뒤');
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
  // 전체 점검은 끝 표식 'no errors'가 있어야 합격으로 센다 (12-18 faaa7fa3 전체 점검에서 이 줄이 없어 ❌로 셈). 페이지 오류는 경우마다 위에서 확인한다.
  console.log('frog act guide ok · 세 나이 · no errors');
})().catch(error => { console.error(error); process.exit(1); });
