// D04 · 탁본 두 장의 겹쳐 보기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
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

async function sampleClearedCells(canvas) {
  return canvas.evaluate(c => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const cleared = [];
    for (let i = 0; i < 144; i++) {
      const x = Math.floor(((i % 12) + 0.5) * c.width / 12);
      const y = Math.floor((Math.floor(i / 12) + 0.5) * c.height / 12);
      if (data[(y * c.width + x) * 4 + 3] === 0) cleared.push(i);
    }
    return cleared;
  });
}

async function fillPartialThenComplete(page, cdp) {
  // 위쪽·가운데 2개 띠(96칸)를 채운 뒤 아래쪽 일부만 터치로 문질러 105~143칸의 실제 자국을 남긴다.
  await page.locator('[data-rub-band="0"]').tap();
  await page.locator('[data-rub-band="1"]').tap();
  const canvas = page.locator('.rub-work > .rub-paper canvas');
  const box = await canvas.boundingBox();
  assert.ok(box && box.width > 0);
  for (let i = 0; i < 8; i++) {
    const point = { x: box.x + (0.1 + i * 0.1) * box.width, y: box.y + box.height * 0.78 };
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [point]
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function dragTouchAcross(cdp, locator, startFrac, endFrac) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0);
  const y = box.y + box.height * 0.5;
  for (let i = 0; i <= 8; i++) {
    const frac = startFrac + (endFrac - startFrac) * (i / 8);
    await cdp.send('Input.dispatchTouchEvent', {
      type: i === 0 ? 'touchStart' : 'touchMove',
      touchPoints: [{ x: box.x + box.width * frac, y }]
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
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
  await openFieldStart(page, 'D04');
  await page.locator('.rub-panel[data-field="D04"]').waitFor({ state: 'visible' });

  const compare = page.locator('[data-rub-compare]');
  assert.equal(await compare.isHidden(), true, '두 탁본이 채워지기 전에는 겹쳐 보기가 숨겨져야 합니다');

  // 1) 첫째 탁본(요나단의 겉옷)과 둘째 탁본(사울의 겉옷 자락)을 실제 자국으로 채움
  await fillPartialThenComplete(page, cdp);
  await page.locator('[data-action="next-rubbing"]').tap();
  await fillPartialThenComplete(page, cdp);

  // 2) 두 장 모두 채우면 투명지 겹쳐 보기가 열리고 원래 탁본 자국이 두 층에 그려짐
  await compare.waitFor({ state: 'visible' });
  const overlay = page.locator('[data-rub-overlay]');
  assert.equal(await overlay.getAttribute('data-rub-split'), '50');
  assert.equal(await overlay.getAttribute('aria-valuenow'), '50');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `가로 넘침 발생: ${overflow}px`);
  const inspectBox = await page.locator('[data-rub-inspect="robe"]').boundingBox();
  assert.ok(inspectBox && inspectBox.height >= 44, '이름·장절 단추 높이는 44px 이상이어야 합니다');

  const savedMarks = await page.evaluate(() => window.BO_DAVID.debug.state().rubbing.marks);
  assert.ok(savedMarks.robe.length >= 105 && savedMarks.robe.length < 144, `첫째 자국 수 확인: ${savedMarks.robe.length}`);
  assert.ok(savedMarks.hem.length >= 105 && savedMarks.hem.length < 144, `둘째 자국 수 확인: ${savedMarks.hem.length}`);

  const robeCleared = await sampleClearedCells(page.locator('[data-rub-layer="robe"] canvas'));
  const hemCleared = await sampleClearedCells(page.locator('[data-rub-layer="hem"] canvas'));
  assert.deepEqual(robeCleared, [...savedMarks.robe].sort((a, b) => a - b));
  assert.deepEqual(hemCleared, [...savedMarks.hem].sort((a, b) => a - b));

  // 3) 손가락으로 경계를 좌우 왕복(오른쪽 82% -> 왼쪽 24%)
  await dragTouchAcross(cdp, overlay, 0.5, 0.82);
  const splitRight = Number(await overlay.getAttribute('data-rub-split'));
  assert.ok(splitRight >= 70, `오른쪽으로 민 경계 위치 확인: ${splitRight}`);

  await dragTouchAcross(cdp, overlay, 0.82, 0.24);
  const splitLeft = Number(await overlay.getAttribute('data-rub-split'));
  assert.ok(splitLeft <= 35, `왼쪽으로 되돌린 경계 위치 확인: ${splitLeft}`);

  // 4) 두 물건의 기존 이름과 장절을 각각 다시 열기
  const robeBtn = page.locator('[data-rub-inspect="robe"]');
  const hemBtn = page.locator('[data-rub-inspect="hem"]');
  const card = page.locator('[data-rub-inspected-card]');

  await robeBtn.tap();
  await card.waitFor({ state: 'visible' });
  assert.equal(await robeBtn.getAttribute('aria-pressed'), 'true');
  assert.ok((await card.textContent()).includes('요나단의 겉옷'));
  assert.ok((await card.textContent()).includes('삼상 18:4'));

  await hemBtn.tap();
  assert.equal(await hemBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(await robeBtn.getAttribute('aria-pressed'), 'false');
  assert.ok((await card.textContent()).includes('사울의 겉옷 자락'));
  assert.ok((await card.textContent()).includes('삼상 24:4, 11'));

  // 5) 가로 회전 + 새로고침 + 홈 재진입 뒤 비교 위치·열어 둔 장절·원래 탁본 자국 복원
  await page.setViewportSize({ width: 640, height: 360 });
  await page.reload();
  await compare.waitFor({ state: 'visible' });
  assert.equal(Number(await overlay.getAttribute('data-rub-split')), splitLeft);
  assert.equal(await card.getAttribute('data-rub-inspected'), 'hem');
  assert.ok((await card.textContent()).includes('삼상 24:4, 11'));
  const reloadedMarks = await page.evaluate(() => window.BO_DAVID.debug.state().rubbing.marks);
  assert.deepEqual(reloadedMarks, savedMarks);

  await page.locator('[data-action="home"]').click();
  await openFieldStart(page, 'D04');
  await compare.waitFor({ state: 'visible' });
  assert.equal(Number(await overlay.getAttribute('data-rub-split')), splitLeft);
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().rubbing.marks), savedMarks);
  const reenteredRobeCleared = await sampleClearedCells(page.locator('[data-rub-layer="robe"] canvas'));
  assert.deepEqual(reenteredRobeCleared, [...savedMarks.robe].sort((a, b) => a - b));

  // 6) 정답 선택 뒤 일지에 원래 탁본 자국이 보존됨
  await page.locator('[data-choice="saul-hem"]').click();
  await page.locator('[data-discovery="D04"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="open-journal"]').click();
  assert.deepEqual(await page.evaluate(() => window.BO_DAVID.debug.state().journal.D04.rubbings.marks), savedMarks);

  assert.deepEqual(errors, [], `터치 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

async function runExistingJournalKeyboardScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 360, height: 640 },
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
    const full = Array.from({ length: 144 }, (_, i) => i);
    const legacy = {
      view: 'home',
      journal,
      rubbing: { first: 'robe', marks: { robe: full, hem: full }, page: 1, split: 50, finished: true }
    };
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify(legacy));
  });
  await page.reload();

  // 기존 일지가 있는 상태에서 키보드로 D04 재진입 -> 순서가 hem 먼저로 바뀜
  await page.locator('[data-scene="D04"]').focus();
  await page.locator('[data-scene="D04"]').press('Enter');
  await page.locator('[data-action="open-rubbing"]').focus();
  await page.locator('[data-action="open-rubbing"]').press('Enter');

  assert.equal(await page.evaluate(() => window.BO_DAVID.debug.state().rubbing.first), 'hem');
  for (let i = 0; i < 3; i++) await page.locator(`[data-rub-band="${i}"]`).press('Space');
  await page.locator('[data-action="next-rubbing"]').press('Enter');
  for (let i = 0; i < 3; i++) await page.locator(`[data-rub-band="${i}"]`).press('Enter');

  const overlay = page.locator('[data-rub-overlay]');
  await overlay.waitFor({ state: 'visible' });
  await overlay.focus();
  await overlay.press('ArrowRight');
  await overlay.press('ArrowRight');
  assert.equal(await overlay.getAttribute('data-rub-split'), '70');
  await overlay.press('ArrowLeft');
  assert.equal(await overlay.getAttribute('data-rub-split'), '60');
  await overlay.press('Home');
  assert.equal(await overlay.getAttribute('data-rub-split'), '0');
  await overlay.press('End');
  assert.equal(await overlay.getAttribute('data-rub-split'), '100');
  await overlay.press('ArrowLeft');
  assert.equal(await overlay.getAttribute('data-rub-split'), '90');

  // 키보드로 두 물건의 이름과 장절 각각 열기
  await page.locator('[data-rub-inspect="hem"]').focus();
  await page.locator('[data-rub-inspect="hem"]').press('Enter');
  const card = page.locator('[data-rub-inspected-card]');
  assert.ok((await card.textContent()).includes('사울의 겉옷 자락'));
  assert.ok((await card.textContent()).includes('삼상 24:4, 11'));

  await page.locator('[data-rub-inspect="robe"]').focus();
  await page.locator('[data-rub-inspect="robe"]').press('Enter');
  assert.ok((await card.textContent()).includes('요나단의 겉옷'));
  assert.ok((await card.textContent()).includes('삼상 18:4'));

  // 새로고침 후 키보드 비교 위치(90)와 열어 둔 카드(robe) 복원
  await page.reload();
  await overlay.waitFor({ state: 'visible' });
  assert.equal(await overlay.getAttribute('data-rub-split'), '90');
  assert.equal(await card.getAttribute('data-rub-inspected'), 'robe');

  // 정답 선택 뒤 기존 9/9 일지 중복 없음
  await page.locator('[data-choice="saul-hem"]').press('Enter');
  await page.locator('[data-action="open-journal"]').press('Enter');
  assert.equal(await page.locator('[data-journal-id]').count(), 9);

  assert.deepEqual(errors, [], `키보드 시나리오 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runFreshTouchScenario(browser);
    await runExistingJournalKeyboardScenario(browser);
    console.log('OBSERVE_RUBBING_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
