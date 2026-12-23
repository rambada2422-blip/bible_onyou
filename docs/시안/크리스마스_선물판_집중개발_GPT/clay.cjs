// Enter from the actual title. Compare after one press, then test direct, repeated and keyboard input.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [url,out,version] = process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async () => {
  const browser = await chromium.launch({args:['--disable-webgl']});
  try {
    for (const width of [320,390]) {
      const page = await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror',err=>errors.push(err.message));
      await page.goto(url+'/index.html'); await page.locator('#title-main').tap();
      await page.locator('.tier').first().tap(); await page.locator('.char').first().tap();
      await page.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
      await page.locator('#hub-goshen').tap();
      await page.locator('#rd-act').waitFor();
      await page.waitForFunction(()=>/3D|수첩/.test(document.querySelector('#rd-toast')?.textContent) && !document.querySelector('#village-shell')?.open);
      await page.locator('[data-go=e]').tap(); await page.locator('#rd-act').tap();
      const named = name => page.getByRole('button',{name,exact:true});
      const cart = () => page.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s);
      const before = await cart();
      await named('손으로 고르게 누르기').tap();
      let hit;
      if (version==='after') {
        const right=named('오른쪽 흙 누르기');
        hit = await right.boundingBox();
        assert(hit.width>=44 && hit.height>=44 && hit.y>=0 && hit.y+hit.height<=page.viewportSize().height);
        await page.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);
        await page.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);
        assert.equal(await page.locator('.rd-clay-mold button:disabled').count(),1);
        assert.deepEqual(await cart(),before);
      } else await named('흙을 한 겹 누르기').tap();
      await page.screenshot({path:path.join(out,width+'.jpg'),quality:90});
      await named('흙을 한 겹 누르기').tap();
      if (version==='after') await named('가운데 흙 누르기').press('Enter');
      else await named('흙을 한 겹 누르기').tap();
      await page.locator('#rd-dialog').waitFor({state:'hidden'});
      assert.equal((await cart()).loaded,true);
      await page.reload(); assert.equal((await cart()).loaded,true);
      await page.locator('#rd-undo').tap();
      assert.deepEqual((await cart()).cart,before.cart); assert.equal((await cart()).loaded,false);
      assert.deepEqual(errors,[]);
      console.log(JSON.stringify({width,hit,loadedAfterReload:true,undo:true,errors}));
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
