// Compare the same build's single document and site document under the same local HTTP settings.
const {chromium} = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {serve} = require('../../../tools/test/third/site-server');
const [standalone,site,out] = process.argv.slice(2);

(async () => {
  await fs.mkdir(out,{recursive:true});
  const servers={single:await serve(standalone),site:await serve(site)};
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const results=[];
  try {
    for(const kind of ['single','site','site','single','single','site']) {
      const url=servers[kind].url+'preview.html';
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ko-KR'});
      try {
        const errors=[];
        context.on('weberror',e=>errors.push(e.error().message));
        const timings=[];
        for(const resume of [false,true]) {
          const page=await context.newPage();
          const cdp=await context.newCDPSession(page);
          await cdp.send('Performance.enable');
          await cdp.send('Network.enable');
          await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
          const start=Date.now();
          await page.goto(url,{waitUntil:'commit'});
          const action=page.getByRole('button',{name:resume?'이어서 탐험하기':'탐험 시작',exact:true}).first();
          await action.waitFor({state:'visible'});
          const visibleMs=Date.now()-start;
          await action.tap();
          if(!resume) {
            await page.locator('.tier').first().tap();
            await page.locator('.char').nth(1).tap();
            await page.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
          }
          await page.locator('#hub-goshen').waitFor({state:'visible'});
          assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).char),'hyu');
          const metrics=await cdp.send('Performance.getMetrics');
          const heap=metrics.metrics.find(m=>m.name==='JSHeapUsedSize');
          const transfer=await page.evaluate(()=>{
            const n=performance.getEntriesByType('navigation')[0];
            return {decoded:n.decodedBodySize,encoded:n.encodedBodySize};
          });
          timings.push({resume,visibleMs,hubJSHeapBytes:heap.value,...transfer});
          await page.close();
        }
        assert.deepEqual(errors,[]);
        results.push({kind,timings});
        await fs.writeFile(path.join(out,'전달형식.json'),JSON.stringify(results,null,2)+'\n');
      } finally {await context.close();}
    }
    console.log(results.map(r=>[r.kind,...r.timings.map(t=>t.visibleMs)]),'no errors');
  } finally {await browser.close();for(const server of Object.values(servers))server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
