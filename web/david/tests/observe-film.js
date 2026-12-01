#!/usr/bin/env node
/**
 * D06 온우의 행렬 영상 책갈피 전용 오프라인 조작 검증 (david-observe-film)
 * 사용법: node web/david/tests/observe-film.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const htmlArg = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../../dist/david.html');
const shotDir = process.argv[3] ? path.resolve(process.argv[3]) : null;

async function setScrubber(page, sec) {
  await page.locator('[data-film-scrubber]').evaluate((el, value) => {
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, sec);
}

async function openD06(page) {
  await page.evaluate(() => {
    const key = window.BO_DAVID.debug.storageKey;
    const st = window.BO_DAVID.debug.state();
    st.view = 'scene';
    st.sceneId = 'D06';
    st.step = 'choose';
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-field="D06"]').waitFor({ state: 'visible' });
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
    await openD06(page);

    // D06 수정된 본문 표현 유지 확인
    const d06TeamNote = await page.locator('[data-team-note="D06"]').innerText();
    assert(d06TeamNote.includes('궤가 다윗 성으로 올라오고 있어!'), 'D06 수정된 본문 표현이 유지되어야 합니다.');
    assert(!d06TeamNote.includes('청색'), 'D06 주인공 말에 청색 천 표현이 없어야 합니다.');

    // 영상 패널 열기 & 메타데이터 로드 대기
    await page.locator('.lookout-film summary').click();
    await page.locator('[data-film-deck]').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 2;
    });

    // 재생 -> 멈춤 -> 1.5초에 1번 책갈피 꽂기
    await page.locator('[data-film-action="toggle-play"]').click();
    await page.waitForTimeout(120);
    await setScrubber(page, 1.5);
    await page.locator('[data-film-action="add-mark"]').click();
    assert.strictEqual(await page.locator('[data-film-mark]').count(), 1, '1번 책갈피가 꽂혀야 합니다.');
    assert.strictEqual(await page.locator('[data-film-mark="0"]').getAttribute('data-film-mark-time'), '1.5');

    // 같은 순간 두 번 누르기 -> 책갈피 개수 증가 안 함
    await page.locator('[data-film-action="add-mark"]').click();
    assert.strictEqual(await page.locator('[data-film-mark]').count(), 1, '같은 순간 중복 꽂기는 개수가 늘지 않아야 합니다.');
    const dupMsg = await page.locator('[data-film-status]').innerText();
    assert(dupMsg.includes('같은 순간'), '중복 순간 안내 문구가 나와야 합니다: ' + dupMsg);

    // 서로 다른 순간(4.5초)에 2번 책갈피 꽂기
    await setScrubber(page, 4.5);
    await page.locator('[data-film-action="add-mark"]').click();
    assert.strictEqual(await page.locator('[data-film-mark]').count(), 2, '책갈피 2개가 꽂혀야 합니다.');
    assert.strictEqual(await page.locator('[data-film-mark="1"]').getAttribute('data-film-mark-time'), '4.5');
    assert.strictEqual(await page.locator('[data-film-pin]').count(), 2, '트랙 위 핀 2개가 보여야 합니다.');

    // 1번 책갈피 눌러 1.5초 프레임으로 되돌아가기
    await page.locator('[data-film-mark="0"]').click();
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - 1.5) < 0.3;
    });
    assert.strictEqual(await page.locator('[data-film-mark="0"]').getAttribute('aria-pressed'), 'true');

    // 하나만 교체하기: 6.0초로 이동 -> 2번 책갈피만 교체(1번 1.5초 유지)
    await setScrubber(page, 6.0);
    await page.locator('[data-film-replace="1"]').click();
    assert.strictEqual(await page.locator('[data-film-mark="0"]').getAttribute('data-film-mark-time'), '1.5', '1번 책갈피는 그대로 유지');
    assert.strictEqual(await page.locator('[data-film-mark="1"]').getAttribute('data-film-mark-time'), '6', '2번 책갈피만 6.0초로 교체');

    // 2번 책갈피 눌러 6.0초로 복귀 확인
    await page.locator('[data-film-mark="0"]').click();
    await page.locator('[data-film-mark="1"]').click();
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - 6.0) < 0.3;
    });

    if (shotDir) {
      await page.locator('[data-film-deck]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(shotDir, 'D06_영상책갈피.png'), fullPage: false });
    }

    // 320x568 가로 넘침 + 회전(568x320) + 새로고침 복원 + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-film-mark="1"]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-film-mark="0"]').getAttribute('data-film-mark-time'), '1.5');
    assert.strictEqual(await page.locator('[data-film-mark="1"]').getAttribute('data-film-mark-time'), '6');

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 기존 두 자리 기록·겹치기·장절 확인 -> 일지 기록 -> 다음 장면(D07) 진입
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('[data-field-action="side-1"]').click();
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('.field-overlay input[type="range"]').evaluate((el) => {
      el.value = '50';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const evidenceText = await page.locator('.field-evidence').innerText();
    assert(evidenceText.includes('삼하 6:12–13') && evidenceText.includes('삼하 6:17'), '기존 두 자리 장절이 열려야 합니다.');
    await page.locator('[data-field-action="keep-views"]').click();
    await page.locator('[data-action="next-scene"], [data-action="journey-next"]').first().click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D07');

    // 완료 후 D06 재입장 시 책갈피 2개 복원 확인
    await openD06(page);
    const reopenedState = await page.evaluate(() => window.BO_DAVID.debug.state().lookout.bookmarks);
    assert.strictEqual(reopenedState.length, 2, '완료 후 재입장 시 저장된 책갈피 2개가 복원되어야 합니다.');
    assert.strictEqual(reopenedState[0].time, 1.5);
    assert.strictEqual(reopenedState[1].time, 6);

    // 옛 저장(bookmarks/filmOpen/filmTime 없는 저장) 호환 확인
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      localStorage.setItem(key, JSON.stringify({
        view: 'scene',
        sceneId: 'D06',
        step: 'choose',
        lookout: { side: 1, notes: [0], slide: 10, finished: false }
      }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-field="D06"]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.evaluate(() => window.BO_DAVID.debug.state().lookout.side), 1);

    // 영상 재생 불가(error 이벤트) 대체 경로: 정지 그림 두 자리 놀이로 끝까지 진행 가능 확인
    await page.locator('.lookout-film summary').click();
    await page.locator('.lookout-film video').evaluate((v) => {
      v.dispatchEvent(new Event('error'));
    });
    await page.locator('[data-film-fallback]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-film-action="add-mark"]').isDisabled(), true);
    // 영상이 안 열려도 두 자리 기록 완료 가능
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('.field-overlay input[type="range"]').evaluate((el) => {
      el.value = '50';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.locator('[data-field-action="keep-views"]').click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().step === 'done');

    assert.strictEqual(errors.length, 0, '모바일 페이지 오류: ' + errors.join('; '));
    await mobileCtx.close();

    // ── 2) 보통 화면(1280x800) 키보드 대체 조작 검증 ──
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const dPage = await deskCtx.newPage();
    const dErrors = [];
    dPage.on('pageerror', (e) => dErrors.push(String(e)));

    await dPage.goto(fileUrl, { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(() => localStorage.clear());
    await openD06(dPage);
    await dPage.locator('.lookout-film summary').click();
    await dPage.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 2;
    });

    // +1초 버튼과 키보드 슬라이더(ArrowRight)로 위치 이동 후 책갈피 꽂기
    await dPage.locator('[data-film-step="1"]').click();
    const scrubber = dPage.locator('[data-film-scrubber]');
    await scrubber.focus();
    await dPage.keyboard.press('ArrowRight');
    await dPage.keyboard.press('ArrowRight');
    await dPage.locator('[data-film-action="add-mark"]').focus();
    await dPage.keyboard.press('Enter');
    assert.strictEqual(await dPage.locator('[data-film-mark]').count(), 1, '키보드로 1번 책갈피 꽂기');
    const mark0Time = Number(await dPage.locator('[data-film-mark="0"]').getAttribute('data-film-mark-time'));
    assert(mark0Time >= 1.1, '키보드 이동 시간이 반영되어야 합니다: ' + mark0Time);

    await dPage.locator('[data-film-step="1"]').click();
    await dPage.locator('[data-film-step="1"]').click();
    await dPage.locator('[data-film-action="add-mark"]').focus();
    await dPage.keyboard.press('Enter');
    assert.strictEqual(await dPage.locator('[data-film-mark]').count(), 2, '키보드로 2번 책갈피 꽂기');

    // 1번 책갈피 키보드 Enter로 그 프레임 복귀
    await dPage.locator('[data-film-mark="0"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.waitForFunction((expected) => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - expected) < 0.3;
    }, mark0Time);

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_FILM_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
