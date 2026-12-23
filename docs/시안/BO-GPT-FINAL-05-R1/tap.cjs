// Time one independent, trusted finger press after the village dialog has closed.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const [before, after, output] = process.argv.slice(2);

(async () => {
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const results = [];
  try {
    for (const [version, origin] of [['before',before], ['after',after]]) {
      const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      await page.goto(origin + '/index.html');
      await page.locator('#title-main').tap();
      await page.locator('.tier').first().tap();
      await page.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
      await page.locator('#hub-goshen').tap();
      const frame = page.frameLocator('#village-frame');
      const leave = frame.getByRole('link',{name:'원정 지도로 돌아가기',exact:true}).first();
      await leave.waitFor();
      const cdp = await page.context().newCDPSession(page);
      const nextPress = page.evaluate(() => new Promise(resolve => {
        const shell = document.querySelector('#village-shell');
        const observer = new MutationObserver(() => {
          if (shell.open) return;
          observer.disconnect();
          const time = performance.now();
          window.addEventListener('pointerdown', e => {
            window.testTouch = {delayMs:performance.now()-time, trusted:e.isTrusted, target:e.target.id};
          },{once:true,capture:true});
          const r = document.querySelector('#rd-menu').getBoundingClientRect();
          resolve({x:r.x+r.width/2,y:r.y+r.height/2});
        });
        observer.observe(shell,{attributes:true,attributeFilter:['open']});
      }));
      const [,point] = await Promise.all([leave.tap(),nextPress]);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(340);
      const row = await page.evaluate(version => ({version,...window.testTouch,
        menuOpened:document.querySelector('#rd-dialog').open}),version);
      assert(row.trusted && row.target==='rd-menu' && row.delayMs<250, JSON.stringify(row));
      assert.equal(row.menuOpened,version==='after',JSON.stringify(row));
      results.push(row);
      await page.close();
    }
    await fs.writeFile(output,JSON.stringify(results,null,2)+'\n');
    console.log(results,'no errors');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
