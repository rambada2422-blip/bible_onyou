// Follow the gold expedition button and observe which actual models join the first plague's scene.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const [origin, out] = process.argv.slice(2);
(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'GoshenWorld', {configurable:true, set(api) {
        const create = api.create;
        api.create = (...args) => {
          const models = window.BO3D.models;
          const build = models.goshenKid;
          window.observedParty = [];
          models.goshenKid = function(...params) {
            const child = build.apply(this, params);
            observedParty.push(child.group);
            return child;
          };
          try { return create.apply(api,args); }
          finally { models.goshenKid = build; }
        };
        Object.defineProperty(window,'GoshenWorld',{value:api});
      }});
    });
    const button = name => page.getByRole('button',{name,exact:true});
    await page.goto(origin + '/index.html');
    await button('온우 선택 화면 열기').tap();
    await page.locator('.tier').first().tap();
    await button('출발 준비 완료').tap();
    await page.locator('#campaign-open').tap();
    await page.locator('#campaign-continue').tap();
    await page.waitForURL(/goshen\.html\?mission=riverbank/, {waitUntil:'commit'});
    await page.waitForFunction(() => window.observedParty?.length === 3 && observedParty.every(g => g.parent?.isScene));
    await page.locator('#gs-stick .gs-coach-label').waitFor();
    const scene = await page.evaluate(() => ({
      selected:OnyouCampaign.selectedFriend().id,
      actor:document.querySelector('#gs-actor').textContent,
      models:observedParty.map(g => ({id:g.name,design:g.userData.design,visible:g.visible})),
      profile:JSON.parse(localStorage.getItem('bo_demo_v1')).char
    }));
    assert.equal(scene.selected, 'onwoo');
    assert.equal(scene.profile, 'onwoo');
    assert.deepEqual(scene.models.map(m => m.id), ['hyu','choeon','onwoo']);
    assert(scene.models.every(m => m.visible && m.design === 'nile-1213'));
    assert.deepEqual(errors, []);
    await page.screenshot({path:path.join(out,'첫째재앙-세동행.jpg'),quality:87});
    await fs.writeFile(path.join(out,'첫째재앙.json'),JSON.stringify(scene,null,2)+'\n');
    console.log(scene,'no errors');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
