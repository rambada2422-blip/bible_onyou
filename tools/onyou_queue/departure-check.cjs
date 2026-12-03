const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function check(root){
  const dir=path.resolve(root,'web/expedition');
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:360,height:640}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(dir,'departure-pack-preview.html')).href);
    assert.ok((await page.locator('body').innerText()).trim());
    assert.equal(await page.evaluate(()=>typeof window.DeparturePack?.open),'function');
    for(const viewport of [{width:360,height:640},{width:844,height:390}]){
      await page.setViewportSize(viewport);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.goto('about:blank');
    await page.setContent('<main id="pack"></main>');
    await page.clock.install();
    await page.addScriptTag({path:path.join(dir,'departure-pack.js')});
    const mount=(options)=>page.evaluate(options=>{
      window.reports=[];window.snapshot=null;
      window.DeparturePack.open(document.querySelector('#pack'),{...options,
        onReady:route=>window.reports.push(route),
        onChange:s=>{window.snapshot=JSON.parse(JSON.stringify(s));}
      });
    },options);
    const rootEl=page.locator('#pack');
    const start=rootEl.locator('[data-pack-start]');
    const tie=rootEl.locator('[data-pack-tie]');
    const reports=()=>page.evaluate(()=>window.reports);
    const options={phase:'after-call',tier:0,reducedMotion:false};
    await mount({phase:'night',tier:0});
    assert.equal((await rootEl.innerText()).trim(),'');
    for(const tier of [0,1,2]){
      await mount({...options,tier,reducedMotion:tier===2});
      await start.tap();
      // Tap inside the displayed window exactly when it opens, on the rendered touch control.
      const open=tie.and(page.locator('[data-pack-window="open"]'));
      await open.waitFor({state:'visible',timeout:8000});
      await open.tap();
      await rootEl.locator('[data-pack-route="near"]').waitFor();
      assert.deepEqual(await reports(),['near']);
      const saved=await page.evaluate(()=>window.snapshot);
      assert.ok(saved,'짐 정리 결과가 저장되지 않음');
      await mount({...options,tier,saved});
      await rootEl.locator('[data-pack-route="near"]').waitFor();
      assert.deepEqual(await reports(),[]);
    }
    await mount(options);
    await start.tap();
    await tie.and(page.locator('[data-pack-window="early"]')).tap();
    await rootEl.locator('[data-pack-route="long"]').waitFor();
    assert.deepEqual(await reports(),['long']);
    await mount(options);await start.tap();
    await page.clock.runFor(8100);
    await rootEl.locator('[data-pack-route="long"]').waitFor();
    assert.deepEqual(await reports(),['long']);
    await mount(options);await start.tap();await mount({phase:'night',tier:0});
    await page.clock.runFor(8100);
    assert.equal((await rootEl.innerText()).trim(),'');
    assert.deepEqual(await reports(),[]);
    assert.deepEqual(errors,[]);
    console.log('밤 잠금·세 연령 짐 타이밍·늦은 합류·무입력·복원·시간 취소 통과');
  }finally{await browser.close();}
}
check(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1;});
