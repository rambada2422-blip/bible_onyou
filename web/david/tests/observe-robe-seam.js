// D03 · 겉옷 그림에서 이어지는 무늬 찾기(휴의 경계 관찰 창) 전용 오프라인 검사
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
  await openFieldStart(page, 'D03');

  const seamPanel = page.locator('[data-robe-seam]');
  const seamStage = page.locator('[data-robe-seam-stage]');
  const seamView = page.locator('[data-seam-view]');
  const rotLeft = page.locator('[data-seam-rotate="-1"]');
  const rotRight = page.locator('[data-seam-rotate="1"]');
  const closeBtn = page.locator('[data-seam-close]');
  const pick = i => page.locator(`[data-seam-pick="${i}"]`);

  await seamPanel.waitFor({ state: 'visible' });
  assert.equal(await seamStage.isHidden(), true);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 1]);

  // 1) 서로 붙지 않은 대각선 조각(0, 3) 선택 -> 안내 후 이웃 조각(1)으로 즉시 회복
  await pick(0).tap();
  await pick(3).tap();
  assert.equal(await seamPanel.getAttribute('data-seam-state'), 'non-adjacent');
  assert.equal(await seamStage.isHidden(), true);

  await pick(1).tap();
  await seamStage.waitFor({ state: 'visible' });
  assert.equal(await seamView.getAttribute('data-seam-axis'), 'vertical');
  assert.equal(await seamView.getAttribute('data-seam-pair'), '0,1');
  assert.equal(await seamView.getAttribute('data-seam-target'), '1');

  // 320px 가로 넘침 및 터치 크기 확인
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320px 가로 넘침 발생: ${overflow}px`);
  const rotBox = await rotLeft.boundingBox();
  assert.ok(rotBox && rotBox.height >= 44, '경계 회전 단추 높이는 44px 이상이어야 합니다');

  // 맞닿은 부분과 전체판의 실제 그림(background-image, background-position, transform) 일치 확인
  const artSync = await page.evaluate(() => {
    const boardFrag1 = getComputedStyle(document.querySelector('[data-robe-piece="1"] .robe-fragment'));
    const seamTile1 = getComputedStyle(document.querySelector('[data-seam-slot-pos="b"] .robe-seam-tile'));
    return {
      sameImg: boardFrag1.backgroundImage === seamTile1.backgroundImage,
      samePos: boardFrag1.backgroundPosition === seamTile1.backgroundPosition,
      sameTransform: boardFrag1.transform === seamTile1.transform
    };
  });
  assert.deepEqual(artSync, { sameImg: true, samePos: true, sameTransform: true });

  if (shotDir) {
    fs.mkdirSync(shotDir, { recursive: true });
    await seamPanel.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, 'D03_겉옷경계관찰.png') });
  }

  // 2) 양방향 회전 (왼쪽 -1 -> 새로고침 복원 -> 오른쪽 +1 두 번으로 맞춤)
  await rotLeft.tap(); // turns[1]: 3 -> 2
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 2, 2, 1]);
  assert.equal(await page.locator('[data-robe-piece="1"]').getAttribute('data-robe-turn'), '2');
  assert.equal(await page.locator('.robe-count').textContent(), '1 / 4');

  // 회전 직후 새로고침 -> 경계 창·조각 각도·점수 보존
  await page.reload();
  await seamStage.waitFor({ state: 'visible' });
  assert.equal(await seamView.getAttribute('data-seam-axis'), 'vertical');
  assert.equal(await seamView.getAttribute('data-seam-pair'), '0,1');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 2, 2, 1]);
  assert.equal(await page.locator('.robe-count').textContent(), '1 / 4');

  await rotRight.tap(); // 2 -> 3
  await rotRight.tap(); // 3 -> 0 (aligned!)
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 2, 1]);
  assert.equal(await seamPanel.getAttribute('data-seam-state'), 'aligned');
  assert.equal(await page.locator('.robe-count').textContent(), '2 / 4');

  // 3) 두 번째 경계 종류(가로 경계: 0, 2)로 전환 -> 전환 직후 새로고침 -> 회전 후 원래 판으로 돌아가기
  await pick(0).tap();
  await pick(2).tap();
  await seamStage.waitFor({ state: 'visible' });
  assert.equal(await seamView.getAttribute('data-seam-axis'), 'horizontal');
  assert.equal(await seamView.getAttribute('data-seam-pair'), '0,2');

  await page.reload();
  await seamStage.waitFor({ state: 'visible' });
  assert.equal(await seamView.getAttribute('data-seam-axis'), 'horizontal');
  assert.equal(await seamView.getAttribute('data-seam-pair'), '0,2');
  assert.equal(await page.locator('.robe-count').textContent(), '2 / 4');

  await rotLeft.tap(); // turns[2]: 2 -> 1
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 1, 1]);
  await closeBtn.tap();
  assert.equal(await seamStage.isHidden(), true);
  assert.equal(await page.locator('[data-robe-piece="2"]').getAttribute('data-robe-turn'), '1');

  assert.deepEqual(errors, [], `모바일 터치 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runDesktopKeyboard150Scenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 1024, height: 768 },
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });

  await page.locator('[data-scene="D03"]').focus();
  await page.locator('[data-scene="D03"]').press('Enter');
  await page.locator('[data-action="open-robe"]').focus();
  await page.locator('[data-action="open-robe"]').press('Enter');

  const seamView = page.locator('[data-seam-view]');
  const pick = i => page.locator(`[data-seam-pick="${i}"]`);

  // 키보드로 (2, 3) 세로 경계 열기
  await pick(2).focus();
  await pick(2).press('Enter');
  await pick(3).focus();
  await pick(3).press('Enter');
  await seamView.waitFor({ state: 'visible' });

  const overflow150 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow150 <= 1, `150% 글자 확대 가로 넘침 발생: ${overflow150}px`);

  // 방향키로 3번 조각(1 -> 0) 맞추고, 맞은편 2번 조각으로 전환해(2 -> 3 -> 0) 맞춤
  await seamView.focus();
  await seamView.press('ArrowLeft');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 0]);
  await page.locator('[data-seam-focus="a"]').focus();
  await page.locator('[data-seam-focus="a"]').press('Enter');
  await seamView.focus();
  await seamView.press('ArrowRight');
  await seamView.press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 0, 0]);

  // ESC로 원래 판 복귀 후 (1, 3) 가로 경계에서 마지막 1번 조각(3 -> 0) 완성 -> 물음·D04 연결
  await seamView.press('Escape');
  assert.equal(await page.locator('[data-robe-seam-stage]').isHidden(), true);

  await pick(1).focus();
  await pick(1).press('Enter');
  await pick(3).focus();
  await pick(3).press('Enter');
  await seamView.waitFor({ state: 'visible' });
  assert.equal(await seamView.getAttribute('data-seam-axis'), 'horizontal');
  await seamView.focus();
  await seamView.press('ArrowRight');
  assert.equal(await page.locator('.robe-count').textContent(), '4 / 4');
  assert.equal(await page.locator('[data-robe-seam]').isHidden(), true);

  await page.locator('[data-choice="self-robe"]').press('Enter');
  await page.locator('[data-d03-entry="gift"]').press('Enter');
  await page.locator('[data-order-id="farewell"]').press('Enter');
  await page.locator('[data-action="check-order"]').press('Enter');
  await page.locator('[data-discovery="D03"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="next-scene"]').press('Enter');
  await page.locator('.rub-panel[data-field="D04"]').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => Object.keys(window.BO_DAVID.debug.state().journal).length), 9);

  assert.deepEqual(errors, [], `키보드/150% 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTouchScenario(browser);
    await runDesktopKeyboard150Scenario(browser);
    console.log('OBSERVE_ROBE_SEAM_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
