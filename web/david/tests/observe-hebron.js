// D05 · 기억 카드 한 장을 남겨 다시 짝짓기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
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

function card(page, kind, slot) {
  return page.locator(`.hm-card[data-kind="${kind}"][data-slot="${slot}"]`);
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
  await openFieldStart(page, 'D05');
  await page.locator('.hm-deck').waitFor({ state: 'visible' });

  // Layout 0: picture = [town, judah, elders], clue = [elders, town, judah]
  const keepPic = page.locator('[data-action="keep-picture"]');
  const keepClue = page.locator('[data-action="keep-clue"]');
  const coverBtn = page.locator('[data-action="cover-cards"]');

  // 1) 그림을 남긴 길(2회 재시도) + 한 장 남긴 채 새로고침 복원
  await card(page, 'picture', 0).tap(); // town
  await card(page, 'clue', 0).tap();    // elders -> mismatch
  await keepPic.waitFor({ state: 'visible' });
  assert.equal(await coverBtn.evaluate(el => document.activeElement === el), true, '불일치 시 기존 두 장 덮기 단추에 초점이 유지되어야 합니다');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `320x568 가로 넘침 발생: ${overflow}px`);
  assert.ok((await keepPic.boundingBox()).height >= 44);
  assert.ok((await keepClue.boundingBox()).height >= 44);

  // 첫 번째 그림 남기기
  await keepPic.tap();
  assert.equal(await card(page, 'picture', 0).getAttribute('data-kept'), 'true');
  assert.equal(await card(page, 'picture', 0).locator('.hm-kept-badge').isVisible(), true);
  assert.equal(await card(page, 'clue', 0).getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-kind')), 'clue');
  assert.equal(await page.locator('.hm-count').textContent(), '0 / 3짝');

  // 한 장을 남긴 채 새로고침 -> 고정 표시와 상태 복원
  await page.reload();
  await page.locator('.hm-deck').waitFor({ state: 'visible' });
  assert.equal(await card(page, 'picture', 0).getAttribute('data-kept'), 'true');
  assert.equal(await card(page, 'picture', 0).locator('.hm-kept-badge').isVisible(), true);
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().hebronCards.kept), 'picture');

  // 그림을 남긴 길 1차 재시도(오답 judah) -> 다시 그림 남기기
  await card(page, 'clue', 2).tap(); // judah -> mismatch
  assert.equal(await page.locator('.hm-count').textContent(), '0 / 3짝');
  await keepPic.tap();
  assert.equal(await card(page, 'picture', 0).getAttribute('data-kept'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-kind')), 'clue');

  // 그림을 남긴 길 2차 재시도(정답 town) -> 1 / 3짝 발견
  await card(page, 'clue', 1).tap(); // town -> match!
  assert.equal(await page.locator('.hm-count').textContent(), '1 / 3짝');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().hebronCards.found), ['town']);

  // 2) 단서를 남긴 길(2회 재시도)
  await card(page, 'picture', 1).tap(); // judah
  await card(page, 'clue', 0).tap();    // elders -> mismatch
  await keepClue.tap();
  assert.equal(await card(page, 'clue', 0).getAttribute('data-kept'), 'true');
  assert.equal(await card(page, 'clue', 0).locator('.hm-kept-badge').isVisible(), true);
  assert.equal(await card(page, 'picture', 1).getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-kind')), 'picture');
  assert.equal(await page.locator('.hm-count').textContent(), '1 / 3짝');

  // 단서를 남긴 길 1차 재시도(다시 judah 오답) -> 다시 단서 남기기
  await card(page, 'picture', 1).tap(); // judah -> mismatch
  assert.equal(await page.locator('.hm-count').textContent(), '1 / 3짝');
  await keepClue.tap();
  assert.equal(await card(page, 'clue', 0).getAttribute('data-kept'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-kind')), 'picture');

  // 단서를 남긴 길 2차 재시도(정답 elders) -> 2 / 3짝 발견
  await card(page, 'picture', 2).tap(); // elders -> match!
  assert.equal(await page.locator('.hm-count').textContent(), '2 / 3짝');
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().hebronCards.found), ['town', 'elders']);

  // 3) 마지막 짝 완성 -> 질문·발견·일지 짝 순서 확인
  await card(page, 'picture', 1).tap();
  await card(page, 'clue', 2).tap();
  assert.equal(await page.locator('.hm-count').textContent(), '3 / 3짝');
  await page.locator('[data-choice="judah"]').tap();
  await page.locator('[data-choice="israel-elders-next"]').tap();
  await page.locator('[data-discovery="D05"]').waitFor({ state: 'visible' });

  await page.locator('[data-action="open-journal"]').tap();
  const keepsake = page.locator('[data-journal-id="D05"] .hm-keepsake');
  await keepsake.locator('summary').tap();
  assert.deepEqual(await keepsake.locator('strong').allTextContents(), ['헤브론', '이스라엘의 장로들', '유다 사람들']);
  assert.deepEqual(await keepsake.locator('small').allTextContents(), ['삼하 2:1–4, 5:1–5', '삼하 5:3', '삼하 2:4']);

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
  // 예전 9/9 일지 + 글자 150% 확대
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify({ view: 'home', journal }));
  });
  await page.reload();
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });

  await page.locator('[data-scene="D05"]').focus();
  await page.locator('[data-scene="D05"]').press('Enter');
  await page.locator('[data-action="open-memory"]').focus();
  await page.locator('[data-action="open-memory"]').press('Enter');
  await page.locator('.hm-deck').waitFor({ state: 'visible' });

  const overflow150 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow150 <= 1, `150% 글자 확대 가로 넘침 발생: ${overflow150}px`);

  // 1) 기존 '두 장 다시 덮기' 동작 및 초점 복귀 확인
  await card(page, 'picture', 0).focus();
  await card(page, 'picture', 0).press('Enter'); // town
  await card(page, 'clue', 0).focus();
  await card(page, 'clue', 0).press('Enter');    // elders -> mismatch
  assert.equal(await page.locator('[data-action="cover-cards"]').evaluate(el => document.activeElement === el), true);
  await page.keyboard.press('Enter');            // 두 장 다시 덮기
  assert.equal(await card(page, 'picture', 0).getAttribute('aria-pressed'), 'false');
  assert.equal(await card(page, 'clue', 0).getAttribute('aria-pressed'), 'false');
  assert.equal(await card(page, 'picture', 0).evaluate(el => document.activeElement === el), true);

  // 2) 단서를 남긴 채 새로고침 -> 키보드로 이어서 완주
  await card(page, 'picture', 0).press('Enter'); // town
  await card(page, 'clue', 2).focus();
  await card(page, 'clue', 2).press('Enter');    // judah -> mismatch
  await page.locator('[data-action="keep-clue"]').focus();
  await page.locator('[data-action="keep-clue"]').press('Enter');
  assert.equal(await card(page, 'clue', 2).getAttribute('data-kept'), 'true');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-kind')), 'picture');

  await page.reload();
  await page.locator('.hm-deck').waitFor({ state: 'visible' });
  assert.equal(await card(page, 'clue', 2).getAttribute('data-kept'), 'true');
  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().hebronCards.kept), 'clue');

  // judah 짝 맞추기 -> town -> elders 순서로 완성
  await card(page, 'picture', 1).focus();
  await card(page, 'picture', 1).press('Enter'); // judah match
  await card(page, 'picture', 0).focus();
  await card(page, 'picture', 0).press('Enter');
  await card(page, 'clue', 1).focus();
  await card(page, 'clue', 1).press('Enter');    // town match
  await card(page, 'picture', 2).focus();
  await card(page, 'picture', 2).press('Enter');
  await card(page, 'clue', 0).focus();
  await card(page, 'clue', 0).press('Enter');    // elders match

  await page.locator('[data-choice="judah"]').press('Enter');
  await page.locator('[data-choice="israel-elders-next"]').press('Enter');
  await page.locator('[data-discovery="D05"]').waitFor({ state: 'visible' });
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().journal.D05.hebronMatches), ['judah', 'town', 'elders']);

  // 다음 장면(D06 행렬) 진입 및 기존 일지 9/9 보존
  await page.locator('[data-action="next-scene"]').press('Enter');
  await page.locator('.field-panel[data-field="D06"]').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => Object.keys(window.BO_DAVID.debug.state().journal).length), 9);

  assert.deepEqual(errors, [], `키보드/예전저장/150% 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runMobileTouchScenario(browser);
    await runDesktopKeyboardLegacy150Scenario(browser);
    console.log('OBSERVE_HEBRON_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
