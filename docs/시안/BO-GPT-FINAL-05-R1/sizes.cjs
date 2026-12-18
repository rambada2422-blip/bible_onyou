// Supplement the three rotation runs with the requested large, tablet and narrow portrait layouts.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const [origin,out] = process.argv.slice(2);

(async () => {
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const results=[];
    for(const [width,height] of [[360,800],[768,1024],[1024,768],[1366,768]]) {
      const context=await browser.newContext({viewport:{width,height},isMobile:width<1024,hasTouch:width<1366});
      try {
        const page=await context.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/index.html');
        await page.locator('#title-main').click();
        await page.locator('.tier').first().click();
        await page.getByRole('button',{name:'출발 준비 완료',exact:true}).click();
        await page.locator('#hub-goshen').click();
        const field=page.frameLocator('#village-frame');
        await field.locator('#gs-me[data-friend=choeon]').waitFor();
        const boxes=await field.locator('#gs-field').evaluate(() => {
          const {innerWidth:w,innerHeight:h} = window;
          return Object.fromEntries(['gs-stick','gs-action','gs-help','gs-sound','gs-task-box','gs-me'].map(id=>{
            const r=document.getElementById(id).getBoundingClientRect();
            return [id,{x:r.left,y:r.top,w:r.width,h:r.height,inView:r.width>0 && r.height>0 && r.left>=-.5 && r.top>=-.5 && r.right<=w+.5 && r.bottom<=h+.5}];
          }));
        });
        assert(Object.values(boxes).every(box=>box.inView),JSON.stringify({width,boxes}));
        assert.deepEqual(errors,[]);
        await page.waitForTimeout(650);
        await page.screenshot({path:path.join(out,width+'x'+height+'.jpg'),quality:80});
        results.push({width,height,boxes});
      } finally {await context.close();}
    }
    await fs.writeFile(path.join(out,'화면크기.json'),JSON.stringify(results,null,2)+'\n');
    console.log(results.map(r=>[r.width,r.height]),'no errors');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
