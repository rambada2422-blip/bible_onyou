// D01 · 들판에서 소리로 찾기 독립 조작 검사 (오프라인 dist/david.html 절대경로 인수 지원)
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

async function runFreshTouchScenario(browser) {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 360, height: 640 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));

  await page.goto(targetUrl);
  await openFieldStart(page, 'D01');

  const panel = page.locator('.meadow-panel[data-field="D01"]');
  await panel.waitFor({ state: 'visible' });

  const lens = page.getByRole('slider', { name: '들판 망원경 방향' });
  const soundBar = page.locator('[data-bell-bar]');
  const pill = page.locator('[data-bell-pill]');
  const soundBtn = page.locator('[data-pasture-action="sound"]');
  const logBtn = page.locator('[data-pasture-action="observe"]');
  const leftBtn = page.locator('[data-pasture-action="left"]');
  const rightBtn = page.locator('[data-pasture-action="right"]');

  // 1) 첫 터치 전: 소리는 대기 상태, 시각적 위치 단서와 끄기 단추는 보임
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'waiting');
  assert.equal(await soundBar.getAttribute('data-bell-pulses'), '0');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'center');
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'true');
  assert.equal((await pill.textContent()).trim(), '● 바로 앞');
  const beforeTouchAudio = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(beforeTouchAudio.playing, false);

  // 모바일 360x640 터치 크기와 가로 넘침 확인
  const btnBox = await soundBtn.boundingBox();
  assert.ok(btnBox && btnBox.height >= 44, '소리 단추 높이는 44px 이상이어야 합니다');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 1, `가로 넘침 발생: ${overflow}px`);

  // 2) 첫 터치로 망원경 조작 -> 방울 듣기 시작 + 기존 촬영 손맛 확인
  await logBtn.tap(); // 가운데 양(50)을 첫 터치로 수첩에 담음 -> 1 / 3
  assert.equal(await page.locator('.meadow-count').textContent(), '1 / 3');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'playing');
  const pulsesAfterFirstTouch = Number(await soundBar.getAttribute('data-bell-pulses'));
  assert.ok(pulsesAfterFirstTouch >= 1, '첫 터치 뒤 방울이 울려야 합니다');

  // 가운데 양을 담은 뒤 pan=50에서 왼쪽 양(x=24)을 가리킴
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'left');
  assert.ok((await pill.textContent()).includes('왼쪽'));
  const midInterval = Number(await soundBar.getAttribute('data-bell-interval'));

  // 왼쪽으로 이동(pan 50 -> 20): 같은 방향 유지, 방울 간격이 더 빨라짐
  for (let i = 0; i < 3; i++) await leftBtn.tap();
  assert.equal(await lens.getAttribute('aria-valuenow'), '20');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'left');
  const nearInterval = Number(await soundBar.getAttribute('data-bell-interval'));
  assert.ok(nearInterval < midInterval, `가까워지면 간격이 줄어야 합니다 (${nearInterval} < ${midInterval})`);

  // 왼쪽 끝(pan 0): 바로 앞(center), 가장 빠른 간격
  for (let i = 0; i < 2; i++) await leftBtn.tap();
  assert.equal(await lens.getAttribute('aria-valuenow'), '0');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'center');
  const focusInterval = Number(await soundBar.getAttribute('data-bell-interval'));
  assert.ok(focusInterval < nearInterval, `초점이 맞으면 가장 빨라야 합니다 (${focusInterval} < ${nearInterval})`);

  // 두 번째 양 담기 -> 2 / 3. 이제 오른쪽 끝 양(x=76)만 남음 -> 방향 오른쪽, 가장 먼 간격
  await logBtn.tap();
  assert.equal(await page.locator('.meadow-count').textContent(), '2 / 3');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'right');
  assert.equal(await soundBar.getAttribute('data-bell-band'), 'far');
  assert.ok((await pill.textContent()).includes('오른쪽'));
  const farInterval = Number(await soundBar.getAttribute('data-bell-interval'));
  assert.ok(farInterval > midInterval, `멀리 있을수록 간격이 길어야 합니다 (${farInterval} > ${midInterval})`);

  // 3) 소리 끄기 + 시각 단서 유지 + 가로 회전·새로고침·재진입 뒤 끄기 기억
  await soundBtn.tap();
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'muted');
  const mutedPulses = Number(await soundBar.getAttribute('data-bell-pulses'));

  // 끈 상태에서 오른쪽으로 움직여도 소리는 안 울리고 시각 표시와 간격 정보는 갱신됨
  await rightBtn.tap();
  await rightBtn.tap();
  await page.waitForTimeout(450);
  assert.equal(Number(await soundBar.getAttribute('data-bell-pulses')), mutedPulses);
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'right');
  assert.ok(Number(await soundBar.getAttribute('data-bell-interval')) < farInterval);

  // 가로 회전 + 새로고침 후 pan·수집 수·끄기 기억 복원
  await page.setViewportSize({ width: 640, height: 360 });
  await page.reload();
  await panel.waitFor({ state: 'visible' });
  assert.equal(await lens.getAttribute('aria-valuenow'), '20');
  assert.equal(await page.locator('.meadow-count').textContent(), '2 / 3');
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'muted');

  // 홈으로 나갔다가 재진입해도 끄기 기억 유지
  await page.locator('[data-action="home"]').click();
  await openFieldStart(page, 'D01');
  await panel.waitFor({ state: 'visible' });
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'muted');

  // 4) 다시 소리를 켠 뒤 다른 장면(홈 / D02)으로 나가면 즉시 정지
  await soundBtn.click();
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'playing');
  const playingState = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(playingState.playing, true);

  await page.locator('[data-action="home"]').click();
  const afterHome = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(afterHome.playing, false, '홈으로 나오면 방울이 멈춰야 합니다');
  assert.equal(afterHome.active, false);
  const pulsesAtHome = afterHome.pulses;
  await page.waitForTimeout(450);
  const afterHomeWait = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(afterHomeWait.pulses, pulsesAtHome, '홈에서 방울이 추가로 울리면 안 됩니다');

  // 5) 다시 D01로 돌아와 세 번째 양까지 완주 -> 질문 열림 & 소리 정지 & D02 이동 확인
  await page.setViewportSize({ width: 360, height: 640 });
  await openFieldStart(page, 'D01');
  await panel.waitFor({ state: 'visible' });
  for (let i = 0; i < 8; i++) await rightBtn.tap();
  assert.equal(await lens.getAttribute('aria-valuenow'), '100');
  await logBtn.tap();
  assert.equal(await page.locator('.meadow-count').textContent(), '3 / 3');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'done');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'stopped');
  const afterDone = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(afterDone.playing, false);

  await page.locator('[data-choice="horn"]').click();
  await page.locator('[data-discovery="D01"]').waitFor({ state: 'visible' });
  await page.locator('[data-action="next-scene"]').click();
  await page.locator('[data-brook-move="left"]').waitFor({ state: 'visible' });
  const inD02 = await page.evaluate(() => window.BO_DAVID.pasture.audioState());
  assert.equal(inD02.playing, false, 'D02 장면에서는 D01 방울이 정지되어야 합니다');

  assert.deepEqual(errors, [], `페이지 오류 발생: ${errors.join('; ')}`);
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
  // 기존 일지가 이미 채워진 저장 + 이전 판에서 소리 끄기 기억 상태 준비
  await page.evaluate(() => {
    const journal = Object.fromEntries(
      window.BO_DAVID.data.scenes.map(sc => [sc.id, { id: sc.id, title: sc.title, ref: sc.journalRef, discovery: sc.discovery }])
    );
    const legacy = {
      view: 'home',
      journal,
      pasture: { pan: 50, layout: 0, seen: ['grazing', 'lamb', 'resting'], finished: true, soundMuted: true }
    };
    localStorage.setItem(window.BO_DAVID.debug.storageKey, JSON.stringify(legacy));
  });
  await page.reload();

  // 기존 일지가 있는 상태에서 키보드로 D01 장면 -> 들판 망원경 재진입
  await page.locator('[data-scene="D01"]').focus();
  await page.locator('[data-scene="D01"]').press('Enter');
  await page.locator('[data-action="open-pasture"]').focus();
  await page.locator('[data-action="open-pasture"]').press('Enter');

  const panel = page.locator('.meadow-panel[data-field="D01"]');
  await panel.waitFor({ state: 'visible' });
  const lens = page.getByRole('slider', { name: '들판 망원경 방향' });
  const soundBar = page.locator('[data-bell-bar]');
  const soundBtn = page.locator('[data-pasture-action="sound"]');

  // 기존 일지에서 새 판으로 진입 시 배치가 회전되었고(layout 1) 끄기 기억이 유지됨
  assert.equal(await page.locator('.meadow-count').textContent(), '0 / 3');
  assert.equal(await lens.getAttribute('aria-valuetext'), '돌담 앞 · 앉아 쉬는 양');
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'muted');

  // 키보드로 소리 켜기 -> 즉시 듣기 시작
  await soundBtn.focus();
  await soundBtn.press('Enter');
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'playing');

  // 키보드만으로 3곳 완주하며 방향/간격 변화 확인
  await lens.focus();
  await lens.press('Space'); // 50 기록 -> 1/3
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'left');
  const intMid = Number(await soundBar.getAttribute('data-bell-interval'));
  await lens.press('ArrowLeft');
  await lens.press('ArrowLeft');
  const intCloser = Number(await soundBar.getAttribute('data-bell-interval'));
  assert.ok(intCloser < intMid);
  await lens.press('Home');
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'center');
  await lens.press('Enter'); // 0 기록 -> 2/3
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'right');
  await lens.press('End');
  await lens.press('Space'); // 100 기록 -> 3/3
  assert.equal(await soundBar.getAttribute('data-bell-dir'), 'done');
  assert.equal(await soundBar.getAttribute('data-bell-state'), 'stopped');

  // 정답 선택 뒤 일지 중복 증가 없음(기존 9건 유지)
  await page.locator('[data-choice="horn"]').press('Enter');
  await page.locator('[data-action="open-journal"]').press('Enter');
  assert.equal(await page.locator('[data-journal-id]').count(), 9);

  // 다시 놀기에서도 소리 켜기 기억 유지 및 새 배치(layout 2) 확인
  await page.locator('[data-action="home"]').click();
  await page.locator('[data-scene="D01"]').click();
  await page.locator('[data-action="open-pasture"]').click();
  assert.equal(await lens.getAttribute('aria-valuetext'), '돌담 앞 · 풀을 뜯는 양');
  assert.equal(await soundBtn.getAttribute('aria-pressed'), 'true');

  assert.deepEqual(errors, [], `키보드/재진입 경로 오류: ${errors.join('; ')}`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await runFreshTouchScenario(browser);
    await runExistingJournalKeyboardScenario(browser);
    console.log('OBSERVE_PASTURE_ALL_PASSED');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
