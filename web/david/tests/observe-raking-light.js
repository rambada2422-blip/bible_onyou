#!/usr/bin/env node
/**
 * D04 두 탁본에 옆빛 대기 전용 오프라인 조작 검증 (david-observe-raking-light)
 * 사용법: node web/david/tests/observe-raking-light.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function openD04Rubbing(page) {
  await page.evaluate(() => {
    const key = window.BO_DAVID.debug.storageKey;
    const st = window.BO_DAVID.debug.state();
    st.view = 'scene';
    st.sceneId = 'D04';
    st.step = 'rubbing';
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-raking-stage]').waitFor({ state: 'visible' });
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
    await openD04Rubbing(page);

    // 절반만 문지르기 (위쪽 밴드 1개만 문지름 -> 48/105)
    await page.locator('[data-rub-band="0"]').click();
    const halfCount = await page.evaluate(() => {
      const st = window.BO_DAVID.debug.state().rubbing;
      return st.marks[st.first].length;
    });
    assert(halfCount > 0 && halfCount < 105, '절반만 문지른 상태여야 합니다: ' + halfCount);

    // 왼쪽 옆빛(-50) -> 왼쪽 밝음, 오른쪽 그림자
    await page.locator('[data-raking-preset="-50"]').click();
    const leftLight = await page.evaluate(() => {
      const stage = document.querySelector('[data-raking-stage]');
      return {
        side: stage.getAttribute('data-raking-side'),
        lit: stage.getAttribute('data-lit-edge'),
        shadow: stage.getAttribute('data-shadow-edge'),
        dx: stage.style.getPropertyValue('--rake-dx').trim()
      };
    });
    assert.strictEqual(leftLight.side, 'left');
    assert.strictEqual(leftLight.lit, 'left');
    assert.strictEqual(leftLight.shadow, 'right');
    assert(parseFloat(leftLight.dx) > 0, '왼쪽 빛이면 그림자 오프셋이 오른쪽(+): ' + leftLight.dx);

    // 오른쪽 옆빛(+50) -> 오른쪽 밝음, 왼쪽 그림자로 경계 두 면이 반대로 바뀜
    await page.locator('[data-raking-preset="50"]').click();
    const rightLight = await page.evaluate(() => {
      const stage = document.querySelector('[data-raking-stage]');
      return {
        side: stage.getAttribute('data-raking-side'),
        lit: stage.getAttribute('data-lit-edge'),
        shadow: stage.getAttribute('data-shadow-edge'),
        dx: stage.style.getPropertyValue('--rake-dx').trim()
      };
    });
    assert.strictEqual(rightLight.side, 'right');
    assert.strictEqual(rightLight.lit, 'right');
    assert.strictEqual(rightLight.shadow, 'left');
    assert(parseFloat(rightLight.dx) < 0, '오른쪽 빛이면 그림자 오프셋이 왼쪽(-): ' + rightLight.dx);

    // 스테이지 위를 탭해 비교할 자리 짚기
    const stageBox = await page.locator('[data-raking-stage]').boundingBox();
    await page.mouse.click(stageBox.x + stageBox.width * 0.42, stageBox.y + stageBox.height * 0.58);
    await page.locator('[data-raking-pin]').waitFor({ state: 'visible' });
    const pinX = Number(await page.locator('[data-raking-pin]').getAttribute('data-pin-x'));
    assert(Math.abs(pinX - 42) <= 5, '짚은 핀 X 위치가 저장되어야 합니다: ' + pinX);

    // 절반만 문지른 상태로 홈에 나갔다 돌아와도 문지른 자국·옆빛 각도·핀이 그대로 유지되는지 확인
    await page.locator('[data-action="home"]').click();
    await page.locator('[data-field-start="D04-rubbing"], [data-scene="D04"]').first().click();
    if (await page.locator('[data-action="open-rubbing"]').count()) {
      await page.locator('[data-action="open-rubbing"]').click();
    }
    await page.locator('[data-raking-stage]').waitFor({ state: 'visible' });
    const afterReturn = await page.evaluate(() => {
      const st = window.BO_DAVID.debug.state().rubbing;
      return { marksLen: st.marks[st.first].length, angle: st.lightAngle, pin: st.lightPins[st.lightTarget] };
    });
    assert.strictEqual(afterReturn.marksLen, halfCount, '절반만 문지른 상태가 나갔다 와도 유지되어야 합니다.');
    assert.strictEqual(afterReturn.angle, 50, '옆빛 각도가 유지되어야 합니다.');
    assert(afterReturn.pin && Math.abs(afterReturn.pin.x - 42) <= 5, '짚은 자리가 유지되어야 합니다.');

    // 나머지 문지르기 완료 -> 둘째 탁본 문지르기 완료 -> 투명지 겹쳐 보기 & 두 탁본 옆빛 전환 확인
    await page.locator('[data-rub-band="1"]').click();
    await page.locator('[data-rub-band="2"]').click();
    await page.locator('[data-action="next-rubbing"]').click();
    await page.locator('[data-rub-band="0"]').click();
    await page.locator('[data-rub-band="1"]').click();
    await page.locator('[data-rub-band="2"]').click();
    await page.locator('[data-rub-overlay]').waitFor({ state: 'visible' });

    // 두 탁본 중 다른 쪽(hem) 선택 후 왼쪽 옆빛 비추고 핀 짚기
    await page.locator('[data-raking-target="hem"]').click();
    await page.locator('[data-raking-preset="-50"]').click();
    await page.locator('[data-raking-action="pin-spot"]').click();
    assert.strictEqual(await page.locator('[data-raking-stage]').getAttribute('data-raking-target'), 'hem');
    assert.strictEqual(await page.locator('[data-raking-stage]').getAttribute('data-lit-edge'), 'left');

    if (shotDir) {
      await page.locator('[data-raking-panel]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(shotDir, 'D04_탁본옆빛.png'), fullPage: false });
    }

    // 기존 투명지 겹쳐 보기도 바로 다시 쓸 수 있는지 확인
    await page.locator('[data-rub-overlay]').focus();
    await page.keyboard.press('ArrowRight');
    assert.strictEqual(await page.locator('[data-rub-overlay]').getAttribute('data-rub-split'), '60');

    // 320x568 가로 넘침 + 회전(568x320) + 새로고침 복원 + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-raking-stage]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-raking-stage]').getAttribute('data-raking-target'), 'hem');
    assert.strictEqual(await page.locator('[data-raking-stage]').getAttribute('data-raking-angle'), '-50');

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 정답 선택 -> 완료 -> 다음 장면(D05) 진입
    await page.locator('[data-choice="saul-hem"]').click();
    await page.locator('[data-action="next-scene"]').click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D05');

    // 옛 저장(lightTarget/lightAngle/lightPins 없는 저장) 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D04',
        step: 'rubbing',
        rubbing: { first: 'robe', page: 0, marks: { robe: [0, 1, 2, 3], hem: [] }, split: 50, inspected: null, finished: false }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-raking-stage]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-raking-stage]').getAttribute('data-raking-angle'), '0');

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 대체 조작 검증 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await openD04Rubbing(dPage);

    await dPage.locator('[data-raking-stage]').focus();
    await dPage.keyboard.press('ArrowLeft');
    await dPage.keyboard.press('ArrowLeft');
    assert.strictEqual(await dPage.locator('[data-raking-stage]').getAttribute('data-raking-side'), 'left');
    await dPage.keyboard.press('Enter');
    await dPage.locator('[data-raking-pin]').waitFor({ state: 'visible' });
    for (let i = 0; i < 4; i += 1) await dPage.keyboard.press('ArrowRight');
    assert.strictEqual(await dPage.locator('[data-raking-stage]').getAttribute('data-raking-side'), 'right');

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_RAKING_LIGHT_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
