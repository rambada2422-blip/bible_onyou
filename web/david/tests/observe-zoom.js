#!/usr/bin/env node
/**
 * D01 들판에서 한 마리 따라 보기 전용 오프라인 조작 검증 (david-observe-zoom)
 * 사용법: node web/david/tests/observe-zoom.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function setZoomSlider(page, val) {
  await page.locator('[data-zoom-slider]').evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, val);
}

async function centerSheepWidth(page) {
  return page.evaluate(() => {
    const lens = document.querySelector('.meadow-lens');
    const st = window.BO_DAVID.debug.state().pasture;
    const sheepIds = ['grazing', 'lamb', 'resting'];
    const centerId = sheepIds[(1 + st.layout) % 3];
    const img = lens.querySelector(`.meadow-sheep[data-sheep="${centerId}"]`);
    const rect = img.getBoundingClientRect();
    return {
      id: centerId,
      width: rect.width,
      zoom: Number(lens.getAttribute('data-pasture-zoom')),
      fov: Number(lens.getAttribute('data-pasture-fov'))
    };
  });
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
    await page.reload({ waitUntil: 'domcontentloaded' });

    // 아홉 장면 시작 -> D01 들판 망원경 진입
    await page.locator('[data-action="journey-start"]').click();
    await page.locator('[data-zoom-slider]').waitFor({ state: 'visible' });

    // 초기 낮은 배율(100, 1.0x): 가운데 양 크기 및 시야 측정
    const wideM = await centerSheepWidth(page);
    assert.strictEqual(wideM.zoom, 100, '초기 배율은 100(1.0x)이어야 합니다.');
    assert.strictEqual(wideM.fov, 100, '초기 시야는 100%여야 합니다.');
    assert(wideM.width > 15, '가운데 양이 화면에 보여야 합니다: ' + wideM.width);

    // 같은 자리에서 넓게 사진 찍기
    await page.locator('[data-pasture-action="snap-zoom"]').click();
    await page.locator('[data-zoom-pick="wide"]').waitFor({ state: 'visible' });

    // 배율 손잡이를 높게(200, 2.0x) 돌림 -> 표적 크기 확대 & 시야 축소 확인
    await setZoomSlider(page, 200);
    await page.waitForTimeout(80);
    const closeM = await centerSheepWidth(page);
    assert.strictEqual(closeM.zoom, 200, '배율이 200(2.0x)이어야 합니다.');
    assert(closeM.fov < wideM.fov, '배율을 높이면 시야가 좁아져야 합니다: ' + closeM.fov);
    assert(closeM.width > wideM.width * 1.6, `높은 배율에서 양 크기가 커져야 합니다 (${wideM.width} -> ${closeM.width})`);

    // 같은 자리에서 좁게(가까이) 사진 찍기
    await page.locator('[data-pasture-action="snap-zoom"]').click();
    await page.locator('[data-zoom-pick="close"]').waitFor({ state: 'visible' });

    // 두 사진의 촬영 구도(배율)가 서로 다른지 확인 후 좁게 찍은 사진 선택
    const wideVal = Number(await page.locator('[data-zoom-pick="wide"]').getAttribute('data-zoom-value'));
    const closeVal = Number(await page.locator('[data-zoom-pick="close"]').getAttribute('data-zoom-value'));
    assert(closeVal > wideVal, `좁게 찍은 배율(${closeVal})이 넓게 찍은 배율(${wideVal})보다 커야 합니다.`);
    await page.locator('[data-zoom-pick="close"]').click();
    assert.strictEqual(await page.locator('[data-zoom-pick="close"]').getAttribute('aria-pressed'), 'true');

    if (shotDir) {
      await page.locator('[data-zoom-bar]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(shotDir, 'D01_망원경배율_비교.png'), fullPage: false });
    }

    // 배율을 다시 1.0x로 되돌리면 처음 구도와 표적 크기가 복원되는지 확인
    await setZoomSlider(page, 100);
    await page.waitForTimeout(80);
    const backM = await centerSheepWidth(page);
    assert.strictEqual(backM.zoom, 100);
    assert.strictEqual(backM.fov, 100);
    assert(Math.abs(backM.width - wideM.width) < 2, `되돌리면 처음 크기가 복원되어야 합니다 (${wideM.width} vs ${backM.width})`);

    // 기존 방울 소리와 무음 표시 계속 사용 가능 확인
    await page.locator('[data-pasture-action="sound"]').click();
    assert.strictEqual(await page.locator('[data-bell-bar]').getAttribute('data-bell-state'), 'muted');
    await page.locator('[data-pasture-action="sound"]').click();
    assert.strictEqual(await page.locator('[data-bell-bar]').getAttribute('data-bell-state'), 'playing');

    // 320x568 가로 넘침 + 회전(568x320) + 새로고침 복원 + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await setZoomSlider(page, 170);
    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-zoom-pick="close"]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '170');
    assert.strictEqual(await page.locator('[data-zoom-pick="close"]').getAttribute('aria-pressed'), 'true');

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 양 세 마리 수첩에 담아 D01 완료 -> 다음 장면(D02) 진입
    await page.locator('[data-pasture-action="observe"]').click();
    for (let i = 0; i < 5; i += 1) await page.locator('[data-pasture-action="left"]').click();
    await page.locator('[data-pasture-action="observe"]').click();
    for (let i = 0; i < 10; i += 1) await page.locator('[data-pasture-action="right"]').click();
    await page.locator('[data-pasture-action="observe"]').click();
    await page.locator('[data-choice="horn"]').click();
    await page.locator('[data-action="next-scene"]').click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D02');

    // 옛 저장(zoom/zoomShots 없는 저장) 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D01',
        step: 'pasture',
        pasture: { pan: 50, layout: 0, seen: ['lamb'], finished: false, soundMuted: true }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-zoom-slider]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '100');
    assert.strictEqual(await page.locator('[data-bell-bar]').getAttribute('data-bell-state'), 'muted');

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 + 버튼 대체 조작 검증 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await dPage.reload({ waitUntil: 'domcontentloaded' });
    await dPage.locator('[data-action="journey-start"]').click();
    await dPage.locator('[data-zoom-slider]').waitFor({ state: 'visible' });

    // 버튼 '크게' 두 번 -> 160, '넓게' 한 번 -> 130
    await dPage.locator('[data-pasture-zoom-step="30"]').click();
    await dPage.locator('[data-pasture-zoom-step="30"]').click();
    assert.strictEqual(await dPage.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '160');
    await dPage.locator('[data-pasture-zoom-step="-30"]').click();
    assert.strictEqual(await dPage.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '130');

    // 망원경 포커스 후 ArrowUp/ArrowDown으로 배율 조절
    await dPage.locator('.meadow-lens').focus();
    await dPage.keyboard.press('ArrowUp');
    await dPage.keyboard.press('ArrowUp');
    assert.strictEqual(await dPage.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '170');
    await dPage.keyboard.press('ArrowDown');
    assert.strictEqual(await dPage.locator('.meadow-lens').getAttribute('data-pasture-zoom'), '150');

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_ZOOM_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
