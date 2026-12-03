#!/usr/bin/env node
/**
 * D08 베들레헴 우물길 직접 걷기 전용 오프라인 조작 검증 (david-observe-walk)
 * 사용법: node web/david/tests/observe-walk.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function openD08Fresh(page) {
  await page.evaluate(() => {
    const key = window.BO_DAVID.debug.storageKey;
    const st = window.BO_DAVID.debug.state();
    st.view = 'scene';
    st.sceneId = 'D08';
    st.step = 'well-trail';
    st.wellTrail = { dir: 'forward', focus: 0, shots: [], walkPos: 19, walkDir: 'right', walkSteps: 0, finished: false };
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-well-walker]').waitFor({ state: 'visible' });
}

async function holdButton(page, selector, durationMs) {
  const box = await page.locator(selector).boundingBox();
  assert(box && box.width > 10, '버튼이 보이지 않습니다: ' + selector);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(durationMs);
  await page.mouse.up();
}

async function getWalkPos(page) {
  return Number(await page.locator('[data-well-board]').getAttribute('data-walk-pos'));
}

async function main() {
  assert(fs.existsSync(htmlArg), '오프라인 HTML 파일이 없습니다: ' + htmlArg);
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  const fileUrl = pathToFileURL(htmlArg).href;

  const browser = await chromium.launch({ headless: true });
  try {
    // ── 1) 320x568 모바일 터치 환경 ──
    const mobileCtx = await browser.newContext({
      viewport: { width: 320, height: 568 },
      hasTouch: true,
      isMobile: true
    });
    const page = await mobileCtx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.clear());
    await openD08Fresh(page);

    const startPos = await getWalkPos(page);
    assert.strictEqual(startPos, 19, '시작 위치는 우물(19%)이어야 합니다.');

    // 1) 짧게 누르기 vs 길게 누르기 거리 차이
    await holdButton(page, '[data-walk-hold="right"]', 45);
    const afterShort = await getWalkPos(page);
    const shortDist = afterShort - startPos;
    assert(shortDist >= 1.5 && shortDist < 10, '짧게 누르면 조금 이동해야 합니다: ' + shortDist);
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-moving'), 'false', '손을 떼면 즉시 멈춰야 합니다.');

    await holdButton(page, '[data-walk-hold="right"]', 520);
    const afterLong = await getWalkPos(page);
    const longDist = afterLong - afterShort;
    assert(longDist > shortDist * 2, `길게 누른 거리(${longDist.toFixed(1)})가 짧게 누른 거리(${shortDist.toFixed(1)})보다 뚜렷이 커야 합니다.`);
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-moving'), 'false');

    // 2) 지점 사이 새로고침 복원 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      const st = window.BO_DAVID.debug.state();
      st.wellTrail.walkPos = 35.5;
      localStorage.setItem(key, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-well-walker]').waitFor({ state: 'visible' });
    assert.strictEqual(await getWalkPos(page), 35.5, '지점 사이(35.5%)에서 새로고침해도 위치가 유지되어야 합니다.');
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-near'), 'between');
    assert((await page.locator('[data-walk-cue]').innerText()).includes('풀과 돌길'), '지형 경계 안내가 보여야 합니다.');

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'D08_우물길걷기.png'), fullPage: false });
    }

    // 3) 두 손가락(멀티터치) & 화면 이탈(blur) 시 즉시 정지 확인
    const stopChecks = await page.evaluate(async () => {
      const btn = document.querySelector('[data-walk-hold="right"]');
      const board = document.querySelector('[data-well-board]');
      btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, isPrimary: true, button: 0, bubbles: true }));
      const moving1 = board.getAttribute('data-walker-moving');
      board.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, isPrimary: false, button: 0, bubbles: true }));
      const afterMulti = board.getAttribute('data-walker-moving');
      const reasonMulti = board.getAttribute('data-walker-stop-reason');
      board.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, bubbles: true }));
      btn.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }));

      btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, isPrimary: true, button: 0, bubbles: true }));
      const moving2 = board.getAttribute('data-walker-moving');
      window.dispatchEvent(new Event('blur'));
      const afterBlur = board.getAttribute('data-walker-moving');
      const reasonBlur = board.getAttribute('data-walker-stop-reason');
      return { moving1, afterMulti, reasonMulti, moving2, afterBlur, reasonBlur };
    });
    assert.strictEqual(stopChecks.moving1, 'true');
    assert.strictEqual(stopChecks.afterMulti, 'false', '두 손가락 입력 시 즉시 정지해야 합니다.');
    assert.strictEqual(stopChecks.reasonMulti, 'multitouch');
    assert.strictEqual(stopChecks.moving2, 'true');
    assert.strictEqual(stopChecks.afterBlur, 'false', '화면 이탈(blur) 시 즉시 정지해야 합니다.');
    assert.strictEqual(stopChecks.reasonBlur, 'blur');

    // 4) 320x568 가로 넘침 + 회전(568x320) + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);
    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 5) 반대 순서 세 곳(cave -> path -> well) 직접 걸어가서 기록하고 기존 일지 연결 확인
    await holdButton(page, '[data-walk-hold="right"]', 1450);
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-near'), 'cave');
    await page.locator('[data-walk-action="record"]').click();

    await holdButton(page, '[data-walk-hold="left"]', 950);
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-near'), 'path');
    await page.locator('[data-walk-action="record"]').click();

    await holdButton(page, '[data-walk-hold="left"]', 1050);
    assert.strictEqual(await page.locator('[data-well-board]').getAttribute('data-walker-near'), 'well');
    await page.locator('[data-walk-action="record"]').click();

    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().wellTrail.shots), ['cave', 'path', 'well']);
    await page.locator('[data-choice="well-water"]').click();
    await page.locator('[data-action="open-journal"]').click();
    await page.locator('.well-keepsake summary').click();
    assert.strictEqual(await page.locator('.well-keepsake').getAttribute('data-well-route'), 'cave,path,well', '반대 순서 세 곳이 기존 일지 되짚기 지도에 연결되어야 합니다.');

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 이동 & 키 반복 즉시 정지 확인 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await openD08Fresh(dPage);

    await dPage.locator('[data-well-walker]').focus();
    const beforeKey = await getWalkPos(dPage);
    await dPage.keyboard.press('ArrowRight');
    const afterKey = await getWalkPos(dPage);
    assert(afterKey > beforeKey, '키보드 ArrowRight로 이동해야 합니다.');

    // 키 반복(repeat: true)은 무시되고 정지 상태 유지
    const repeatStop = await dPage.evaluate(() => {
      const walker = document.querySelector('[data-well-walker]');
      const board = document.querySelector('[data-well-board]');
      const posBefore = Number(board.getAttribute('data-walk-pos'));
      walker.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true, bubbles: true }));
      return {
        posBefore,
        posAfter: Number(board.getAttribute('data-walk-pos')),
        reason: board.getAttribute('data-walker-stop-reason')
      };
    });
    assert.strictEqual(repeatStop.posAfter, repeatStop.posBefore, '키 반복 시 위치가 더 나가지 않고 정지해야 합니다.');
    assert.strictEqual(repeatStop.reason, 'repeat');

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_WALK_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
