const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]);
const {gameOrigin,proxy}=require(path.join(root,'tools/test/game-server.js'));

async function explore(browser,url,viewport,reducedMotion){
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport,reducedMotion});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const button=name=>page.getByRole('button',{name,exact:true});
  const action=key=>page.locator('[data-shade-action="'+key+'"]');
  const gear=()=>page.evaluate(()=>window.BO.app2d.state.palace.hailShade || '');
  const marks=()=>page.evaluate(()=>window.BO.app2d.state.palace.hailMarks || {});
  const bench=async()=>{
    if(!await button('문간으로').isVisible())await button('작업대 살피기').tap();
  };
  try{
    await page.goto(url+'#palace-hail');
    await button('문간의 가축 살펴보기').waitFor();
    const before=await marks();
    assert.ok(!['cloth','crafted'].includes(await gear()));
    await bench();
    assert.ok(!await action('return').isVisible() || await action('return').isDisabled());
    await action('take').tap();
    assert.equal(await gear(),'cloth');
    await page.reload();await bench();
    assert.equal(await gear(),'cloth');
    await action('wrap').tap();
    assert.equal(await gear(),'crafted');
    assert.ok((await page.locator('body').innerText()).includes('작업대에서 찾은 천으로 등불 가리개를 만들었어요. 불빛을 좁게 모을 수 있어요.'));
    await button('문간으로').tap();
    await page.reload();await bench();
    assert.equal(await gear(),'crafted');
    await action('return').tap();
    assert.equal(await gear(),'returned');
    await button('문간으로').tap();await page.reload();
    assert.equal(await gear(),'returned');
    assert.deepEqual(await marks(),before,'장비가 우박 본편 관찰을 대신 기록함');
    await button('문간의 가축 살펴보기').tap();
    await page.waitForFunction(()=>document.activeElement.dataset.verse==='9:20');
    assert.deepEqual(errors,[]);
    console.log(url.split('/').at(-1),'천 수집·제작·재시작·반납·본문 복귀 통과');
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({proxy});
  try{
    const origin=await gameOrigin(browser);
    await explore(browser,origin+'/index.html',{width:360,height:640},'no-preference');
    await explore(browser,origin+'/preview.html',{width:844,height:390},'reduce');
  }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
