#!/usr/bin/env node
/**
 * D05 내가 꾸며 건네는 헤브론 기억판 전용 오프라인 조작 검증 (david-observe-deal)
 * 사용법: node web/david/tests/observe-deal.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function openD05Solved(page) {
  await page.evaluate(() => {
    const key = window.BO_DAVID.debug.storageKey;
    const st = window.BO_DAVID.debug.state();
    st.view = 'scene';
    st.sceneId = 'D05';
    st.step = 'memory';
    st.hebronCards = { layout: 0, found: ['town', 'judah', 'elders'], picture: null, clue: null, kept: null, phase: 'pairs' };
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-action="open-deal"]').waitFor({ state: 'visible' });
}

async function readDealOrder(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('[data-deal-slot]')).map(el => el.getAttribute('data-deal-id')));
}

async function solveAllPairsByOrder(page) {
  const { pictureOrder, clueOrder } = await page.evaluate(() => {
    const st = window.BO_DAVID.debug.state().hebronCards;
    const deck = document.querySelector('.hm-deck');
    const picOrder = (deck.getAttribute('data-picture-order') || '').split(',');
    const layouts = [
      ['elders', 'town', 'judah'],
      ['town', 'judah', 'elders'],
      ['elders', 'judah', 'town'],
      ['judah', 'elders', 'town']
    ];
    return { pictureOrder: picOrder, clueOrder: layouts[st.layout] };
  });
  for (let pSlot = 0; pSlot < pictureOrder.length; pSlot += 1) {
    const id = pictureOrder[pSlot];
    const cSlot = clueOrder.indexOf(id);
    await page.locator(`.hm-card[data-kind="picture"][data-slot="${pSlot}"]`).click();
    await page.locator(`.hm-card[data-kind="clue"][data-slot="${cSlot}"]`).click();
  }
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
    await openD05Solved(page);

    // 꾸미기 열기
    await page.locator('[data-action="open-deal"]').click();
    await page.locator('[data-deal-box]').waitFor({ state: 'visible' });
    const initialOrder = await readDealOrder(page);
    assert.deepStrictEqual(initialOrder, ['town', 'judah', 'elders']);

    // 같은 자리 두 번 누르기 -> 선택 해제, 배치 불변
    await page.locator('[data-deal-slot="0"]').click();
    assert.strictEqual(await page.locator('[data-deal-slot="0"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-deal-slot="0"]').click();
    assert.strictEqual(await page.locator('[data-deal-slot="0"]').getAttribute('aria-pressed'), 'false');
    assert.deepStrictEqual(await readDealOrder(page), initialOrder, '같은 자리 두 번이면 순서가 바뀌지 않아야 합니다.');

    // 다른 두 자리(0번, 2번) 누르기 -> 맞바뀜
    await page.locator('[data-deal-slot="0"]').click();
    await page.locator('[data-deal-slot="2"]').click();
    const swappedOrder = await readDealOrder(page);
    assert.deepStrictEqual(swappedOrder, ['elders', 'judah', 'town'], '0번과 2번이 맞바뀌어야 합니다.');

    // 바꾼 뒤 취소(되돌리기) -> 원래 자리로 복귀
    await page.locator('[data-action="deal-undo"]').click();
    assert.deepStrictEqual(await readDealOrder(page), initialOrder, '취소하면 원래 순서로 돌아와야 합니다.');

    // 다시 다른 두 자리(0번, 1번) 맞바꾼 뒤 스크린샷
    await page.locator('[data-deal-slot="0"]').click();
    await page.locator('[data-deal-slot="1"]').click();
    const finalCustomOrder = await readDealOrder(page);
    assert.deepStrictEqual(finalCustomOrder, ['judah', 'town', 'elders']);
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, 'D05_내가꾸민기억판.png'), fullPage: false });
    }

    // 뒷면으로 덮어 건네기 -> 모든 카드가 뒷면이고 앞면이 숨겨져 있어야 함
    await page.locator('[data-action="deal-cover"]').click();
    await page.locator('.hm-deck').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.hm-deck').getAttribute('data-picture-order'), 'judah,town,elders');
    assert.strictEqual(await page.locator('.hm-front:visible').count(), 0, '건넨 직후 앞면이 노출되면 안 됩니다.');
    assert.strictEqual(await page.locator('.hm-back:visible').count(), 6, '건넨 직후 6장 모두 뒷면이어야 합니다.');

    // 새로고침 뒤에도 답(앞면)이 노출되지 않고 커스텀 배치가 유지되는지 확인
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.hm-deck').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.hm-deck').getAttribute('data-picture-order'), 'judah,town,elders', '새로고침 후 커스텀 배치 유지');
    assert.strictEqual(await page.locator('.hm-front:visible').count(), 0, '새로고침 후 앞면이 노출되면 안 됩니다.');
    assert.strictEqual(await page.locator('.hm-back:visible').count(), 6, '새로고침 후 6장 모두 뒷면이어야 합니다.');

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 새 배치로 세 짝 모두 맞추기 -> 기존 질문·장절·다음 장면(D06) 진입 확인
    await solveAllPairsByOrder(page);
    await page.locator('.hm-question').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.hm-count').innerText(), '3 / 3짝');
    await page.locator('[data-choice="judah"]').click();
    await page.locator('[data-choice="israel-elders-next"]').click();
    await page.locator('[data-action="next-scene"]').click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D06');

    // 옛 저장(customPicture/dealMode 없는 저장) 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D05',
        step: 'memory',
        hebronCards: { layout: 1, found: ['town'], picture: null, clue: null, kept: null, phase: 'pairs' }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.hm-deck').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('.hm-count').innerText(), '1 / 3짝');

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 조작 검증 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await openD05Solved(dPage);

    await dPage.locator('[data-action="open-deal"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.locator('[data-deal-slot="1"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.locator('[data-deal-slot="2"]').focus();
    await dPage.keyboard.press('Enter');
    assert.deepStrictEqual(await readDealOrder(dPage), ['town', 'elders', 'judah']);
    await dPage.locator('[data-action="deal-cover"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.locator('.hm-deck').waitFor({ state: 'visible' });
    assert.strictEqual(await dPage.locator('.hm-front:visible').count(), 0);
    assert.strictEqual(await dPage.locator('.hm-deck').getAttribute('data-picture-order'), 'town,elders,judah');

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_DEAL_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
