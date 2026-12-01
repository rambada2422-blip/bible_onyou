// D03 · 겉옷 무늬를 왼쪽으로도 맞추기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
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

async function touchSwipePath(cdp, points) {
  for (let i = 0; i < points.length; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [points[i]]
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
  await openFieldStart(page, 'D03');

  const board = page.locator('.robe-board');
  await board.waitFor({ state: 'visible' });
  const piece = i => page.locator(`[data-robe-piece="${i}"]`);
  const dirLeft = page.locator('[data-robe-dir="-1"]');
  const dirRight = page.locator('[data-robe-dir="1"]');
  const compare = page.locator('.robe-compare');

  // 초기 배치: [0, 3, 2, 1] (1 / 4)
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 1]);
  assert.equal(await page.locator('.robe-count').textContent(), '1 / 4');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320x568 가로 넘침 발생: ${overflow}px`);
  const leftBox = await dirLeft.boundingBox();
  assert.ok(leftBox && leftBox.height >= 44, '방향 단추 높이는 44px 이상이어야 합니다');

  // 1) 손을 떼기 전 취소(왼쪽으로 밀었다가 시작 자리로 되돌아와 손을 뗌)
  const p3Box = await piece(3).boundingBox();
  const cx3 = p3Box.x + p3Box.width * 0.6;
  const cy3 = p3Box.y + p3Box.height * 0.5;
  await touchSwipePath(cdp, [
    { x: cx3, y: cy3 },
    { x: cx3 - 18, y: cy3 },
    { x: cx3 - 34, y: cy3 },
    { x: cx3 - 16, y: cy3 },
    { x: cx3 - 2, y: cy3 }
  ]);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 1]);
  assert.equal(await board.getAttribute('data-robe-last-action'), 'cancel');
  assert.equal(await page.locator('.robe-count').textContent(), '1 / 4');

  // 조각 밖으로 끌고 나가 취소
  const p2Box = await piece(2).boundingBox();
  await touchSwipePath(cdp, [
    { x: p2Box.x + p2Box.width * 0.5, y: p2Box.y + p2Box.height * 0.5 },
    { x: p2Box.x + p2Box.width * 0.2, y: p2Box.y + p2Box.height * 0.5 },
    { x: p2Box.x + p2Box.width * 0.2, y: p2Box.y - 40 }
  ]);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 1]);

  // 2) 한 칸만 어긋난 3번 조각(90도)을 왼쪽 손짓 한 번으로 0도에 맞춤 (다른 조각 불변)
  await touchSwipePath(cdp, [
    { x: cx3, y: cy3 },
    { x: cx3 - 15, y: cy3 },
    { x: cx3 - 34, y: cy3 }
  ]);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 0]);
  assert.equal(await board.getAttribute('data-robe-last-action'), 'ccw');
  assert.equal(await piece(3).getAttribute('data-robe-angle'), '0');
  assert.equal(await page.locator('.robe-count').textContent(), '2 / 4');

  // 3) 미완성 2번 조각(180도) 역회전(왼쪽 손짓) -> 90도(1)
  await touchSwipePath(cdp, [
    { x: p2Box.x + p2Box.width * 0.65, y: p2Box.y + p2Box.height * 0.5 },
    { x: p2Box.x + p2Box.width * 0.45, y: p2Box.y + p2Box.height * 0.5 },
    { x: p2Box.x + p2Box.width * 0.22, y: p2Box.y + p2Box.height * 0.5 }
  ]);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 1, 0]);
  assert.equal(await page.locator('.robe-count').textContent(), '2 / 4');

  // 4) 탭 대체 조작(왼쪽 90도 모드) + 완성 그림 잠깐 본 뒤 복귀 + 새로고침·재진입 복원
  await dirLeft.tap();
  assert.equal(await dirLeft.getAttribute('aria-pressed'), 'true');
  assert.equal(await dirRight.getAttribute('aria-pressed'), 'false');
  assert.ok((await piece(2).getAttribute('aria-label')).includes('왼쪽으로 돌리기'));

  await compare.tap();
  assert.equal(await page.locator('.robe-reference').isVisible(), true);
  assert.equal(await piece(2).isHidden(), true);
  await compare.tap();
  assert.equal(await piece(2).isVisible(), true);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 1, 0]);
  assert.equal(await dirLeft.getAttribute('aria-pressed'), 'true');

  await page.reload();
  await board.waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 1, 0]);
  assert.equal(await dirLeft.getAttribute('aria-pressed'), 'true');

  await page.locator('[data-action="home"]').click();
  await openFieldStart(page, 'D03');
  await board.waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 1, 0]);
  assert.equal(await dirLeft.getAttribute('aria-pressed'), 'true');

  // 5) 왼쪽 탭으로 2번 조각(1 -> 0), 오른쪽 손짓으로 1번 조각(3 -> 0) 완성 -> 물음·순서·일지·다음 장면(D04)
  await piece(2).tap();
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 0, 0]);
  assert.equal(await page.locator('.robe-count').textContent(), '3 / 4');

  const p1Box = await piece(1).boundingBox();
  await touchSwipePath(cdp, [
    { x: p1Box.x + p1Box.width * 0.25, y: p1Box.y + p1Box.height * 0.5 },
    { x: p1Box.x + p1Box.width * 0.50, y: p1Box.y + p1Box.height * 0.5 },
    { x: p1Box.x + p1Box.width * 0.78, y: p1Box.y + p1Box.height * 0.5 }
  ]);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 0, 0]);
  assert.equal(await page.locator('.robe-count').textContent(), '4 / 4');
  assert.equal(await page.locator('.robe-question h3').evaluate(el => document.activeElement === el), true);

  await page.locator('[data-choice="self-robe"]').tap();
  await page.locator('[data-d03-entry="gift"]').tap();
  await page.locator('[data-order-id="farewell"]').tap();
  await page.locator('[data-action="check-order"]').tap();
  await page.locator('[data-discovery="D03"]').waitFor({ state: 'visible' });

  await page.locator('[data-action="open-journal"]').tap();
  assert.equal(await page.locator('[data-journal-id]').count(), 1);
  assert.equal(await page.locator('[data-journal-id="D03"] .robe-keepsake').count(), 1);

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
  // 예전 9/9 일지 저장 + 글자 150% 확대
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

  const board = page.locator('.robe-board');
  await board.waitFor({ state: 'visible' });
  const piece = i => page.locator(`[data-robe-piece="${i}"]`);

  const overflow150 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow150 <= 1, `150% 글자 확대 가로 넘침 발생: ${overflow150}px`);

  // 키보드 ArrowLeft로 3번 조각(90도) 한 번에 맞춤 + 다른 조각 불변 확인
  await piece(3).focus();
  await piece(3).press('ArrowLeft');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 0]);

  // 미완성 1번 조각(270도)에서 ArrowLeft 역회전(3 -> 2) 후 ArrowRight 정회전(2 -> 3 -> 0)
  await piece(1).focus();
  await piece(1).press('ArrowLeft');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 2, 2, 0]);
  await piece(1).press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 3, 2, 0]);
  await piece(1).press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 2, 0]);

  // 완성 그림 잠깐 보기 -> 복귀(키보드 Enter)
  const compare = page.locator('.robe-compare');
  await compare.focus();
  await compare.press('Enter');
  assert.equal(await page.locator('.robe-reference').isVisible(), true);
  await compare.press('Enter');
  assert.equal(await piece(2).isVisible(), true);

  // 방향 단추를 왼쪽으로 바꾸고 Enter 두 번으로 2번 조각(180도 -> 90도 -> 0도) 완성
  await page.locator('[data-robe-dir="-1"]').focus();
  await page.locator('[data-robe-dir="-1"]').press('Enter');
  await piece(2).focus();
  await piece(2).press('Enter');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 1, 0]);
  await piece(2).press('Enter');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().robe.turns), [0, 0, 0, 0]);
  assert.equal(await page.locator('.robe-count').textContent(), '4 / 4');

  // 완료 후 물음 -> 순서 -> 발견 -> 다음 장면(D04 탁본) 진입 및 일지 9/9 보존
  await page.locator('[data-choice="self-robe"]').press('Enter');
  await page.locator('[data-d03-entry="gift"]').press('Enter');
  await page.locator('[data-order-id="farewell"]').press('Enter');
  await page.locator('[data-action="check-order"]').press('Enter');
  await page.locator('[data-discovery="D03"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="next-scene"]').press('Enter');
  await page.locator('.rub-panel[data-field="D04"]').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => Object.keys(window.BO_DAVID.debug.state().journal).length), 9);

  assert.deepEqual(errors, [], `키보드/예전저장/150% 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTouchScenario(browser);
    await runDesktopKeyboardLegacy150Scenario(browser);
    console.log('OBSERVE_ROBE_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
