// Restore a real old puzzle after closing the entire Chromium process and changing the site files.
const {chromium}=require('playwright');
const {serve}=require('../../../tools/test/third/site-server');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises');
const [oldSite,newSite,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const profile=await fs.mkdtemp(path.join(out,'profile-'));
  const open=()=>chromium.launchPersistentContext(profile,{headless:true,viewport:{width:320,height:568},isMobile:true,hasTouch:true,args:['--disable-webgl']});
  let server=await serve(oldSite),ctx;
  try{
    ctx=await open();
    let p=ctx.pages()[0];
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')));
    const tap=name=>p.getByRole('button',{name,exact:true}).tap();
    await p.goto(server.url);await p.locator('#title-main').tap();await p.locator('.tier').first().tap();await p.locator('.char').nth(1).tap();
    await tap('출발 준비 완료');await p.locator('#hub-goshen').tap();
    await p.waitForFunction(()=>/3D|수첩/.test(document.querySelector('#rd-toast')?.textContent)&&!document.querySelector('#village-shell')?.open);
    await p.locator('[data-go=e]').tap();await p.locator('#rd-act').tap();await tap('손으로 고르게 누르기');
    for(const side of ['오른쪽','왼쪽','가운데'])await tap(side+' 흙 누르기');
    await p.locator('#rd-dialog').waitFor({state:'hidden'});
    const old=await read();
    assert(old.s.loaded&&old.undo.length);
    await p.screenshot({path:path.join(out,'old.jpg')});
    await ctx.close();ctx=null;
    const port=Number(new URL(server.url).port);server.close();server=await serve(newSite,port);
    ctx=await open();p=ctx.pages()[0];await p.goto(server.url);
    if(await p.locator('#title-main').isVisible())await p.locator('#title-main').tap();
    await p.locator('#hub-goshen').waitFor();const player=await p.locator('.hub-head .who').innerText();assert.match(player,/휴/);
    await p.locator('#hub-goshen').tap();await p.locator('#rd-act').waitFor();
    const restored=await read();
    for(const key of ['s','i','gear','entries','undo'])assert.deepEqual(restored[key],old[key],key);
    await p.screenshot({path:path.join(out,'new.jpg')});await p.locator('#rd-undo').tap();
    assert.equal((await read()).s.loaded,false);
    await fs.writeFile(path.join(out,'restart.json'),JSON.stringify({player,old,restored,afterUndo:await read()},null,2));
    console.log('구판에서 적재 → 브라우저 프로세스 종료 → 같은 주소·프로필에서 ZIP 재개 → 실제 되돌리기 성공');
  }finally{if(ctx)await ctx.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
