// D07 · 내가 찍은 두 곳으로 돌아가기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }));

const htmlPath = path.resolve(process.argv[2] || path.join(__dirname, '../../../dist/david.html'));
const targetUrl = pathToFileURL(htmlPath).href;

async function openFieldStart(page, sceneId) {
  const start = page.locator(`[data-field-start="${sceneId}"]`);
  while (await start.locator('xpath=ancestor::details[not(@open)]').count()) {
    await start.locator('xpath=ancestor::details[not(@open)]').first().locator(':scope > summary').click();
  }
  await start.click();
}

async function readBoardCoords(board) {
  return board.evaluate(el => [
    parseFloat(el.style.getPropertyValue('--table-x')),
    parseFloat(el.style.getPropertyValue('--table-y'))
  ]);
}

async function runFreshTouchScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 360, height: 640 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  await openFieldStart(page, 'D07');

  const board = page.locator('.table-board');
  const revisit = page.locator('[data-table-revisit]');
  const swapBtn = page.locator('[data-table-action="swap"]');
  const clearBtn = page.locator('[data-table-action="clear-pair"]');
  const moveBtn = page.locator('[data-table-action="move"]');
  const takeBtn = page.locator('[data-table-action="take"]');

  await board.waitFor({ state: 'visible' });
  assert.equal(await revisit.isHidden(), true, '찍은 사진이 없을 때는 돌아가기 칸이 숨겨져야 합니다');

  // 1) 첫 사진(포도 그릇)을 중심에서 살짝 벗어난 실제 터치 위치로 촬영
  const box = await board.boundingBox();
  for (let step = 0; step <= 8; step++) {
    const x = box.x + box.width * (0.50 + 0.30 * step / 8);
    const y = box.y + box.height * (0.45 + 0.21 * step / 8);
    await cdp.send('Input.dispatchTouchEvent', {
      type: step === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x, y }]
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await takeBtn.tap();
  assert.equal(await page.locator('.table-count').textContent(), '1 / 3장');

  // 사진 1장일 때: 돌아가기 칸은 보이지만 번갈아 보기 비활성, 눌러도 수집 수 증가 없음
  await revisit.waitFor({ state: 'visible' });
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'need-more');
  assert.equal(await swapBtn.isDisabled(), true);
  await page.locator('[data-table-pick="grapes"]').tap();
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 1);

  // 2) 나머지 두 장(빵, 천) 촬영 -> 3 / 3장
  for (let i = 0; i < 2; i++) {
    await moveBtn.tap();
    await takeBtn.tap();
  }
  assert.equal(await page.locator('.table-count').textContent(), '3 / 3장');
  const shots = await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots);
  assert.equal(shots.length, 3);
  const grapesShot = shots.find(s => s.id === 'grapes');
  const breadShot = shots.find(s => s.id === 'bread');
  assert.ok(grapesShot && breadShot);

  // 360x640 터치 크기와 가로 넘침 확인
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `가로 넘침 발생: ${overflow}px`);
  const pickBox = await page.locator('[data-table-pick="grapes"]').boundingBox();
  const swapBox = await swapBtn.boundingBox();
  assert.ok(pickBox && pickBox.height >= 44, '사진 고르기 단추 높이는 44px 이상이어야 합니다');
  assert.ok(swapBox && swapBox.height >= 44, '번갈아 보기 단추 높이는 44px 이상이어야 합니다');

  // 3) 같은 장소를 두 번 고른 경우: 중복 쌍 없이 안내하고 번갈아 보기 비활성 유지
  await page.locator('[data-table-pick="grapes"]').tap();
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'pick-second');
  assert.deepEqual(await readBoardCoords(board), [grapesShot.x, grapesShot.y]);
  assert.equal(await page.locator('.table-ring').isVisible(), true, '재방문 중에는 완료 뒤에도 돋보기가 보여야 합니다');

  await page.locator('[data-table-pick="grapes"]').tap();
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'same');
  assert.equal(await revisit.getAttribute('data-revisit-pair'), 'grapes');
  assert.equal(await swapBtn.isDisabled(), true);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 3);

  // 4) 두 번째 다른 사진(둥근 빵) 선택 -> 두 자리를 번갈아 돌아가기
  await page.locator('[data-table-pick="bread"]').tap();
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'ready');
  assert.equal(await revisit.getAttribute('data-revisit-pair'), 'grapes,bread');
  assert.equal(await revisit.getAttribute('data-revisit-active'), 'bread');
  assert.deepEqual(await readBoardCoords(board), [breadShot.x, breadShot.y]);
  assert.equal(await swapBtn.isEnabled(), true);

  await swapBtn.tap();
  assert.equal(await revisit.getAttribute('data-revisit-active'), 'grapes');
  assert.deepEqual(await readBoardCoords(board), [grapesShot.x, grapesShot.y]);

  await swapBtn.tap();
  assert.equal(await revisit.getAttribute('data-revisit-active'), 'bread');
  assert.deepEqual(await readBoardCoords(board), [breadShot.x, breadShot.y]);
  // 재방문이 수집 수를 늘리지 않아야 함
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 3);
  assert.equal(await page.locator('.table-count').textContent(), '3 / 3장');

  // 5) 가로 회전 + 새로고침 + 홈 재진입 후 선택 쌍·현재 자리·돋보기 좌표 복원
  await page.setViewportSize({ width: 640, height: 360 });
  await page.reload();
  await revisit.waitFor({ state: 'visible' });
  assert.equal(await revisit.getAttribute('data-revisit-pair'), 'grapes,bread');
  assert.equal(await revisit.getAttribute('data-revisit-active'), 'bread');
  assert.deepEqual(await readBoardCoords(board), [breadShot.x, breadShot.y]);
  assert.equal(await page.locator('.table-ring').isVisible(), true);

  await page.locator('[data-action="home"]').click();
  await openFieldStart(page, 'D07');
  await revisit.waitFor({ state: 'visible' });
  assert.equal(await revisit.getAttribute('data-revisit-pair'), 'grapes,bread');
  await swapBtn.click();
  assert.equal(await revisit.getAttribute('data-revisit-active'), 'grapes');
  assert.deepEqual(await readBoardCoords(board), [grapesShot.x, grapesShot.y]);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 3);

  // 선택 비우기 동작 확인 후 정답 제출
  await clearBtn.click();
  assert.equal(await revisit.getAttribute('data-revisit-pair'), '');
  await page.locator('[data-choice="mephibosheth"]').click();
  await page.locator('[data-discovery="D07"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="open-journal"]').click();
  assert.equal(await page.locator('[data-journal-id]').count(), 1);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().journal.D07.tablePictures), shots);

  assert.deepEqual(errors, [], `터치 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runLegacyOnePhotoAndKeyboardScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 360, height: 640 },
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  // 예전 일지에 D07 사진이 한 장만 남아 있는 저장 구성
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    journal.D07.tablePictures = [{ id: 'bread', x: 21, y: 68 }];
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();

  // 1) 일지에서 1장짜리 예전 기록이 안전하게 열리고 안내가 표시됨
  await page.locator('[data-action="journal"]').focus();
  await page.locator('[data-action="journal"]').press('Enter');
  const keepsake = page.locator('[data-journal-id="D07"] .table-keepsake[data-table-partial="true"]');
  await keepsake.waitFor({ state: 'visible' });
  await keepsake.locator('summary').press('Enter');
  assert.ok((await keepsake.textContent()).includes('1장'));

  // 2) 키보드로 D07 재진입 -> 예전 일지의 1장 사진으로 돋보기 이동 가능, 번갈아 보기 비활성, 수집 수 0 유지
  await page.locator('[data-action="home"]').press('Enter');
  await page.locator('[data-scene="D07"]').focus();
  await page.locator('[data-scene="D07"]').press('Enter');
  await page.locator('[data-action="open-table"]').focus();
  await page.locator('[data-action="open-table"]').press('Enter');

  const board = page.locator('.table-board');
  const revisit = page.locator('[data-table-revisit]');
  const swapBtn = page.locator('[data-table-action="swap"]');
  await revisit.waitFor({ state: 'visible' });
  assert.equal(await revisit.getAttribute('data-revisit-source'), 'journal');
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'need-more');
  assert.equal(await swapBtn.isDisabled(), true);

  await page.locator('[data-table-pick="bread"]').focus();
  await page.locator('[data-table-pick="bread"]').press('Enter');
  assert.deepEqual(await readBoardCoords(board), [21, 68]);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 0);
  assert.equal(await page.locator('.table-count').textContent(), '0 / 3장');

  // 새로고침 후에도 0장 상태와 예전 일지 1장 안내가 안전하게 유지됨
  await page.reload();
  await revisit.waitFor({ state: 'visible' });
  assert.equal(await revisit.getAttribute('data-revisit-source'), 'journal');
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'need-more');
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 0);

  // 3) 키보드로 2장 촬영 뒤 두 사진 선택 & 키보드 번갈아 보기 (수집 수 2장 유지)
  await page.locator('[data-table-action="move"]').press('Enter');
  await page.locator('[data-table-action="take"]').press('Enter'); // bread (18, 67)
  await page.locator('[data-table-action="move"]').press('Enter');
  await board.focus();
  await board.press('ArrowRight'); // grapes (82, 65)
  await board.press('Enter'); // capture grapes
  assert.equal(await page.locator('.table-count').textContent(), '2 / 3장');
  assert.equal(await revisit.getAttribute('data-revisit-source'), 'current');

  const twoShots = await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots);
  assert.equal(twoShots.length, 2);

  await page.locator(`[data-table-pick="${twoShots[0].id}"]`).focus();
  await page.locator(`[data-table-pick="${twoShots[0].id}"]`).press('Enter');
  await page.locator(`[data-table-pick="${twoShots[1].id}"]`).focus();
  await page.locator(`[data-table-pick="${twoShots[1].id}"]`).press('Enter');
  assert.equal(await revisit.getAttribute('data-revisit-state'), 'ready');
  assert.deepEqual(await readBoardCoords(board), [twoShots[1].x, twoShots[1].y]);

  await swapBtn.focus();
  await swapBtn.press('Enter');
  assert.deepEqual(await readBoardCoords(board), [twoShots[0].x, twoShots[0].y]);
  await swapBtn.press('Space');
  assert.deepEqual(await readBoardCoords(board), [twoShots[1].x, twoShots[1].y]);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 2);

  // 4) 3장째 마저 채우고 완료 -> 기존 9/9 일지 중복 없음
  await page.locator('[data-table-action="move"]').press('Enter');
  await page.locator('[data-table-action="take"]').press('Enter');
  assert.equal(await page.locator('.table-count').textContent(), '3 / 3장');
  await page.locator('[data-choice="mephibosheth"]').press('Enter');
  await page.locator('[data-action="open-journal"]').press('Enter');
  assert.equal(await page.locator('[data-journal-id]').count(), 9);

  assert.deepEqual(errors, [], `예전 일지/키보드 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runFreshTouchScenario(browser);
    await runLegacyOnePhotoAndKeyboardScenario(browser);
    console.log('OBSERVE_TABLE_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
