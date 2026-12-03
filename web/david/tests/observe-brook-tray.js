// D02 · 시냇가에서 찾은 돌 다섯의 관찰 쟁반 전용 오프라인 검사
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }));

const htmlPath = path.resolve(process.argv[2] || path.join(__dirname, '../../../dist/david.html'));
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;
const targetUrl = pathToFileURL(htmlPath).href;

async function runMobileTouchScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  await page.locator('[data-action="field-d02"], [data-action="quick-trial"]').first().tap();
  await page.locator('[data-brook-tray]').waitFor({ state: 'visible' });

  // 기존 가리개 사진도 한 장 찍어 함께 보존되는지 준비
  await page.locator('[data-brook-shade-step="20"]').tap();
  await page.locator('[data-brook-shade-step="20"]').tap();
  await page.locator('[data-action="d02-shutter"]').tap();
  await page.locator('[data-brook-move="right"]').tap();
  await page.locator('[data-action="d02-shutter"]').tap();
  await page.locator('[data-brook-pick="2"]').tap();

  // 1) 돌 5개 중 2개만 먼저 찾기
  const stoneIndices = await page.evaluate(() => {
    const st = window.BO_DAVID.debug.state();
    return st.brookSpots.map((c, i) => (c.startsWith('s') ? i : -1)).filter(i => i >= 0);
  });
  assert.equal(stoneIndices.length, 5);
  await page.locator(`[data-spot="${stoneIndices[0]}"]`).tap();
  await page.locator(`[data-spot="${stoneIndices[1]}"]`).tap();

  const foundTwo = await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.slice());
  assert.equal(foundTwo.length, 2, '두 개만 찾은 상태여야 합니다');
  const [sA, sB] = foundTwo;

  // 2) 찾은 두 돌을 쟁반에 한 개씩 가져오기
  await page.locator(`[data-tray-bring="${sA}"]`).tap();
  await page.locator(`[data-tray-bring="${sB}"]`).tap();
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-placed'), '2');
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-order'), `${sA},${sB},-,-,-`);

  // 3) 빈 칸(4번 칸)과 돌(0번 칸) 사이 맞바꾸기 -> [null, sB, null, null, sA]
  await page.locator('[data-tray-slot="0"]').tap();
  await page.locator('[data-tray-slot="4"]').tap();
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-order'), `-,${sB},-,-,${sA}`);

  // 4) 두 돌 사이(1번 칸과 4번 칸) 맞바꾸기 -> [null, sA, null, null, sB]
  await page.locator('[data-tray-slot="1"]').tap();
  await page.locator('[data-tray-slot="4"]').tap();
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-order'), `-,${sA},-,-,${sB}`);

  // 5) 두 돌 윤곽 겹쳐 보기
  await page.locator(`[data-tray-compare-pick="${sA}"]`).tap();
  await page.locator(`[data-tray-compare-pick="${sB}"]`).tap();
  await page.locator('[data-tray-overlap]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-tray-overlap]').getAttribute('data-tray-overlap'), `${sA},${sB}`);

  // 320px 가로 넘침 및 터치 크기 확인
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320px 가로 넘침 발생: ${overflow}px`);
  const slotBox = await page.locator('[data-tray-slot="1"]').boundingBox();
  assert.ok(slotBox && slotBox.height >= 44, '쟁반 칸 높이는 44px 이상이어야 합니다');

  if (shotDir) {
    fs.mkdirSync(shotDir, { recursive: true });
    await page.locator('[data-brook-tray]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, 'D02_다섯돌관찰쟁반.png') });
  }

  // 6) 두 개만 찾은 상태에서 새로고침 복원 (위치·겹치기·수집 수 2 보존)
  await page.reload();
  await page.locator('[data-brook-tray]').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.length), 2);
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-order'), `-,${sA},-,-,${sB}`);
  assert.equal(await page.locator('[data-tray-overlap]').getAttribute('data-tray-overlap'), `${sA},${sB}`);

  // 7) 3·4번째 돌 찾아 쟁반에 놓고 수첩에 배열 남기기 (다섯 번째 발견 전 수집 수 = 4)
  await page.locator(`[data-spot="${stoneIndices[2]}"]`).tap();
  await page.locator(`[data-spot="${stoneIndices[3]}"]`).tap();
  const foundFour = await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.slice());
  assert.equal(foundFour.length, 4);
  await page.locator(`[data-tray-bring="${foundFour[2]}"]`).tap();
  await page.locator(`[data-tray-bring="${foundFour[3]}"]`).tap();
  await page.locator('[data-tray-save]').tap();
  const savedOrder = await page.locator('[data-brook-tray]').getAttribute('data-tray-saved');
  assert.equal(savedOrder, `${foundFour[2]},${sA},${foundFour[3]},-,${sB}`);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.length), 4,
    '쟁반 조작과 저장이 다섯 번째 발견 전 수집 수를 늘리면 안 됩니다');

  // 8) 다섯 번째 돌 발견 -> 수집 수 5 + 삼상 17장 기록 + 기존 가리개 사진 + 자기 배열 보존 + D03 연결
  await page.locator(`[data-spot="${stoneIndices[4]}"]`).tap();
  await page.locator('[data-discovery="D02"]').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.length), 5);
  const discText = await page.locator('main').textContent();
  assert.ok(discText.includes('삼상 17'), '삼상 17장 기록이 보여야 합니다');
  await page.locator('[data-brook-kept="2"]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-brook-kept-tray]').getAttribute('data-brook-kept-tray'), savedOrder);

  // 다음 장면(D03) 연결 확인 후 일지에서도 자기 배열 보존 확인
  await page.locator('[data-action="next-scene"]').tap();
  await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D03');
  await page.locator('[data-action="journal"]').tap();
  assert.equal(
    await page.locator('[data-journal-id="D02"] [data-brook-kept-tray]').getAttribute('data-brook-kept-tray'),
    savedOrder
  );

  assert.deepEqual(errors, [], `모바일 터치 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runDesktopKeyboardLegacy150Scenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 1024, height: 768 },
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  // d02Tray가 없는 예전 저장 호환 + 글자 150% 확대
  await page.evaluate(() => {
    const journal = {
      D01: { id: 'D01', title: '양 떼를 지킨 들판', ref: '삼상 16:11', discovery: '막내 양치기 다윗' }
    };
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });

  await page.locator('[data-action="field-d02"], [data-action="quick-trial"]').first().focus();
  await page.locator('[data-action="field-d02"], [data-action="quick-trial"]').first().press('Enter');
  await page.locator('[data-brook-tray]').waitFor({ state: 'visible' });

  const overflow150 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow150 <= 1, `150% 글자 확대 가로 넘침 발생: ${overflow150}px`);

  // 키보드로 첫 두 돌 찾아 쟁반에 놓고 ArrowRight/Enter로 빈 칸과 맞바꾸기
  const stoneIndices = await page.evaluate(() => {
    const st = window.BO_DAVID.debug.state();
    return st.brookSpots.map((c, i) => (c.startsWith('s') ? i : -1)).filter(i => i >= 0);
  });
  await page.locator(`[data-spot="${stoneIndices[0]}"]`).focus();
  await page.locator(`[data-spot="${stoneIndices[0]}"]`).press('Enter');
  await page.locator(`[data-spot="${stoneIndices[1]}"]`).focus();
  await page.locator(`[data-spot="${stoneIndices[1]}"]`).press('Enter');

  const [s1, s2] = await page.evaluate(() => window.BO_DAVID.debug.state().stonesFound.slice());
  await page.locator(`[data-tray-bring="${s1}"]`).focus();
  await page.locator(`[data-tray-bring="${s1}"]`).press('Enter');
  await page.locator(`[data-tray-bring="${s2}"]`).focus();
  await page.locator(`[data-tray-bring="${s2}"]`).press('Enter');

  await page.locator('[data-tray-slot="0"]').focus();
  await page.locator('[data-tray-slot="0"]').press('Enter');
  await page.locator('[data-tray-slot="0"]').press('ArrowRight');
  await page.locator('[data-tray-slot="1"]').press('ArrowRight');
  await page.locator('[data-tray-slot="2"]').press('Enter');
  assert.equal(await page.locator('[data-brook-tray]').getAttribute('data-tray-order'), `-,${s2},${s1},-,-`);

  assert.deepEqual(errors, [], `키보드/예전저장/150% 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTouchScenario(browser);
    await runDesktopKeyboardLegacy150Scenario(browser);
    console.log('OBSERVE_BROOK_TRAY_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
