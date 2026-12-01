#!/usr/bin/env node
/**
 * D09 휴의 불빛으로 세 곳 찾기 전용 오프라인 조작 검증 (david-observe-light)
 * 사용법: node web/david/tests/observe-light.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function dragBeamTo(page, pctX, pctY) {
  const board = page.locator('[data-gifts-board]');
  const box = await board.boundingBox();
  assert(box && box.width > 40 && box.height > 40, 'D09 관찰판이 보이지 않습니다.');
  const startX = box.x + box.width * 0.5;
  const startY = box.y + box.height * 0.82;
  const endX = box.x + box.width * (pctX / 100);
  const endY = box.y + box.height * (pctY / 100);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 6 });
  await page.mouse.up();
}

async function openD09Gifts(page) {
  await page.locator('[data-field-start="D09-gifts"]').click();
  await page.locator('[data-gifts-board]').waitFor({ state: 'visible' });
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

    await openD09Gifts(page);

    // 빈 바닥(50%, 82%)에 빛 두기 -> 대상 없음 확인, 담기 눌러도 수집 수 0 유지
    await dragBeamTo(page, 50, 82);
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'none');
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-zone'), 'between');
    assert.strictEqual(await page.locator('[data-gifts-beam]').isVisible(), true, '빈 바닥에서는 자유 불빛이 보여야 합니다.');
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), []);

    // 경계 바깥(4%, 8%) -> 경계 바깥 안내, 수집 수 0 유지
    await dragBeamTo(page, 4, 8);
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-zone'), 'edge');
    assert((await page.locator('[data-gifts-beam-target]').innerText()).includes('경계 바깥'));
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), []);

    // 두 대상 사이(36%, 49%) -> 두 대상 사이 안내, 수집 수 0 유지
    await dragBeamTo(page, 36, 49);
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-zone'), 'between');
    const betweenText = await page.locator('[data-gifts-beam-target]').innerText();
    assert(betweenText.includes('두 대상 사이'), '두 대상 사이 안내 필요: ' + betweenText);
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), []);

    // 시작 순서 1: 함께 기뻐한 백성(50%, 38%)을 먼저 비추어 담기
    await dragBeamTo(page, 50, 38);
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'rejoice');
    assert((await page.locator('[data-gifts-beam-target]').innerText()).includes('함께 기뻐한 백성'));
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['rejoice']);

    // 이미 담은 자리에서 다시 담아도 수집 수가 늘지 않음
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['rejoice']);

    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'D09_휴의불빛_관찰.png'), fullPage: false });
    }

    // 중간에 홈으로 떠났다가 돌아오기 -> 수집과 빛 위치 복원
    await page.locator('[data-action="home"]').click();
    await openD09Gifts(page);
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['rejoice']);

    // 320x568 가로 넘침 + 회전(568x320) + 새로고침 복원 + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-gifts-board]').waitFor({ state: 'visible' });
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['rejoice']);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 나머지 두 곳(materials -> vessels) 손가락으로 옮겨 담고 완주 -> 일지 표지가 첫 사진('함께 기뻐한 백성')인지 확인
    await dragBeamTo(page, 82, 62);
    await page.locator('[data-gifts-action="take"]').click();
    await dragBeamTo(page, 23, 60);
    await page.locator('[data-gifts-action="take"]').click();
    assert.deepStrictEqual(
      await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots),
      ['rejoice', 'materials', 'vessels']
    );
    await page.locator('[data-choice="gold-silver"]').click();
    await page.locator('[data-discovery="D09"]').waitFor({ state: 'visible' });
    await page.locator('[data-action="open-journal"]').click();
    const cover1 = await page.locator('.gifts-keepsake summary').innerText();
    assert(cover1.includes('표지 함께 기뻐한 백성'), '첫 번째 시작 순서의 표지가 유지되어야 합니다: ' + cover1);

    // 시작 순서 2: 다른 시작 순서(materials -> vessels -> rejoice)로 다시 완주 -> 표지 교체 확인
    await page.locator('[data-reopen="D09"]').click();
    await page.locator('[data-action="open-gifts"]').click();
    await page.locator('[data-gifts-board]').waitFor({ state: 'visible' });
    await dragBeamTo(page, 82, 62);
    await page.locator('[data-gifts-action="take"]').click();
    await dragBeamTo(page, 23, 60);
    await page.locator('[data-gifts-action="take"]').click();
    await dragBeamTo(page, 50, 38);
    await page.locator('[data-gifts-action="take"]').click();
    await page.locator('[data-choice="gold-silver"]').click();
    await page.locator('[data-action="open-journal"]').click();
    const cover2 = await page.locator('.gifts-keepsake summary').innerText();
    assert(cover2.includes('표지 성전 건축 재료'), '두 번째 시작 순서의 표지가 반영되어야 합니다: ' + cover2);

    // 옛 저장(beamX/beamY/beamTarget 없는 저장) 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D09',
        step: 'temple-gifts',
        templeGifts: { dir: 'forward', focus: 1, shots: ['vessels'], finished: false }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-gifts-board]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'rejoice', '옛 저장 focus가 불빛 위치로 복원');
    assert.deepStrictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['vessels']);

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 · 버튼 대체 조작 검증 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await dPage.reload({ waitUntil: 'domcontentloaded' });
    await openD09Gifts(dPage);

    // '빈 바닥에 빛 놓기' 버튼 -> 빈 바닥 상태 확인
    await dPage.locator('[data-gifts-action="floor"]').click();
    assert.strictEqual(await dPage.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'none');

    // 방향 버튼으로 위로 이동 -> rejoice 영역 도달 후 Enter로 담기
    for (let i = 0; i < 4; i += 1) {
      await dPage.locator('[data-gifts-nudge="up"]').click();
    }
    assert.strictEqual(await dPage.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'rejoice');
    await dPage.locator('[data-gifts-board]').focus();
    await dPage.keyboard.press('Enter');
    assert.deepStrictEqual(await dPage.evaluate(() => window.BO_DAVID.debug.state().templeGifts.shots), ['rejoice']);

    // 키보드 ArrowLeft로 빈 공간 이동 확인 후 기존 move/take로 완주
    await dPage.keyboard.press('ArrowLeft');
    await dPage.keyboard.press('ArrowLeft');
    assert.strictEqual(await dPage.locator('[data-gifts-board]').getAttribute('data-beam-target'), 'none');

    await dPage.locator('[data-gifts-action="move"]').click();
    await dPage.locator('[data-gifts-action="take"]').click();
    await dPage.locator('[data-gifts-action="move"]').click();
    await dPage.locator('[data-gifts-action="take"]').click();
    await dPage.locator('[data-choice="gold-silver"]').click();
    await dPage.locator('[data-discovery="D09"]').waitFor({ state: 'visible' });

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_LIGHT_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
