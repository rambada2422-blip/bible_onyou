// 8~10세 검증 고칠 곳 8의 3D 부분 (동시10-04): 3D 호렙 끝 화면이 아이에게 감수 업무를 말하지 않고,
// 열릴 날을 약속하지 않으며, 지금 갈 수 있는 곳(2D '열 재앙 원정', 출 7장부터)으로 실제로 데려가는지 본다.
// 한 파일 실행본(dist/preview3d.html)에서는 같은 폴더의 2D 실행본(preview.html)의 원정 화면(#campaign)으로 간다.
// 2D에서 '출애굽기 원정'은 다른 화면(expedition.html)의 이름이라 쓰지 않는다 (동시10-04 별도 검증).
// node tools/build.js && node tools/build3d.js && node tools/test/full/end-card3d.js dist/check/end-card3d
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const output = path.resolve(process.argv[2] || 'dist/check/end-card3d');
const ended = { stage: 'end', parts: 3, tier: 't1', ch: 'choeon', route: 'EX-01', dex: { sheep: '' }, clues: {}, muted: true };

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ proxy,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  try {
    const origin = await gameOrigin(browser);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(save => {
      window.BO3D_TEST = true;
      if (location.pathname.endsWith('preview3d.html')) localStorage.setItem('bo3d.save.v1', JSON.stringify(save));
    }, ended);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/preview3d.html');
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: '이어서 탐험하기', exact: true }).tap();
    const card = page.locator('.den3ov');
    await card.getByText('다음 시대로!', { exact: true }).waitFor();
    const text = await card.innerText();
    assert(!/감수|목사님/.test(text), '아이 화면에 감수 업무 문구가 남았다: ' + text);
    assert(!/곧 열려요|열립니다/.test(text), '열릴 날을 약속하면 안 된다');
    assert(text.includes('준비 중이에요'), '다음 장면이 준비 중임을 알려야 한다');
    assert(text.includes('출 3:13-4:17'), '다음 장면의 장절 표기는 그대로 둔다');
    assert(text.includes('열 재앙 원정(출애굽기 7장부터)'), '지금 갈 수 있는 곳의 이름과 시작 장을 알려야 한다');
    assert(!text.includes('출애굽기 원정'), "2D의 다른 화면 이름('출애굽기 원정')을 쓰면 안 된다");
    const go = card.getByRole('button', { name: '열 재앙 원정으로', exact: true });
    assert.equal(await go.isVisible(), true);
    for (const name of ['처음부터 다시', '다른 이름으로 가 보기']) assert.equal(await card.getByRole('button', { name, exact: true }).isVisible(), true, name);
    await page.screenshot({ path: path.join(output, 'end-card.png') });

    // 출발 단추가 실제로 2D 원정 화면을 연다 (동작 없는 단추가 남지 않는다).
    await go.tap();
    await page.waitForURL(/\/preview\.html#campaign$/);
    await page.locator('[data-campaign-mission]').first().waitFor({ timeout: 30000 });
    assert.match(await page.locator('main, body').first().innerText(), /열 재앙 원정/, "도착한 화면의 이름이 단추와 같다");
    await page.screenshot({ path: path.join(output, 'campaign-from-3d.png') });
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log('✅ 끝 화면: 감수 문구 없음, 준비 중 안내, 열 재앙 원정으로 → 2D 열 재앙 원정 화면 열림');
    console.log('3D 끝 화면 안내 · no errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
