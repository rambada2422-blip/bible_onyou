// Record the mobile touch path continuously, including a blocked cart and an undo.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {observe, controls, frameOf} = require('../크리스마스_최종품질검증_GPT/verify.cjs');
const [origin, out] = process.argv.slice(2);

async function run() {
  await fs.mkdir(out,{recursive:true});
  const b = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const ctx = await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
      recordVideo:{dir:out,size:{width:390,height:844}}});
    const p = await ctx.newPage();
    await p.addInitScript(observe);
    const button = (where,name) => where.getByRole('button',{name,exact:true});
    const tap = async (el, pause=800) => {await el.tap(); await p.waitForTimeout(pause);};
    const state = () => p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    const start=Date.now(), marks={};
    const mark = name => {marks[name]=+( (Date.now()-start)/1000 ).toFixed(2);};
    await p.goto(origin+'/index.html');
    await p.locator('#title-main').waitFor();mark('표지');
    await p.waitForTimeout(1200);await tap(p.locator('#title-main'));
    await tap(p.locator('.tier').first());
    await tap(p.locator('.char').first());mark('최온 선택');
    await tap(button(p,'출발 준비 완료'),1300);
    await tap(p.locator('#hub-goshen'));
    const f=await frameOf(p), stick=await controls(p,f);
    await f.locator('#gs-me[data-friend="choeon"]').waitFor();mark('마을');
    await p.waitForTimeout(1200);await stick.walk(-5.09,.90);
    await tap(f.locator('#gs-action'),1500);await tap(button(f,'골목으로 걷기'));
    await stick.walk(-1.8,0);await stick.walk(0,0);await tap(f.locator('#gs-action'),1200);
    await tap(button(f,'계속 걷기'));await stick.walk(0,-1.8);await stick.walk(3.3,-1.5);
    await tap(f.locator('#gs-action'));await tap(button(f,'수첩 모형 펴기'),1400);mark('수첩');
    await tap(button(p,'수레 밀기'));
    await tap(p.locator('#rd-act'));await tap(button(p,'손으로 고르게 누르기'));
    for(const side of ['가운데','왼쪽','오른쪽'])await tap(button(p,side+' 흙 누르기'));
    const original=await state();assert(original.loaded);
    const east=p.locator('[data-go=e]');
    await tap(east);const pushed=await state();assert.notDeepEqual(pushed.cart,original.cart);
    await tap(east,1400);assert.deepEqual((await state()).cart,pushed.cart);mark('담에 막힘');
    await tap(p.locator('#rd-undo'));assert.deepEqual((await state()).cart,original.cart);mark('되돌림');
    for(const d of 'esenwnee') await tap(p.locator('[data-go='+d+']'),380);
    assert((await state()).delivered);mark('운반 성공');
    await tap(p.locator('#rd-act'),1100);
    const back=await frameOf(p);await tap(button(back,'다음 현장 준비하기'));
    await tap(button(p,'관찰 렌즈'));await tap(button(p,'다음 현장으로'));
    await p.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();
    await p.reload();await p.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();mark('강둑 이어하기');
    await p.waitForTimeout(1500);
    assert.deepEqual(errors,[]);
    const v=p.video();await ctx.close();
    await v.saveAs(path.join(out,'first-trip.webm'));
    await fs.writeFile(path.join(out,'timeline.json'),JSON.stringify(marks,null,2));
    console.log('첫 선택·마을·수첩·막힘·되돌리기·운반·이어하기 연속 촬영 · no errors');
  } finally { await b.close(); }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
