const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const [origin,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true});
    const a=await ctx.newPage();
    const url=origin+'/goshen.html?mission=village';
    const read=p=>p.evaluate(()=>localStorage.getItem('onyou.goshen-village.v1'));
    await a.goto(url);await a.locator('#gs-stick').waitFor();
    const first=await read(a);assert(first);
    const other=await ctx.newPage();await other.goto(url);await other.locator('#gs-stick').waitFor();
    await other.waitForTimeout(2100);
    const stable=(await read(other))===first;
    await a.screenshot({path:path.join(out,'첫창.jpg'),quality:82});
    await fs.writeFile(path.join(out,'result.json'),JSON.stringify({stable}));
    assert(stable,'가만히 있는 두 창이 저장을 바꿈');
    assert(!await a.locator('#gs-panel[open]').count());
    await other.keyboard.down('ArrowRight');await other.waitForTimeout(600);await other.keyboard.up('ArrowRight');
    await a.getByText('다른 창에 새 마을 기록이 있어요',{exact:true}).waitFor();
    await other.waitForTimeout(2200); // Deceleration and the following autosave have finished.
    const moved=JSON.parse(await read(other));assert.notDeepEqual(moved.pos,JSON.parse(first).pos);
    await a.getByRole('button',{name:'최근 기록 열기'}).tap();
    await a.locator('#gs-stick').waitFor();const restored=JSON.parse(await read(a));
    assert.deepEqual(restored.pos,moved.pos);
    console.log('두 창 정지 시 원문 일치 · 걸어간 창의 위치를 다른 창에서 복구 · no errors');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
