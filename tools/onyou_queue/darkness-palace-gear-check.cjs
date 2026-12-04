const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(process.argv[2]);
const {gameOrigin, proxy} = require(path.join(root, 'tools/test/game-server.js'));

async function check(browser, url, reducedMotion) {
  const page = await browser.newPage({
    viewport: {width: 360, height: 740}, hasTouch: true, isMobile: true, reducedMotion
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', {name, exact: true});
  const lamp = page.locator('[data-tool=lamp]');
  const shade = page.locator('[data-tool=shade]');
  const inscription = page.locator('[data-inscription]');
  const launcher = page.getByRole('button', {name: /장비함/}).first();
  async function openIfOffered() {
    if (!await lamp.isVisible() && await launcher.isVisible() && await launcher.isEnabled()) {
      await launcher.tap();
    }
  }
  async function locked() {
    await openIfOffered();
    assert.equal(await lamp.isVisible(), false);
    assert.equal(await inscription.isVisible(), false);
  }
  async function readLampFixture(own, borrowed, returned = false) {
    await page.evaluate(({own, borrowed, returned}) => {
      localStorage.setItem('onyou.dust-yard.v1.1', JSON.stringify({lamp: own, kitReturned: returned}));
      localStorage.setItem('onyou.dust-yard.v1.0', JSON.stringify({lamp: borrowed, kitReturned: false}));
    }, {own, borrowed, returned});
    await page.reload();
    await page.locator('[data-darkness-view=light]').waitFor();
  }
  async function visitHomes() {
    await page.goto(url + '?field=darkness#palace-darkness');
    if (await page.locator('[data-darkness-view=sky]').isVisible()) {
      await page.locator('.palace-option').first().tap();
      await page.locator('.palace-film-play').tap();
      await button('두 거처 사진으로 확인하기').tap();
    }
    if (await page.locator('[data-darkness-view=room]').isVisible()) {
      await locked();
      await button('빛이 있는 거처로').tap();
    }
    await page.locator('[data-darkness-view=light]').waitFor();
  }

  try {
    // The ninth plague's own photo fallback keeps this check independent of the film server.
    await page.route('**/09.mp4', route => route.abort());
    await page.goto(url + '#palace-hail');
    await page.evaluate(() => {
      const app = window.BO.app2d;
      app.state.tier = 't2';
      app.state.char = 'hyu';
      app.save();
      localStorage.setItem('onyou.dust-yard.v1.1', JSON.stringify({lamp: true, kitReturned: false}));
    });
    await button('작업대 살피기').tap();
    await page.locator('[data-shade-action=take]').tap();
    await page.locator('[data-shade-action=wrap]').tap();
    assert.equal(await page.evaluate(() => BO.app2d.state.palace.hailShade), 'crafted');
    await visitHomes();
    await locked();
    await page.locator('[data-mark-bright-home]').tap();
    await openIfOffered();
    await lamp.waitFor();
    assert.equal(await inscription.isVisible(), false);
    await readLampFixture(false, true);
    await locked();
    await readLampFixture(false, false, true);
    await locked();
    await readLampFixture(true, false);
    await openIfOffered();
    await lamp.tap();
    assert.equal(await inscription.isVisible(), false);
    await shade.tap();
    assert.equal(await inscription.innerText(),
      '『탐험대 이야기』 밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.');
    await page.reload();
    await page.locator('[data-darkness-view=light]').waitFor();
    await openIfOffered();
    await inscription.waitFor();
    await button('애굽의 어두운 방').tap();
    await locked();
    await button('두 거처의 기록 · 출 10:23').tap();
    await page.waitForFunction(() => document.activeElement.dataset.verse === '10:23');
    await button('닫기').tap();

    await page.goto(url + '?field=workbench#palace-hail');
    if (!await page.locator('[data-shade-action=return]').isVisible()) {
      await button('작업대 살피기').tap();
    }
    await page.locator('[data-shade-action=return]').tap();
    assert.equal(await page.evaluate(() => BO.app2d.state.palace.hailShade), 'returned');
    await visitHomes();
    await locked();
    assert.deepEqual(errors, []);
    console.log(url.split('/').at(-1), '08 등불·11 가리개 연결, 표식·반납·복원·출 10:23 확인');
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({proxy});
  try {
    const origin = await gameOrigin(browser);
    await check(browser, origin + '/index.html', 'no-preference');
    await check(browser, origin + '/preview.html', 'reduce');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
