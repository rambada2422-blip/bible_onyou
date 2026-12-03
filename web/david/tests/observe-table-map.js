// D07 · 식탁 사진 한 장으로 원래 자리 찾기 전용 오프라인 검사
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), __dirname] }));

const htmlPath = path.resolve(process.argv[2] || path.join(__dirname, '../../../dist/david.html'));
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;
const targetUrl = pathToFileURL(htmlPath).href;

async function openFieldStart(page, sceneId) {
  const start = page.locator(`[data-field-start="${sceneId}"]`);
  while (await start.locator('xpath=ancestor::details[not(@open)]').count()) {
    await start.locator('xpath=ancestor::details[not(@open)]').first().locator(':scope > summary').click();
  }
  await start.click();
}

async function touchDragOn(cdp, locator, fromPct, toPct) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, '터치 대상 영역을 찾지 못했습니다');
  for (let step = 0; step <= 8; step++) {
    const px = fromPct[0] + (toPct[0] - fromPct[0]) * step / 8;
    const py = fromPct[1] + (toPct[1] - fromPct[1]) * step / 8;
    await cdp.send('Input.dispatchTouchEvent', {
      type: step === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x: box.x + box.width * px / 100, y: box.y + box.height * py / 100 }]
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function runMobileTouchScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 320, height: 568 },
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
  const takeBtn = page.locator('[data-table-action="take"]');
  const moveBtn = page.locator('[data-table-action="move"]');
  const mapPanel = page.locator('[data-table-map]');
  const mapStage = page.locator('[data-table-map-stage]');
  const mapBoard = page.locator('[data-table-map-board]');
  const mapConfirm = page.locator('[data-table-map-confirm]');
  const mapClose = page.locator('[data-table-map-close]');

  await board.waitFor({ state: 'visible' });
  assert.equal(await mapPanel.isHidden(), true, '찍은 사진이 없을 때는 원래 자리 찾기 칸이 숨겨져야 합니다');

  // 1) 가장자리에서 자른 둥근 빵(x≈8, y≈67)과 오른쪽 끝 부근 포도 그릇(x≈84, y≈65) 실제 터치 촬영
  await touchDragOn(cdp, board, [50, 47], [8, 67]);
  await takeBtn.tap();
  await touchDragOn(cdp, board, [8, 67], [84, 65]);
  await takeBtn.tap();
  // 세 번째 천(cloth)까지 담아 3/3 완료
  await moveBtn.tap();
  await takeBtn.tap();
  assert.equal(await page.locator('.table-count').textContent(), '3 / 3장');

  const shots = await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots);
  const breadShot = shots.find(s => s.id === 'bread');
  const grapesShot = shots.find(s => s.id === 'grapes');
  assert.ok(breadShot && breadShot.x <= 12, `가장자리 빵 촬영 좌표가 실제와 다릅니다: ${JSON.stringify(breadShot)}`);
  assert.ok(grapesShot && grapesShot.x >= 80, `포도 촬영 좌표가 실제와 다릅니다: ${JSON.stringify(grapesShot)}`);

  // 2) 첫 번째 사진(가장자리 둥근 빵) 건네기
  await mapPanel.waitFor({ state: 'visible' });
  await page.locator('[data-table-map-pick="bread"]').tap();
  await mapStage.waitFor({ state: 'visible' });

  assert.equal(await mapPanel.getAttribute('data-map-target'), 'bread');
  assert.equal(await mapPanel.getAttribute('data-map-target-coords'), `${breadShot.x},${breadShot.y}`);
  assert.equal(await mapPanel.getAttribute('data-map-result'), 'seeking');

  // 가로 넘침 및 터치 크기 확인
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320px 가로 넘침 발생: ${overflow}px`);
  const confirmBox = await mapConfirm.boundingBox();
  assert.ok(confirmBox && confirmBox.height >= 44, '확정 단추 높이는 44px 이상이어야 합니다');

  // 건네받은 사진과 내가 고른 자리의 CSS 좌표 확인
  const targetCss = await page.locator('[data-table-map-target]').evaluate(el => [
    el.style.getPropertyValue('--table-x'),
    el.style.getPropertyValue('--table-y')
  ]);
  assert.deepEqual(targetCss, [`${breadShot.x}%`, `${breadShot.y}%`]);

  // 3) 빗나간 자리에서 확정 -> miss 안내 확인
  await mapConfirm.tap();
  assert.equal(await mapPanel.getAttribute('data-map-result'), 'miss');
  assert.ok((await page.locator('[data-table-map-status]').textContent()).includes('어긋'));

  // 화면 사진 촬영 (비교 화면)
  if (shotDir) {
    fs.mkdirSync(shotDir, { recursive: true });
    await mapPanel.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, 'D07_식탁자리찾기.png') });
  }

  // 4) 빈 관찰 테두리를 실제 가장자리 빵 자리로 터치 드래그 -> 놓은 뒤 확정 -> hit
  await touchDragOn(cdp, mapBoard, [70, 26], [breadShot.x, breadShot.y]);
  const guessAfterDrag = await page.locator('[data-table-map-guess]').evaluate(el => [
    parseFloat(el.style.getPropertyValue('--table-x')),
    parseFloat(el.style.getPropertyValue('--table-y'))
  ]);
  assert.ok(Math.hypot(guessAfterDrag[0] - breadShot.x, guessAfterDrag[1] - breadShot.y) <= 8,
    `드래그 뒤 내가 고른 자리 좌표가 기대와 다릅니다: ${guessAfterDrag}`);

  await mapConfirm.tap();
  assert.equal(await mapPanel.getAttribute('data-map-result'), 'hit');

  // 5) 두 번째 서로 다른 사진(포도 그릇) 선택 -> 중간 이동 -> 새로고침·재입장 복원 -> 맞힘
  await page.locator('[data-table-map-pick="grapes"]').tap();
  assert.equal(await mapPanel.getAttribute('data-map-target'), 'grapes');
  assert.equal(await mapPanel.getAttribute('data-map-target-coords'), `${grapesShot.x},${grapesShot.y}`);
  await touchDragOn(cdp, mapBoard, [28, 26], [62, 52]);
  const midGuess = await mapPanel.getAttribute('data-map-guess');

  await page.reload();
  await mapStage.waitFor({ state: 'visible' });
  assert.equal(await mapPanel.getAttribute('data-map-target'), 'grapes');
  assert.equal(await mapPanel.getAttribute('data-map-target-coords'), `${grapesShot.x},${grapesShot.y}`);
  assert.equal(await mapPanel.getAttribute('data-map-guess'), midGuess);

  await page.locator('[data-action="home"]').click();
  await openFieldStart(page, 'D07');
  await mapStage.waitFor({ state: 'visible' });
  assert.equal(await mapPanel.getAttribute('data-map-target'), 'grapes');
  assert.equal(await mapPanel.getAttribute('data-map-guess'), midGuess);

  await touchDragOn(cdp, mapBoard, [62, 52], [grapesShot.x, grapesShot.y]);
  await mapConfirm.tap();
  assert.equal(await mapPanel.getAttribute('data-map-result'), 'hit');

  // 6) 맞힌 뒤 삼하 9장 기록으로 돌아가기 -> 정답 선택 -> 일지 보존
  await mapClose.tap();
  assert.equal(await mapStage.isHidden(), true);
  assert.equal(await page.locator('.table-question').isVisible(), true);
  await page.locator('[data-choice="mephibosheth"]').tap();
  await page.locator('[data-discovery="D07"]').waitFor({ state: 'visible' });
  const discText = await page.locator('[data-discovery="D07"]').textContent();
  assert.ok(discText.includes('삼하 9'), '삼하 9장 기록이 보여야 합니다');
  await page.locator('[data-action="open-journal"]').tap();
  assert.equal(await page.locator('[data-journal-id="D07"]').count(), 1);

  assert.deepEqual(errors, [], `모바일 터치 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runLegacyOnePhotoKeyboardAndFontScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 1024, height: 768 },
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  // 옛 일지 사진 1장(아래쪽 가장자리 줄무늬 천: x=58, y=92)만 있는 상태
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    journal.D07.tablePictures = [{ id: 'cloth', x: 58, y: 92 }];
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });

  await page.locator('[data-scene="D07"]').focus();
  await page.locator('[data-scene="D07"]').press('Enter');
  await page.locator('[data-action="open-table"]').focus();
  await page.locator('[data-action="open-table"]').press('Enter');

  const mapPanel = page.locator('[data-table-map]');
  const mapStage = page.locator('[data-table-map-stage]');
  const mapBoard = page.locator('[data-table-map-board]');
  await mapPanel.waitFor({ state: 'visible' });
  assert.equal(await mapPanel.getAttribute('data-map-source'), 'journal');

  // 옛 일지 1장으로 놀이 시작
  const clothPick = page.locator('[data-table-map-pick="cloth"]');
  await clothPick.focus();
  await clothPick.press('Enter');
  await mapStage.waitFor({ state: 'visible' });
  assert.equal(await mapPanel.getAttribute('data-map-target'), 'cloth');
  assert.equal(await mapPanel.getAttribute('data-map-target-coords'), '58,92');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `150% 글자 확대 시 가로 넘침 발생: ${overflow}px`);

  // 키보드 방향키로 (28, 26) -> (58, 92) 근처로 이동 후 Enter 확정
  await mapBoard.focus();
  for (let i = 0; i < 6; i++) await mapBoard.press('ArrowRight'); // 28 -> 58
  for (let i = 0; i < 13; i++) await mapBoard.press('ArrowDown'); // 26 -> 91
  await mapBoard.press('Enter');
  assert.equal(await mapPanel.getAttribute('data-map-result'), 'hit');
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().tableSearch.shots.length), 0,
    '옛 일지 1장 놀이로 현재 수집 수가 늘어나면 안 됩니다');

  assert.deepEqual(errors, [], `옛 일지/키보드 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTouchScenario(browser);
    await runLegacyOnePhotoKeyboardAndFontScenario(browser);
    console.log('OBSERVE_TABLE_MAP_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
