// Capture the actual title, friend, village, notebook, first delivery and restored page.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {observe, controls, frameOf, deliver} = require('../크리스마스_최종품질검증_GPT/verify.cjs');
const [url,out,id='choeon',record='still'] = process.argv.slice(2);
const names = {choeon:'최온',hyu:'휴',onwoo:'온우'};
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    ...(record==='video'?{recordVideo:{dir:out,size:{width:390,height:844}}}:{})});
  const page=await context.newPage(), errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(observe);
  const capture=async name=>{await page.waitForTimeout(550);await page.screenshot({path:path.join(out,name+'.jpg'),quality:85});};
  const button=(target,name)=>target.getByRole('button',{name,exact:true});
  try {
    await page.goto(url+'/index.html'); await page.locator('#title-main').waitFor();
    await capture('01-title');await page.locator('#title-main').tap();
    await page.locator('.tier').first().tap();
    await page.locator('.char').nth(Object.keys(names).indexOf(id)).tap();
    await capture('02-friend');await button(page,'출발 준비 완료').tap();
    await page.locator('#hub-goshen').waitFor();await capture('03-home');
    await page.locator('#hub-goshen').tap();const f=await frameOf(page);
    await f.locator('#gs-me[data-friend="'+id+'"]').waitFor();await capture('04-field');
    const thumb=await controls(page,f);
    await thumb.walk(-5.09,.90);await f.locator('#gs-action').tap();
    await capture('05-family');await button(f,'골목으로 걷기').tap();
    await thumb.walk(-1.8,0);await thumb.walk(0,0);
    await f.locator('#gs-action').tap();await button(f,'계속 걷기').tap();
    await thumb.walk(0,-1.8);await thumb.walk(3.3,-1.5);
    await f.locator('#gs-action').tap();await button(f,'수첩 모형 펴기').tap();
    await page.locator('#village-shell').waitFor({state:'hidden'});await capture('06-notebook');
    await button(page,'수레 밀기').tap();await page.waitForTimeout(400);if(await button(page,'수레 밀기').isVisible())await button(page,'수레 밀기').tap();await page.waitForFunction(()=>document.querySelector('#rd-act')?.textContent.includes('흙 다지기'));await page.locator('#rd-act').click();
    await button(page,'손으로 고르게 누르기').tap();
    await button(page,'가운데 흙 누르기').tap();await capture('07-mold');
    await button(page,'왼쪽 흙 누르기').tap();await button(page,'오른쪽 흙 누르기').tap();
    await capture('08-cart');await deliver(page);await capture('09-drying');
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')));
    const saved=await read();assert.equal(saved.s.delivered,true);
    await page.locator('#rd-act').tap();const back=await frameOf(page);
    await button(back,'다음 현장 준비하기').waitFor();await capture('10-journal');
    await button(back,'다음 현장 준비하기').tap();
    await page.locator('#village-shell').waitFor({state:'hidden'});
    await button(page,'관찰 렌즈').waitFor();await page.waitForTimeout(400);await button(page,'관찰 렌즈').click();await button(page,'다음 현장으로').click();
    await page.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();
    await page.reload();await page.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();
    assert((await read()).entries.length>=1);await capture('11-resume');
    assert.deepEqual(errors,[]);console.log(id,'실제 입력, 마을 관찰 2곳, 벽돌 운반, 기록, 재접속 통과');
  } catch(error) {await capture('failure');console.error((await page.locator('body').innerText()).slice(-800));throw error;} finally {
    const video=page.video();await context.close();
    if(video)await video.saveAs(path.join(out,'stage.webm'));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
