// Switch the files, keeping the origin, browser context and real old save intact.
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../../../tools/test/third/site-server');
const [oldSite,newSite,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});let server=await serve(oldSite);
  const b=await chromium.launch({args:['--disable-webgl']});
  try {
    const p=await b.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const name=t=>p.getByRole('button',{name:t,exact:true});
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')));
    await p.goto(server.url);await p.locator('#title-main').tap();
    await p.locator('.tier').first().tap();await p.locator('.char').nth(1).tap();
    await name('출발 준비 완료').tap();await p.locator('#hub-goshen').tap();
    await p.waitForFunction(()=>/3D|수첩/.test(document.querySelector('#rd-toast')?.textContent)&&!document.querySelector('#village-shell')?.open);
    await p.locator('[data-go=e]').tap();await p.locator('#rd-act').tap();await name('손으로 고르게 누르기').tap();
    for(const side of ['오른쪽','왼쪽','가운데']) await name(side+' 흙 누르기').tap();
    await p.locator('#rd-dialog').waitFor({state:'hidden'});
    const old=await read();assert(old.s.loaded&&old.undo.length);
    await p.screenshot({path:path.join(out,'before.jpg')});await p.goto('about:blank');
    const port=Number(new URL(server.url).port);server.close();server=await serve(newSite,port);
    await p.goto(server.url);if(await p.locator('#title-main').isVisible())await p.locator('#title-main').tap();
    await p.locator('#hub-goshen').waitFor();assert.match(await p.locator('.hub-head .who').innerText(),/휴/);
    await p.locator('#hub-goshen').tap();await p.locator('#rd-act').waitFor();
    const restored=await read();
    for(const k of ['s','i','gear','entries','undo'])assert.deepEqual(restored[k],old[k],k);
    await p.screenshot({path:path.join(out,'after.jpg')});
    await p.locator('#rd-undo').tap();assert.equal((await read()).s.loaded,false);
    assert.deepEqual(errors,[]);console.log('같은 주소에서 구판 휴·8~10세 적재 수레, 장비, 기록과 되돌리기 일치 · 실제 되돌리기 성공 · no errors');
  }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
