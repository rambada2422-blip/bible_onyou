/* 두 시간표 입구와 장면 이동. 바이트 범위를 지원하지 않는 서버에서도 실제 영상 시각을 확인한다. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

async function check(browser, origin, pagePath) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + pagePath);
    await page.getByRole('button', { name: '탐험 시작' }).click();
    await page.locator('.tier').first().click();
    await page.getByRole('button', { name: '출발 준비 완료' }).click();
    if (pagePath === '/preview.html') await context.setOffline(true);
    await page.locator('[data-film="EX-10"]').click();
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    assert.equal(await page.locator('video').evaluate(v => v.paused), true);
    await page.locator('.sea-menu summary').click();
    await page.getByRole('button', { name: /바닷물이 돌아오다/ }).click();
    await page.waitForFunction(() => {
      const video = document.querySelector('video');
      return !video.paused && video.currentTime >= 35 && video.currentTime < 39;
    }, null, { timeout: 4000 });
    await page.getByRole('button', { name: '다음 장면' }).click();
    await page.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 10000 });
    await page.getByRole('button', { name: '처음부터 다시 보기' }).click();
    await page.waitForFunction(() => document.querySelector('video').currentTime < 2);
    await page.getByRole('button', { name: '출애굽기 시간표로 돌아가기' }).click();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.film), 'EX-10');
    await page.locator('[data-film="EX-11"]').click();
    await page.waitForFunction(() => {
      const v = document.querySelector('video');
      return v.readyState >= 2 && Math.abs(v.currentTime - 6) < 0.1;
    });
    assert.equal(await page.locator('.sea-caption h2').innerText(), '두 진영 사이');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    for (const route of ['/index.html', '/preview.html']) await check(browser, origin, route);
    console.log('no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
