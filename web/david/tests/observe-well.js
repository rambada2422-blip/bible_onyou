// D08 · 내 우물 길을 되짚어 보기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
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

async function touchTrace(cdp, locator, pointsFrac) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0);
  for (let i = 0; i < pointsFrac.length; i++) {
    const [fx, fy] = pointsFrac[i];
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x: box.x + box.width * fx, y: box.y + box.height * fy }]
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function runMobileTwoMapsScenario(browser) {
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
  await openFieldStart(page, 'D08');
  await page.locator('[data-field="D08"]').waitFor({ state: 'visible' });

  // 1) 지도 A: cave -> well -> path 순서로 수집
  for (const id of ['cave', 'well', 'path']) {
    await page.locator(`[data-well-pin="${id}"]`).tap();
  }
  await page.locator('[data-choice="well-water"]').tap();
  await page.locator('[data-action="open-journal"]').tap();

  const keepsake = page.locator('[data-journal-id="D08"] .well-keepsake[data-well-rewalk]');
  await keepsake.waitFor({ state: 'visible' });
  assert.equal(await keepsake.getAttribute('data-well-route'), 'cave,well,path');
  await keepsake.locator('summary').tap();

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320x568 가로 넘침 발생: ${overflow}px`);
  assert.ok((await keepsake.locator('[data-well-start="start"]').boundingBox()).height >= 44);
  assert.ok((await keepsake.locator('[data-well-step="next"]').boundingBox()).height >= 44);

  const card = keepsake.locator('[data-well-walk-card]');
  assert.equal(await keepsake.getAttribute('data-well-start-mode'), 'start');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  assert.ok((await card.textContent()).includes('삼하 23:13–16'));

  // 한 지점 앞으로 -> 중간 위치(well)에서 새로고침 복원 확인
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-step-index'), '1');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');
  assert.ok((await card.textContent()).includes('삼하 23:15'));

  await page.reload();
  await keepsake.waitFor({ state: 'visible' });
  assert.equal(await keepsake.evaluate(el => el.open), true, '중간 위치 새로고침 뒤 펼침 상태가 복원되어야 합니다');
  assert.equal(await keepsake.getAttribute('data-well-step-index'), '1');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');

  // 손가락으로 지도 위를 따라가 path(51%, 53%)로 이동
  await touchTrace(cdp, keepsake.locator('[data-well-walk-board]'), [
    [0.24, 0.40],
    [0.36, 0.42],
    [0.51, 0.44]
  ]);
  assert.equal(await keepsake.getAttribute('data-well-current'), 'path');
  assert.ok((await card.textContent()).includes('삼하 23:16'));

  // 출발점을 끝(3→1)으로 바꿔 역순 왕복 확인: path -> well -> cave -> well
  await keepsake.locator('[data-well-start="end"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-start-mode'), 'end');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'path');
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  await keepsake.locator('[data-well-step="prev"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');

  // 다시 보기로 수집 수·일지 수가 늘지 않음
  assert.equal(await page.locator('[data-journal-id]').count(), 1);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().journal.D08.wellPictures), ['cave', 'well', 'path']);

  // 2) 지도 B: path -> cave -> well 다른 순서로 다시 수집 + 다음 장면(D09) 확인
  await page.locator('[data-reopen="D08"]').tap();
  await page.locator('[data-action="open-well"]').tap();
  for (const id of ['path', 'cave', 'well']) {
    await page.locator(`[data-well-pin="${id}"]`).tap();
  }
  await page.locator('[data-choice="well-water"]').tap();
  await page.locator('[data-action="open-journal"]').tap();

  await keepsake.waitFor({ state: 'visible' });
  assert.equal(await keepsake.getAttribute('data-well-route'), 'path,cave,well');
  await keepsake.locator('summary').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'path');
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');

  // 끝에서 출발하면 well -> cave -> path
  await keepsake.locator('[data-well-start="end"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');
  await keepsake.locator('[data-well-step="next"]').tap();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  assert.equal(await page.locator('[data-journal-id]').count(), 1);

  assert.deepEqual(errors, [], `모바일 두 지도 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runDesktopLegacyAndKeyboard150Scenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 1024, height: 768 },
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  // 방문 순서가 없는 옛 기록(확인된 2곳만 있음: well, cave) + 9/9 일지 + 글자 150%
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    journal.D08.wellPictures = { well: true, cave: true };
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });

  // 1) 종료 일지에서 방문 순서 없는 옛 기록 열기 -> 확인된 2곳만 표시, 가짜 경로선 없음, 수집 수 불변
  await page.locator('[data-action="journal"]').focus();
  await page.locator('[data-action="journal"]').press('Enter');
  const legacyBox = page.locator('[data-journal-id="D08"] .well-keepsake[data-well-legacy="unordered"]');
  await legacyBox.waitFor({ state: 'visible' });
  assert.equal(await legacyBox.getAttribute('data-well-confirmed-count'), '2');
  await legacyBox.locator('summary').press('Enter');

  const overflow150 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow150 <= 1, `150% 글자 확대 가로 넘침 발생: ${overflow150}px`);
  assert.equal(await legacyBox.locator('[data-well-confirmed="well"]').count(), 1);
  assert.equal(await legacyBox.locator('[data-well-confirmed="cave"]').count(), 1);
  assert.equal(await legacyBox.locator('[data-well-confirmed="path"]').count(), 0, '미확인 지점(path)은 표시되지 않아야 합니다');
  assert.equal(await legacyBox.locator('.trail-ink').count(), 0, '순서 없는 옛 기록에는 방문 선을 임의로 그리지 않아야 합니다');

  await legacyBox.locator('[data-well-confirmed="cave"]').focus();
  await legacyBox.locator('[data-well-confirmed="cave"]').press('Enter');
  assert.equal(await legacyBox.locator('[data-well-walk-card]').getAttribute('data-well-current-stop'), 'cave');
  assert.ok((await legacyBox.locator('[data-well-walk-card]').textContent()).includes('삼하 23:13–16'));
  assert.equal(await page.locator('[data-journal-id]').count(), 9);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().journal.D08.wellPictures), { well: true, cave: true });

  // 2) 옛 기록에서 D08 재진입 -> 순서 없음 안내 확인, 수집 수 0 유지 -> 키보드로 새 길 수집 및 다음 장면(D09) 확인
  await page.locator('[data-reopen="D08"]').focus();
  await page.locator('[data-reopen="D08"]').press('Enter');
  await page.locator('[data-action="open-well"]').focus();
  await page.locator('[data-action="open-well"]').press('Enter');
  await page.locator('[data-well-legacy-notice="true"]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.table-count').textContent(), '0 / 3곳');

  for (const id of ['well', 'cave', 'path']) {
    await page.locator(`[data-well-pin="${id}"]`).focus();
    await page.locator(`[data-well-pin="${id}"]`).press('Enter');
  }
  await page.locator('[data-choice="well-water"]').press('Enter');
  await page.locator('[data-discovery="D08"]').waitFor({ state: 'visible' });

  // 일지에서 키보드(방향키·Home·End)로 왕복 + 중간 새로고침 복원
  await page.locator('[data-action="open-journal"]').press('Enter');
  const keepsake = page.locator('[data-journal-id="D08"] .well-keepsake[data-well-rewalk]');
  await keepsake.locator('summary').press('Enter');
  const walkBoard = keepsake.locator('[data-well-walk-board]');
  await walkBoard.focus();
  assert.equal(await keepsake.getAttribute('data-well-current'), 'well');
  await walkBoard.press('ArrowRight');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  await walkBoard.press('End');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'path');
  await walkBoard.press('ArrowLeft');
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');

  await page.reload();
  await keepsake.waitFor({ state: 'visible' });
  assert.equal(await keepsake.evaluate(el => el.open), true);
  assert.equal(await keepsake.getAttribute('data-well-current'), 'cave');
  assert.equal(await page.locator('[data-journal-id]').count(), 9);

  // 다음 장면(D09 성전 예물 빛수첩) 진입 확인
  await page.locator('[data-reopen="D08"]').press('Enter');
  await page.locator('[data-choice="well-water"]').press('Enter');
  await page.locator('[data-action="next-scene"]').press('Enter');
  await page.locator('.gifts-panel[data-field="D09"]').waitFor({ state: 'visible' });

  assert.deepEqual(errors, [], `키보드/옛기록/150% 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTwoMapsScenario(browser);
    await runDesktopLegacyAndKeyboard150Scenario(browser);
    console.log('OBSERVE_WELL_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
