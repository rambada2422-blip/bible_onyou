// Collect visible choice cards and all three actual Horeb speakers in a fresh profile.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { playBrickField } = require('../../../tools/test/bondage-field');
const [origin, out] = process.argv.slice(2);
const names = { choeon: '최온', hyu: '휴', onwoo: '온우' };

async function run() {
  await fs.mkdir(out, {recursive: true});
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: {width: 390, height: 844},
      deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const button = name => page.getByRole('button', {name, exact: true});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/index.html');
    await page.locator('#title-main').tap();
    await page.locator('.tier').first().tap();
    for (const [i, id] of Object.keys(names).entries()) {
      const choice = page.locator('.char').nth(i);
      await choice.tap();
      await choice.locator('img').evaluate(el => el.decode());
      await choice.screenshot({path: path.join(out, id+'-card.png')});
      await choice.locator('img').screenshot({path: path.join(out, id+'-pick.png')});
    }
    await page.screenshot({path: path.join(out, 'selection.jpg'), quality: 86});
    await button('출발 준비 완료').tap();
    await page.locator('[data-place=egypt]').tap();
    await playBrickField(page);
    await button('시간표로 돌아가기').tap();
    await page.locator('[data-place=horeb]').tap();
    const route = await page.evaluate(() => BO.content.route.options.find(o => o.to === 'EX-01').label);
    await button(route).tap();
    const speakers = new Set();
    async function recordSpeaker() {
      const say = page.locator('.say:visible').first();
      if (!await say.count()) return;
      const name = (await say.locator('b').innerText()).trim();
      const id = Object.keys(names).find(key => names[key] === name);
      if (!id || speakers.has(id)) return;
      const face = say.locator('img');
      assert(await face.evaluate(async (el, id) => {
        await el.decode();
        return el.currentSrc === new URL(BO.rasterURLs[id+'-avatar'], document.baseURI).href;
      }, id));
      await say.scrollIntoViewIfNeeded();
      await say.screenshot({path: path.join(out, id+'-dialogue.png')});
      await face.screenshot({path: path.join(out, id+'-face.png')});
      await page.screenshot({path: path.join(out, id+'-scene.jpg'), quality: 86});
      speakers.add(id);
    }
    await button('양 떼 살펴보기').waitFor();
    for (let i=0; i<22 && speakers.size<3; i++) {
      await recordSpeaker();
      if (speakers.size===3) break;
      const choices = [button('양 떼 살펴보기'), button('떨기나무 살펴보기'),
        page.locator('.find-word:not(.found)').first(), button('다음')];
      let moved = false;
      for (const item of choices) {
        if (await item.isVisible() && await item.isEnabled()) {
          await item.tap();
          moved = true;
          break;
        }
      }
      if (!moved) throw Error('다음 조작을 찾지 못했습니다. '+await page.locator('body').innerText());
    }
    assert.deepEqual([...speakers].sort(), Object.keys(names).sort());
    assert.deepEqual(errors, []);
    console.log('선택 전신 3명, 실제 호렙 대화 화자 3명, 모바일 390×844 · no errors');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode=1; });
