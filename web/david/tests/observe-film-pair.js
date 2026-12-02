#!/usr/bin/env node
/**
 * D06 내가 고른 행렬의 두 순간 전용 오프라인 조작 검증 (david-observe-film-pair)
 * 사용법: node web/david/tests/observe-film-pair.js <오프라인 dist/david.html 절대경로> [스크린샷 폴더]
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

async function setPairSlider(page, val) {
  await page.locator('[data-film-pair-slider]').evaluate((el, value) => {
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, val);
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

    await page.locator('.lookout-film summary').click();
    await page.locator('[data-film-deck]').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.readyState >= 1 && isFinite(v.duration) && v.duration > 2;
    });

    // 소리 끄기 토글 확인 (기본 무음 true -> 켬 -> 다시 끔)
    assert.strictEqual(await page.locator('[data-film-action="toggle-mute"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-film-action="toggle-mute"]').click();
    assert.strictEqual(await page.locator('[data-film-action="toggle-mute"]').getAttribute('aria-pressed'), 'false');
    await page.locator('[data-film-action="toggle-mute"]').click();
    assert.strictEqual(await page.locator('[data-film-action="toggle-mute"]').getAttribute('aria-pressed'), 'true');

    // 1) 책갈피 하나만 있을 때: 1번 프레임만 보이고 넘겨 보기 대기
    await setScrubber(page, 1.0);
    await page.locator('[data-film-action="add-mark"]').click();
    await page.locator('[data-film-pair-box]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-film-pair-box]').getAttribute('data-film-pair-ready'), 'false');
    assert.strictEqual(await page.locator('[data-film-pair-frame="0"]').isVisible(), true);
    assert.strictEqual(await page.locator('[data-film-pair-empty="1"]').isVisible(), true);
    assert.strictEqual(await page.locator('[data-film-pair-wipe]').isVisible(), false);

    // 2) 서로 다른 두 번째 시점(4.5초)에 2번 책갈피 꽂기 -> 실제 프레임 2개 캡처 및 넘겨 보기 열림
    await setScrubber(page, 4.5);
    await page.locator('[data-film-action="add-mark"]').click();
    await page.waitForFunction(() => {
      const c0 = document.querySelector('[data-pair-canvas="0"]');
      const c1 = document.querySelector('[data-pair-canvas="1"]');
      return c0 && c1 && c0.getAttribute('data-frame-captured') === 'true' && c1.getAttribute('data-frame-captured') === 'true';
    });
    assert.strictEqual(await page.locator('[data-film-pair-box]').getAttribute('data-film-pair-ready'), 'true');
    assert.strictEqual(await page.locator('[data-film-pair-wipe]').isVisible(), true);

    // 손잡이 밀어 한쪽에서 다른 쪽으로 넘겨 보기 (20% -> 80%)
    await setPairSlider(page, 20);
    assert.strictEqual(await page.locator('[data-film-pair-stage]').getAttribute('data-pair-mix'), '20');
    await setPairSlider(page, 80);
    assert.strictEqual(await page.locator('[data-film-pair-stage]').getAttribute('data-pair-mix'), '80');

    // 각 프레임을 누르면 원래 재생 시점으로 돌아가는지 확인
    await page.locator('[data-film-pair-frame="0"]').click();
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - 1.0) < 0.3;
    });
    await page.locator('[data-film-pair-frame="1"]').click();
    await page.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - 4.5) < 0.3;
    });

    // 한 쪽 교체(2번을 5.5초로 교체) -> 1번(1.0초)은 유지되고 2번만 5.5초로 갱신
    await setScrubber(page, 5.5);
    await page.locator('[data-film-replace="1"]').click();
    await page.waitForFunction(() => {
      const c1 = document.querySelector('[data-pair-canvas="1"]');
      return c1 && c1.getAttribute('data-frame-time') === '5.5';
    });
    assert.strictEqual(await page.locator('[data-film-pair-frame="0"]').getAttribute('data-film-pair-time'), '1');
    assert.strictEqual(await page.locator('[data-film-pair-frame="1"]').getAttribute('data-film-pair-time'), '5.5');

    if (shotDir) {
      await page.locator('[data-film-pair-box]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(shotDir, 'D06_두순간비교.png'), fullPage: false });
    }

    // 320x568 가로 넘침 + 회전(568x320) + 새로고침 복원 + 글자 150%
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(portraitOverflow <= 1, '320x568 가로 넘침: ' + portraitOverflow);

    await page.setViewportSize({ width: 568, height: 320 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(landscapeOverflow <= 1, '568x320 가로 넘침: ' + landscapeOverflow);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-film-pair-frame="1"]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-film-pair-frame="0"]').getAttribute('data-film-pair-time'), '1');
    assert.strictEqual(await page.locator('[data-film-pair-frame="1"]').getAttribute('data-film-pair-time'), '5.5');
    assert.strictEqual(await page.locator('[data-film-pair-stage]').getAttribute('data-pair-mix'), '80');
    assert.strictEqual(await page.locator('[data-film-action="toggle-mute"]').getAttribute('aria-pressed'), 'true');

    await page.setViewportSize({ width: 320, height: 568 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(zoomOverflow <= 1, '글자 150% 가로 넘침: ' + zoomOverflow);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });

    // 완료 후 다시 들어왔을 때 순서와 시간이 보존되는지 확인
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('[data-field-action="side-1"]').click();
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('.field-overlay input[type="range"]').evaluate((el) => {
      el.value = '50';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.locator('[data-field-action="keep-views"]').click();
    await page.locator('[data-action="next-scene"]').click();
    await page.waitForFunction(() => window.BO_DAVID.debug.state().sceneId === 'D07');

    await openD06(page);
    const savedMarks = await page.evaluate(() => window.BO_DAVID.debug.state().lookout.bookmarks);
    assert.deepStrictEqual(savedMarks.map(b => b.time), [1, 5.5], '재입장 시 순서와 시간이 보존되어야 합니다.');

    // 영상 실패 환경: 기존 정지 그림 경로가 살아 있고 처음부터 끝까지 진행 가능
    await page.evaluate(() => {
      const key = window.BO_DAVID.debug.storageKey;
      const st = window.BO_DAVID.debug.state();
      st.lookout.side = 0;
      st.lookout.notes = [];
      st.lookout.slide = 10;
      st.lookout.finished = false;
      st.lookout.filmOpen = true;
      localStorage.setItem(key, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('[data-field="D06"]').waitFor({ state: 'visible' });
    await page.locator('.lookout-film video').evaluate(v => v.dispatchEvent(new Event('error')));
    await page.locator('[data-film-fallback]').waitFor({ state: 'visible' });
    assert.strictEqual(await page.locator('[data-film-pair-box]').isVisible(), false, '영상 실패 시 비교판 대신 정지 그림 경로 안내');
    await page.locator('[data-field-action="trace"]').click();
    await page.locator('[data-field-action="side-1"]').click();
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
    await setScrubber(dPage, 1.2);
    await dPage.locator('[data-film-action="add-mark"]').click();
    await setScrubber(dPage, 4.2);
    await dPage.locator('[data-film-action="add-mark"]').click();
    await dPage.locator('[data-film-pair-slider]').waitFor({ state: 'visible' });

    // 키보드 슬라이더로 넘겨 보기 + 프레임 버튼 Enter 복귀
    await dPage.locator('[data-film-pair-slider]').focus();
    await dPage.keyboard.press('ArrowRight');
    await dPage.keyboard.press('ArrowRight');
    assert.strictEqual(await dPage.locator('[data-film-pair-stage]').getAttribute('data-pair-mix'), '60');
    await dPage.locator('[data-film-pair-frame="0"]').focus();
    await dPage.keyboard.press('Enter');
    await dPage.waitForFunction(() => {
      const v = document.querySelector('.lookout-film video');
      return v && v.paused && Math.abs(v.currentTime - 1.2) < 0.3;
    });

    assert.strictEqual(dErrors.length, 0, '데스크톱 페이지 오류: ' + dErrors.join('; '));
    await deskCtx.close();

    console.log('OBSERVE_FILM_PAIR_ALL_PASSED');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
