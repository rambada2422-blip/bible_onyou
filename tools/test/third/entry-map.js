// 사용법: node tools/test/third/entry-map.js 결과폴더 [주소 또는 before]
// 새 브라우저에서 화면만 눌러 진입한다. 저장과 위치는 읽기만 한다.
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.resolve(process.argv[2] || 'dist/check/entry-map');
const mode = process.argv[3];
const sizes = [[320,568],[360,740],[390,844],[568,320],[844,390],[820,1180],[1366,768],[1920,1080]];
(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy, args:['--enable-unsafe-swiftshader']});
  const results = [], errors = [];
  try {
    const url = /^https?:/.test(mode) ? mode : await gameOrigin(browser) + '/index.html';
    for (const [width,height] of sizes) {
      const mobile = width < 1000;
      const key = width + 'x' + height;
      const context = await browser.newContext({ viewport:{ width,height }, isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(key + ' ' + error.message));
      const act = target => mobile ? target.tap() : target.click();
      const button = name => page.getByRole('button',{ name,exact:true });
      const record = {size:key};
      async function capture(name,target) {
        await page.evaluate(() => document.fonts.ready);
        if (target) {
          const box = await target.boundingBox();
          record[name] = [Math.round(box.y),Math.round(box.y + box.height),box.y >= 0 && box.y + box.height <= height];
          if (!mode && !record[name][2]) errors.push(key + ' 화면 밖 ' + name);
        }
        if (!mode) {
          const bad = await page.locator('#app > .screen').evaluate(root => [root,...root.querySelectorAll('button,summary,.hub-body,.title-actions')].filter(n => n.scrollWidth > n.clientWidth+2).map(n=>n.className));
          if (bad.length) errors.push(key + ' 가로 넘침 ' + name + ' ' + bad);
        }
        await page.screenshot({path:path.join(out,key+'-'+name+'.png'),animations:'disabled'});
      }
      try {
        await page.goto(url,{timeout:60000});
        const begin = button('탐험 시작');
        await begin.waitFor();
        await capture('01-처음',begin);
        await act(begin);
        const index = sizes.findIndex(a=>a[0]===width)%3;
        const other = (index+1)%3;
        await act(page.locator('.tier').nth(index));
        assert.equal(await page.locator('.char').nth(index).getAttribute('aria-pressed'),'true');
        const go = button('출발 준비 완료');
        await capture('02-추천',go);
        await act(page.locator('.char').nth(other));
        await act(go);
        const open = page.locator('#campaign-open');
        await open.waitFor();
        await capture('03-지도',open);
        record.chosen = await page.locator('.hub-head .who').innerText();
        record.waiting = await page.locator('#journey-list .st').filter({hasText:'준비 중'}).count();
        await act(open);
        const enter = page.locator('#campaign-continue');
        await capture('04-원정', enter);
        record.campaign = await page.locator('.hub-head .who').innerText();
        if (!mode) {
          assert.match(record.chosen,new RegExp(['최온','휴','온우'][other]));
          assert(record.campaign.includes(['8~10세','11~13세','14~19세'][index]));
          assert.equal(record.waiting,4);
        }
        results.push(record);
        console.log(key,JSON.stringify(record));
      } finally { await context.close(); }
    }
    assert.deepEqual(errors,[]);
  } finally {
    await fs.writeFile(path.join(out,'진입검사.json'),JSON.stringify({results,errors},null,2));
    await browser.close();
  }
})().catch(error=>{console.error(error); process.exitCode=1;});
