'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright-core');

const base = new URL(process.argv[2]);
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function getFile(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(90000)});
  assert.equal(response.status, 200, url.href);
  assert.equal(new URL(response.url).origin, base.origin, url.href);
  return Buffer.from(await response.arrayBuffer());
}

async function checkBundle() {
  const expectedManifest = process.env.SOURCE_MANIFEST_SHA256;
  const oldIndex = await getFile(new URL('../index.html', base));
  assert.equal(sha256(oldIndex), process.env.RELEASE_20261212_INDEX_SHA256, 'Original entrance changed');
  let manifest;
  // Pages edges may briefly return the preceding version or a 404.
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const contents = await getFile(new URL('manifest.json', base));
      assert.equal(sha256(contents), expectedManifest, 'Published manifest differs from the ZIP');
      manifest = JSON.parse(contents);
      break;
    } catch (error) {
      if (attempt === 9) throw error;
      await delay(8000);
    }
  }
  assert.equal(manifest.format, 1);
  assert(manifest.files.some(({file}) => file === 'index.html'));
  // .nojekyll configures GitHub Pages and is not a game asset.
  const assets = manifest.files.filter(({file}) => file !== '.nojekyll');
  let next = 0;
  async function checkNext() {
    while (next < assets.length) {
      const item = assets[next++];
      const url = new URL(item.file, base);
      assert.equal(url.origin, base.origin);
      assert(url.pathname.startsWith(base.pathname));
      const bytes = await getFile(url);
      assert.equal(bytes.length, item.bytes, item.file);
      assert.equal(sha256(bytes), item.sha256, item.file);
    }
  }
  await Promise.all(Array.from({length: 4}, checkNext));
  console.log('Original entrance intact. Verified ' + assets.length + ' live game files against ZIP manifest ' + expectedManifest);
}

async function checkGame() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl'],
  });
  try {
    const context = await browser.newContext({
      viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'ko-KR',
    });
    const errors = [];
    context.on('page', (page) => {
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      });
    });
    const page = await context.newPage();
    await page.goto(base.href, {waitUntil: 'domcontentloaded'});
    await page.getByRole('button', {name: '탐험 시작', exact: true}).first().tap();
    await page.getByRole('heading', {name: '몇 살 탐험대인가요?'}).waitFor();
    await page.locator('.tier').first().tap();
    await page.locator('.char').nth(1).tap();
    await page.getByRole('button', {name: '출발 준비 완료', exact: true}).tap();
    await page.locator('#hub-goshen').waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).char), 'hyu');
    await page.locator('#hub-goshen').tap();
    await page.locator('#village-shell[open][data-state="ready"]').waitFor({timeout: 90000});
    const village = page.frameLocator('#village-frame');
    await village.locator('#gs-field:not([hidden])').waitFor();
    const rendered = await village.locator('#gs-me').evaluate(img => img.naturalWidth > 0 && !img.hidden);
    assert(rendered, 'Selected friend must render in the live village');
    await page.close();
    const resumed = await context.newPage();
    await resumed.goto(base.href, {waitUntil: 'domcontentloaded'});
    await resumed.getByRole('button', {name: '이어서 탐험하기', exact: true}).tap();
    await resumed.locator('#hub-goshen').waitFor();
    assert.deepEqual(errors, []);
    console.log('Live Chromium mobile simulation: start, age 8–10, Hyu, timeline, rendered 3D village, close, reopen, resume.');
  } finally {
    await browser.close();
  }
}

(async () => {
  await checkBundle();
  await checkGame();
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, 'Verified [' + base.href + '](' + base.href + ') against the release ZIP, including game start, 3D and resume in a mobile Chromium simulation.\n');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
