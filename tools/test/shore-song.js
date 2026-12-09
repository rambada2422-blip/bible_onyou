/* 홍해와 시간표에서 노래 장면으로 들어가 관찰 활동 후 같은 영상으로 돌아간다. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('./game-server');

async function check(browser, origin, route, viewport) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + route);
    await page.getByRole('button', { name: '탐험 시작' }).click();
    await page.locator('.tier').first().click();
    await page.getByRole('button', { name: '출발 준비 완료' }).click();
    if (route === '/preview.html') await context.setOffline(true);

    const menuBack = page.getByRole('button', { name: '출애굽기 시간표로 돌아가기' });
    await page.locator('[data-film="EX-12"]').click();
    const film = page.locator('.song-film');
    await page.waitForFunction(() => document.querySelector('.song-film')?.readyState >= 2);
    const metadata = await film.evaluate(v => ({
      length: v.duration, paused: v.paused,
      captions: Array.from(v.textTracks[0].cues, cue => [cue.startTime, cue.endTime])
    }));
    assert.equal(metadata.length, 18);
    assert.equal(metadata.paused, true);
    assert.deepEqual(metadata.captions, [[0, 6], [6, 12], [12, 18]]);
    assert.equal(await page.locator('.song-ref').innerText(), '출 15:1');

    await film.evaluate(v => { v.currentTime = 7.5; });
    await page.getByRole('heading', { name: '미리암의 소고' }).waitFor();
    assert.equal(await page.locator('.song-ref').innerText(), '출 15:20');
    const activity = page.getByRole('button', { name: '관찰 활동 열기' });
    await activity.click();
    await page.locator('.song-object').evaluate(img => img.decode());
    assert.ok(await page.locator('.song-object').evaluate(img => img.naturalWidth > 0 && !!img.alt));
    await page.getByRole('button', { name: '수금', exact: true }).click();
    assert.match(await page.getByRole('status').innerText(), /다시/);
    await page.getByRole('button', { name: '소고', exact: true }).click();
    assert.match(await page.getByRole('status').innerText(), /미리암/);
    await page.getByRole('button', { name: '영상으로 돌아가기' }).click();
    assert.equal(await activity.evaluate(el => el === document.activeElement), true);
    assert.ok(await film.evaluate(v => v.paused && Math.abs(v.currentTime - 7.5) < .15));

    await film.evaluate(v => { v.playbackRate = 3; return v.play(); });
    await page.getByRole('heading', { name: '춤과 노래로 화답하다' }).waitFor();
    assert.equal(await page.locator('.song-ref').innerText(), '출 15:20-21');
    await page.waitForFunction(() => document.querySelector('.song-film').ended);
    await page.getByRole('button', { name: '처음부터 다시 보기' }).click();
    await page.waitForFunction(() => {
      const v = document.querySelector('.song-film');
      return !v.paused && v.currentTime < 4;
    });
    await menuBack.click();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.film), 'EX-12');

    await page.locator('[data-film="EX-11"]').click();
    const nextFilm = page.getByRole('button', { name: '모세와 미리암의 노래', exact: true });
    assert.equal(await nextFilm.isVisible(), false);
    await page.locator('.sea-menu summary').click();
    await page.getByRole('button', { name: /바다 건너편의 아침/ }).click();
    await nextFilm.click();
    await page.waitForFunction(() => document.querySelector('.song-film')?.readyState >= 2);
    assert.equal(await page.locator('.song-ref').innerText(), '출 15:1');
    await menuBack.click();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.film), 'EX-11');
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ proxy });
  try {
    const origin = await gameOrigin(browser);
    await check(browser, origin, '/index.html', { width: 390, height: 844 });
    await check(browser, origin, '/preview.html', { width: 360, height: 640 });
    console.log('no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
