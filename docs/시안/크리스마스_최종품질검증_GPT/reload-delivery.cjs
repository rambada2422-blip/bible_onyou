// Compare the release site and the standalone HTML under the same browser conditions.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { proxy } = require('../../../tools/test/game-server');

async function check(browser, address, age, output) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce'
  });
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(150000);
    await page.goto(address, { waitUntil: 'commit' });
    const startButton = page.locator('#title-main');
    await startButton.waitFor();
    const sound = page.locator('button.entry-sound');
    const original = await sound.getAttribute('aria-pressed');
    await sound.click();
    assert.notEqual(await sound.getAttribute('aria-pressed'), original);
    await sound.click();
    assert.equal(await sound.getAttribute('aria-pressed'), original);
    await startButton.click();
    await page.locator('.tier').nth(age).click();
    await page.locator('.char').nth((age + 1) % 3).click();
    await page.getByRole('button', { name: '출발 준비 완료', exact: true }).click();
    await page.locator('#campaign-open').click();
    const onward = page.locator('#campaign-continue');
    await onward.waitFor();
    const identity = page.locator('.hub-head .who');
    const selected = await identity.innerText();
    const format = address.startsWith('file:') ? 'standalone' : 'site';
    await page.screenshot({ path: path.join(output, format + '-' + age + '-before.jpg') });
    const start = Date.now();
    await page.reload({ waitUntil: 'commit' });
    const committed = Date.now() - start;
    await onward.waitFor();
    const visible = Date.now() - start;
    assert.equal(await identity.innerText(), selected);
    await page.waitForLoadState('load');
    assert.deepEqual(errors, []);
    return { format, selected, commit_ms: committed, continue_visible_ms: visible, load_observed_ms: Date.now() - start };
  } finally {
    await context.close();
  }
}

async function main() {
  const [site, standalone, destination] = process.argv.slice(2);
  assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(site).hostname));
  await fs.access(standalone);
  const output = path.resolve(destination);
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    proxy,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl']
  });
  const results = [];
  try {
    for (const address of [site, pathToFileURL(path.resolve(standalone)).href]) {
      for (const age of [0, 1]) {
        const row = await check(browser, address, age, output);
        results.push(row);
        console.log(JSON.stringify(row));
        await fs.writeFile(path.join(output, 'reload.json'), JSON.stringify(results, null, 2));
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
