#!/usr/bin/env node
/**
 * D02 최온의 물빛 가리개 전용 오프라인 조작 검증 (david-observe-brook)
 * 사용법: node web/david/tests/observe-brook.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function dragShadeTo(page, ratio) {
  const track = page.locator('[data-brook-shade-track]');
  const box = await track.boundingBox();
  assert(box && box.width > 20, '물빛 가리개 트랙이 보이지 않습니다.');
  const startX = box.x + box.width * 0.5;
  const endX = box.x + Math.max(2, Math.min(box.width - 2, box.width * ratio));
  const y = box.y + box.height / 2;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(endX, y, { steps: 6 });
  await page.mouse.up();
}

async function readViewMetrics(page) {
  return page.evaluate(() => {
    const view = document.querySelector('.brook-viewfinder');
    const photo = view ? view.querySelector('.brook-photo') : null;
    const glare = photo ? photo.querySelector('.brook-glare-layer') : null;
    const stonesG = photo ? photo.querySelector('svg g') : null;
    return {
      pos: Number(view ? view.getAttribute('data-brook-position') : -1),
      shade: Number(view ? view.getAttribute('data-brook-shade') : -1),
      glareLevel: view ? view.getAttribute('data-brook-glare-level') : '',
      outline: Number(photo ? photo.getAttribute('data-brook-outline') : 0),
      strokeWidth: Number(stonesG ? stonesG.getAttribute('stroke-width') : 0),
      strokeOpacity: Number(stonesG ? stonesG.getAttribute('stroke-opacity') : 0),
      glareOpacity: glare ? parseFloat(getComputedStyle(glare).opacity) : -1,
      readout: (document.querySelector('[data-brook-shade-readout]') || {}).textContent || ''
    };
  });
}

async function main() {
  assert(fs.existsSync(htmlArg), '오프라인 HTML 파일이 없습니다: ' + htmlArg);
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  const fileUrl = pathToFileURL(htmlArg).href;

  const browser = await chromium.launch({ headless: true });
  try {
    // ── 1) 320x568 터치 환경 검증 ──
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

    // D02 시냇가 사진기 진입
    await page.locator('[data-action="field-d02"], [data-action="quick-trial"]').first().click();
    await page.locator('[data-brook-shade-slider]').waitFor({ state: 'visible' });

    // 초기 상태: 강한 반사
    const initial = await readViewMetrics(page);
    assert.strictEqual(initial.pos, 1, '초기 자리는 가운데(1)여야 합니다.');
    assert.strictEqual(initial.shade, 0, '초기 가리개는 0%여야 합니다.');
    assert.strictEqual(initial.glareLevel, 'high', '초기 반사 단계는 high여야 합니다.');
    assert(initial.glareOpacity > 0.5, '초기 반사 투명도가 높아야 합니다: ' + initial.glareOpacity);

    // 약한 반사로 쓸기 (오른쪽 90%) -> 손을 뗀 뒤 유지 확인
    await dragShadeTo(page, 0.9);
    await page.waitForTimeout(150);
    const lowGlare = await readViewMetrics(page);
    assert(lowGlare.shade >= 80, '약한 반사로 쓸었을 때 가리개 >= 80%: ' + lowGlare.shade);
    assert.strictEqual(lowGlare.glareLevel, 'low', '반사 단계 low여야 합니다.');
    assert(lowGlare.outline > initial.outline, '돌 윤곽이 더 또렷해져야 합니다.');
    assert(lowGlare.strokeOpacity > initial.strokeOpacity, '돌 윤곽 불투명도가 올라야 합니다.');
    assert(lowGlare.glareOpacity < initial.glareOpacity, '물 반사 오버레이가 약해져야 합니다.');

    // 강한 반사로 되돌리기 (왼쪽 10%)
    await dragShadeTo(page, 0.1);
    await page.waitForTimeout(150);
    const highAgain = await readViewMetrics(page);
    assert(highAgain.shade <= 20, '강한 반사로 돌렸을 때 가리개 <= 20%: ' + highAgain.shade);
    assert.strictEqual(highAgain.glareLevel, 'high', '강한 반사 단계로 돌아와야 합니다.');
    assert(highAgain.outline < lowGlare.outline, '윤곽이 다시 약해져야 합니다.');

    // 왼쪽 자리(0)로 이동 -> 강한 반사 상태에서 첫 사진 촬영
    await page.locator('[data-brook-move="left"]').click();
    await page.locator('[data-action="d02-shutter"]').click();

    // 오른쪽 자리(2)로 두 번 이동 -> 약한 반사(85%+)로 되돌려 두 번째 사진 촬영
    await page.locator('[data-brook-move="right"]').click();
    await page.locator('[data-brook-move="right"]').click();
    await dragShadeTo(page, 0.9);
    await page.waitForTimeout(120);
    const restoredLow = await readViewMetrics(page);
    assert(restoredLow.shade >= 80, '되돌린 뒤 약한 반사 유지: ' + restoredLow.shade);
    await page.locator('[data-action="d02-shutter"]').click();

    // 두 사진의 가리개/윤곽이 서로 다른지 비교 후 약한 반사 사진 선택
    const picks = await page.evaluate(() => Array.from(document.querySelectorAll('[data-brook-pick]')).map((btn) => {
      const ph = btn.querySelector('.brook-photo');
      return {
        pos: Number(btn.getAttribute('data-brook-pick')),
        shade: Number(btn.getAttribute('data-brook-pick-shade')),
        outline: Number(ph ? ph.getAttribute('data-brook-outline') : 0)
      };
    }));
    assert.strictEqual(picks.length, 2, '서로 다른 두 자리 사진이 2장 있어야 합니다.');
    assert(picks[0].pos !== picks[1].pos, '두 사진 자리가 달라야 합니다.');
    assert(picks[0].shade !== picks[1].shade, '두 사진의 물빛 가리개 값이 달라야 합니다.');
    assert(picks[0].outline !== picks[1].outline, '두 사진의 돌 윤곽 선명도가 달라야 합니다.');

    await page.locator('[data-brook-pick="2"]').click();
    assert.strictEqual(await page.locator('[data-brook-pick="2"]').getAttribute('aria-pressed'), 'true');
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'D02_물빛가리개_비교.png'), fullPage: false });
    }

    // 같은 자리에서 가리개를 바꿔 다시 찍으면 사진 수(2)는 유지되고 해당 자리 사진 가리개만 갱신
    await dragShadeTo(page, 0.75);
    await page.locator('[data-action="d02-shutter"]').click();
    const afterRetake = await page.evaluate(() => window.BO_DAVID.debug.state().d02Camera);
    assert.strictEqual(afterRetake.photos.length, 2, '같은 자리 재촬영 시 사진 수는 2장을 유지해야 합니다.');
    assert.strictEqual(afterRetake.kept, 2);
    assert.strictEqual(afterRetake.keptShade, afterRetake.photoShades[2]);

    // 320x568 가로 넘침 없음 + 회전(568x320) + 새로고침 복원 확인
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-brook-shade-slider]').waitFor({ state: 'visible' });
    const afterReload = await readViewMetrics(page);
    assert.strictEqual(afterReload.pos, 2, '새로고침 후 자리가 복원되어야 합니다.');
    assert.strictEqual(afterReload.shade, afterRetake.shade, '새로고침 후 가리개 값이 복원되어야 합니다.');
    assert.strictEqual(await page.locator('[data-brook-pick="2"]').getAttribute('aria-pressed'), 'true', '새로고침 후 선택 사진이 복원되어야 합니다.');

    // 글자 150% 확대에서 가로 넘침 없음 확인
    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 확대 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 돌 5개를 모두 찾아 D02 완료 -> 수첩 사진 유지 및 다음 장면(D03) 진입 확인
    const stoneIndices = await page.evaluate(() => {
      const st = window.BO_DAVID.debug.state();
      return st.brookSpots.map((c, i) => (c.startsWith('s') ? i : -1)).filter((i) => i >= 0);
    });
    for (const idx of stoneIndices) {
      await page.locator(`[data-spot="${idx}"]`).click();
    }
    await page.locator('[data-brook-kept="2"]').waitFor({ state: 'visible' });
    assert.strictEqual(
      await page.locator('[data-brook-kept="2"]').getAttribute('data-brook-kept-shade'),
      String(afterRetake.keptShade),
      '완료 화면 수첩 사진에 가리개 값이 유지되어야 합니다.'
    );
    const nextBtn = page.locator('[data-action="next-scene"], [data-action="journey-next"]').first();
    await nextBtn.click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D03');

    // 옛 저장(shade/photoShades/keptShade 없는 저장) 복원 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D02',
        step: 'stones',
        d02Camera: { position: 2, photos: [1, 2], kept: 1 }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-brook-shade-slider]').waitFor({ state: 'visible' });
    const legacyMetrics = await readViewMetrics(page);
    assert.strictEqual(legacyMetrics.pos, 2, '옛 저장 자리 복원');
    assert.strictEqual(legacyMetrics.shade, 0, '옛 저장 가리개 기본값 0%');
    assert.strictEqual(await page.locator('[data-brook-pick="1"]').getAttribute('aria-pressed'), 'true', '옛 저장 선택 사진 유지');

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
    await dPage.locator('[data-action="field-d02"], [data-action="quick-trial"]').first().click();
    await dPage.locator('[data-brook-shade-slider]').waitFor({ state: 'visible' });

    // 버튼 대체 조작(윤곽+ 두 번 -> 40%, 반사+ 한 번 -> 20%)
    await dPage.locator('[data-brook-shade-step="20"]').click();
    await dPage.locator('[data-brook-shade-step="20"]').click();
    assert.strictEqual((await readViewMetrics(dPage)).shade, 40, '윤곽+ 버튼 두 번이면 40%');
    await dPage.locator('[data-brook-shade-step="-20"]').click();
    assert.strictEqual((await readViewMetrics(dPage)).shade, 20, '반사+ 버튼 한 번이면 20%');

    // 키보드 슬라이더 조작(ArrowRight 4회 -> +20% -> 40%)
    const slider = dPage.locator('[data-brook-shade-slider]');
    await slider.focus();
    for (let i = 0; i < 4; i += 1) {
      await dPage.keyboard.press('ArrowRight');
    }
    assert.strictEqual((await readViewMetrics(dPage)).shade, 40, '키보드 ArrowRight로 가리개 증가');
    await dPage.keyboard.press('ArrowLeft');
    assert.strictEqual((await readViewMetrics(dPage)).shade, 35, '키보드 ArrowLeft로 가리개 감소');

    // 기존 좌우 이동·셔터·선택 키보드 동작
    await dPage.locator('[data-action="d02-shutter"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.keyboard.press('ArrowLeft');
    assert.strictEqual((await readViewMetrics(dPage)).pos, 0, 'ArrowLeft로 왼쪽 자리 이동');
    await dPage.locator('[data-brook-shade-step="20"]').click();
    await dPage.locator('[data-brook-shade-step="20"]').click();
    await dPage.locator('[data-action="d02-shutter"]').focus();
    await dPage.keyboard.press('Space');
    const deskState = await dPage.evaluate(() => window.BO_DAVID.debug.state().d02Camera);
    assert.strictEqual(deskState.photos.length, 2, '키보드 촬영으로 2장 저장');
    assert(deskState.photoShades[1] !== deskState.photoShades[0], '키보드 촬영 두 장의 가리개 값이 달라야 합니다.');

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_BROOK_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
