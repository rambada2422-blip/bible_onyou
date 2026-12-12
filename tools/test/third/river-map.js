// WebGL이 없는 기기에서 실제 화면 입력으로 동료 선택과 전후 장비 연계를 확인한다.
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/river-map');
const ages=process.argv.slice(3).map(Number);
async function play(browser,root,k){
  const tier=['young','middle','older'][k];
  const size=[{width:320,height:568},{width:390,height:844},{width:568,height:320}][k];
  const video=process.env.RIVER_MAP_VIDEO;
  const page=await browser.newPage({viewport:size,isMobile:true,hasTouch:true,reducedMotion:k?'no-preference':'reduce',
    ...(video?{recordVideo:{dir:video,size}}:{})});
  page.setDefaultTimeout(16000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const q=sel=>page.locator(sel),button=name=>page.getByRole('button',{name,exact:true});
  const hit=loc=>k===2?loc.press('Enter'):loc.tap();
  const choice=n=>q('[data-friend="'+n+'"]');
  const modal=q('dialog[open]');
  let field,bag,tag;
  const shot=async id=>{
    await page.waitForTimeout(250);
    await page.screenshot({path:path.join(out,tier+'-'+tag+'-'+id+'.jpg'),quality:91});
    console.log(tier,tag,id,await field.getAttribute('data-x'),await field.getAttribute('data-z'));
  };
  const open=async (name,hash,start)=>{
    tag=name;
    await page.goto(root+'?tier='+tier+'&sound=off#'+hash);
    await hit(q('#'+start));
    await hit(name==='quay'?button('현장으로'):q('[data-'+name+'-next]'));
    await modal.waitFor({state:'hidden'});
    field=q(name==='quay'?'#world':'#'+name+'Field');
    bag=q(name==='quay'?'#bag':'#'+name+'Bag');
    assert.equal(await field.getAttribute('data-renderer'),'map');
    await shot('시작');
  };
  const friends=async()=>{
    await hit(bag);await hit(button('동료 고르기'));
    const sizes=await q('.map-friends button').evaluateAll(els=>els.map(el=>{
      const r=el.getBoundingClientRect();
      return [r.width,r.height,r.x,r.y,r.right<=innerWidth&&r.bottom<=innerHeight,el===document.activeElement];
    }));
    assert.equal(sizes.length,3);
    assert(sizes.every(([w,h,x,y,inside])=>w>=44&&h>=44&&x>=0&&y>=0&&inside),JSON.stringify(sizes));
    assert(sizes[0][5]);
    assert(await modal.evaluate(el=>el.scrollWidth-el.clientWidth<2));
    await shot('동료');
  };
  const move=async(key,axis,target)=>{
    await page.keyboard.down(key);
    try{
      await page.waitForFunction(([id,axis,target])=>Number(document.getElementById(id).dataset[axis])>=target,
        [await field.getAttribute('id'),axis,target]);
    }finally{await page.keyboard.up(key);}
  };
  const route=async()=>{
    if(k===2){
      await page.keyboard.press('Tab');
      assert(await choice(1).evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Enter');
    }else await hit(choice(1));
    await modal.waitFor({state:'hidden'});await shot('길');
  };
  try{
    await open('quay','quay','enter');
    if(!k){
      await page.touchscreen.tap(113,282);await modal.waitFor();
      assert.match(await modal.innerText(),/퀘스트 수첩/);await shot('온우');
      await hit(button('현장으로'));await page.touchscreen.tap(136,294);
      assert.match(await q('#message').innerText(),/나무 부두/);await shot('최온');
      await page.touchscreen.tap(290,353);await shot('이름표');
      assert.match(await q('#message').innerText(),/뱃사공/);
      assert.match(await q('#direction').innerText(),/뱃사공/);
    }
    await friends();await route();
    await move('ArrowDown','z',2.82);
    await move('ArrowRight','x',-1.38);
    assert.equal(await field.getAttribute('data-near'),'flax');
    await shot('아마끈');
    const hide=await q('#hide').boundingBox(),act=await q('#act').boundingBox();
    assert(hide.x+hide.width<=act.x);
    await page.keyboard.press('e');
    await hit(button('손목에 차기'));await shot('손목띠');
    const prior=Number(await field.getAttribute('data-x'));
    await page.reload();await hit(q('#enter'));await shot('복원');
    assert(Math.abs(prior-Number(await field.getAttribute('data-x')))<.2);
    await friends();assert.match(await modal.innerText(),/아마끈 손목띠/);await route();
    await open('frog','frogs','frogsOpen');
    await friends();assert.match(await modal.innerText(),/아마끈 손목띠/);await route();
    await friends();await hit(choice(2));await shot('수첩');
    assert.match(await modal.innerText(),/휴의 수첩/);
    await hit(button('현장으로'));
    await open('dust','dust8','dustOpen');
    await move('ArrowDown','z',2.24);await move('ArrowRight','x',-3.38);
    assert.equal(await field.getAttribute('data-near'),'bench');
    await friends();await hit(choice(0));await modal.waitFor();
    assert.match(await modal.innerText(),/작업대 아래/);
    await hit(button('현장으로'));await page.keyboard.press('e');await hit(button('현장으로'));await shot('등불');
    await open('pasture','pasture9','pastureOpen');
    await friends();assert.match(await modal.innerText(),/기름 등불/);await route();
    await hit(bag);await hit(button('등불로 수첩 읽기'));await modal.waitFor();await shot('등불수첩');
    await hit(button('현장으로'));
    assert.deepEqual(errors,[]);
  }catch(e){console.log(errors);await shot('중단');throw e;}
  finally{
    await page.close();
    if(video)await fs.rename(await page.video().path(),path.join(video,tier+'.webm'));
  }
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,proxy,args:['--disable-webgl']});
  try{
    const root=process.env.RIVER_MAP_ORIGIN||await gameOrigin(browser)+'/river-quay.html';
    for(const k of ages.length?ages:[0,1,2])await play(browser,root,k);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
