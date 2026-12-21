'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function checkGame(base, desktop = false) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'],
  });
  try {
    const context = await browser.newContext({
      viewport: desktop ? {width: 1280, height: 800} : {width: 390, height: 844},
      isMobile: !desktop, hasTouch: !desktop, locale: 'ko-KR',
    });
    const errors = [];
    context.on('page', (page) => {
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      });
    });
    const press = loc => desktop ? loc.click() : loc.tap();
    const page = await context.newPage();
    await page.goto(base.href, {waitUntil: 'domcontentloaded'});
    await press(page.getByRole('button', {name: '탐험 시작', exact: true}).first());
    await page.getByRole('heading', {name: '몇 살 탐험대인가요?'}).waitFor();
    await press(page.locator('.tier').first());
    await press(page.locator('.char').nth(1));
    await press(page.getByRole('button', {name: '출발 준비 완료', exact: true}));
    await page.locator('#hub-goshen').waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).char), 'hyu');
    await press(page.locator('#hub-goshen'));
    await page.locator('#village-shell[open][data-state="ready"]').waitFor({timeout: 90000});
    const village = page.frameLocator('#village-frame');
    await village.locator('#gs-field:not([hidden])').waitFor();
    const rendered = await village.locator('#gs-me').evaluate(img => img.naturalWidth > 0 && !img.hidden);
    assert(rendered, 'Selected friend must render in the live village');
    await page.close();
    const resumed = await context.newPage();
    await resumed.goto(base.href, {waitUntil: 'domcontentloaded'});
    await press(resumed.getByRole('button', {name: '이어서 탐험하기', exact: true}));
    await resumed.locator('#hub-goshen').waitFor();
    assert.deepEqual(errors, []);
    console.log((desktop ? 'Windows launcher desktop Chrome' : 'Live Chromium mobile simulation') + ': start, age 8–10, Hyu, timeline, rendered 3D village, close, reopen, resume.');
  } finally {
    await browser.close();
  }
}

module.exports = {checkGame};
