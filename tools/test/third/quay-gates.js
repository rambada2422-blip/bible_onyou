// node tools/test/third/quay-gates.js [사진 폴더] [통합 웹 기본 주소]
// 3D를 열지 않고 표지만 검사한다. 완료 조합을 대조할 때만 별도 브라우저 저장 사본을 쓴다.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/quay-gates');
const saveKey='onyou.nile-quay.v1';
const tier=['young','middle','older'];
const gates=['frogsOpen','dustOpen','pastureOpen'];
const covers={
  quay:['끊긴 물길','enter','bg/plague-water.jpg'],
  frogs:['개구리가 들어온 집','frogsOpen','bg/plague-frogs.jpg'],
  dust8:['티끌과 술객의 증언','dustOpen','palace-watch/shepherd.jpg'],
  pasture9:['두 목장의 기록','pastureOpen','palace-watch/cattle.jpg']
};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const portrait={width:390,height:844};
const shot=(page,name)=>page.screenshot({path:path.join(out,name+'.jpg'),quality:90});

async function cover(page,hash) {
  const [title,primary,file]=covers[hash||'quay'];
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
  assert(await page.locator('#'+primary+'.primary').isVisible());
  // 실제 표지 CSS에서 가리키는 그림을 디코딩하고 원본과 바이트까지 비교한다.
  const {src,width,height}=await page.locator('#landing').evaluate(async node=>{
    const src=getComputedStyle(node).backgroundImage.match(/url\("([^"]+)"\)/)[1];
    const img=new Image(); img.src=src;await img.decode();
    return {src,width:img.naturalWidth,height:img.naturalHeight};
  });
  const bytes=src.startsWith('data:')?Buffer.from(src.split(',')[1],'base64'):await (await page.request.get(src)).body();
  assert(width>0&&height>0);
  assert.equal(sha(bytes),sha(await fs.readFile(path.resolve(__dirname,'../../../web/assets',file))));
  console.log('표지',hash||'일반',file,width,height);
}

async function check(page,hash,age,sound,done=false,started=false){
  const actual=await page.evaluate(key=>{
    const state=JSON.parse(localStorage.getItem(key));
    return {
      hash:location.hash,tier:new URL(location.href).searchParams.has('tier'),
      soundParam:new URL(location.href).searchParams.has('sound'),
      selected:[...document.querySelectorAll('.age-select [aria-pressed=true]')].map(b=>b.id),
      age:state.age,sound:state.sound,done:state.slots[state.age].completed,
      action:document.querySelector('#enter').innerText,
      visible:[...document.querySelectorAll('.episode-actions button')].filter(b=>b.offsetWidth>0).map(b=>b.id),
      withKiln:!!document.body.dataset.kilnLookout,playing:window.quayProbe.playing,
      early:window.quayProbe.early
    };
  },saveKey);
  const visible=['enter'];
  if(hash!=='quay'||done){
    visible.push(...gates);
    if(actual.withKiln&&(!hash||hash==='quay'))visible.push('kilnOpen');
  }
  console.log(hash||'일반',actual.age,actual.action,actual.visible.join(','),'소리 설정',actual.sound,'재생',actual.playing);
  assert.deepEqual(actual,{
    hash:hash?'#'+hash:'',tier:false,soundParam:false,selected:['age'+age],
    age,sound,done,action:done?'부두 다시 둘러보기':started?'탐험 이어 하기':'부두로 들어가기',
    visible,withKiln:actual.withKiln,playing:0,early:[]
  });
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  const errors=[];
  try{
    const base=(process.argv[3]||await gameOrigin(browser)).replace(/\/$/,'');
    const file=base+'/river-quay.html';
    const openPage=async save=>{
      const storageState=save?{cookies:[],origins:[{origin:new URL(file).origin,
        localStorage:[{name:saveKey,value:JSON.stringify(save)}]}]}:undefined;
      const page=await browser.newPage({viewport:portrait,hasTouch:true,isMobile:true,storageState});
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{
        const probe=window.quayProbe={early:[],playing:0};
        document.addEventListener('playing',()=>probe.playing++,true);
        function sample(){
          if(document.readyState!=='loading')return;
          const ids=[...document.querySelectorAll('#landing button,#landing h1')].filter(b=>b.offsetWidth).map(n=>n.id||n.tagName);
          if(ids.length)probe.early.push(ids);
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      return page;
    };
    const page=await openPage();
    if(!process.argv[3]){
      // 원본은 부두 코드만 보류한 채 HTML이 먼저 그려진 순간을 재현한다.
      let release;
      const hold=new Promise(r=>{release=r;});
      await page.route('**/expedition/quay.js',async route=>{await hold;await route.continue();},{times:1});
      await page.goto(file+'?tier=young&sound=off#quay',{waitUntil:'commit'});
      try{
        await page.locator('#landing .brand').waitFor();
        await shot(page,'01-loading');
        assert.equal(await page.locator('#landing :is(h1,button):visible').count(),0);
      }finally{release();}
    }else await page.goto(file+'?tier=young&sound=off#quay',{waitUntil:'commit'});
    await page.getByRole('heading',{name:'끊긴 물길'}).waitFor();
    assert.equal(await page.locator('#frogsOpen').isVisible(),false);
    await check(page,'quay',0,false);
    if(!process.argv[3])assert.equal(await page.locator('#kilnOpen').count(),1);
    await cover(page,'quay');await shot(page,'02-quay');
    for(const [hash,age,sound] of [['frogs',2,true],['dust8',1,false],['pasture9',0,true],['',1,false]]){
      await page.goto(file+'?tier='+tier[age]+'&sound='+(sound?'on':'off')+(hash?'#'+hash:''));
      await cover(page,hash);await check(page,hash,age,sound);
      await shot(page,'03-'+(hash||'main'));
      const other=(age+1)%3;
      await page.locator('#age'+other).tap();await check(page,hash,other,sound);
      await page.reload();await check(page,hash,other,sound);
    }
    await page.close();
    console.log('이전 v1 저장을 둔 별도 사본');
    const old=await openPage({age:0,sound:true,slots:[{started:true,dock:true},{completed:true},{completed:'false'}]});
    await old.goto(file+'#quay');
    await check(old,'quay',0,true,false,true);
    await old.locator('#age1').press('Enter');
    await check(old,'quay',1,true,true);
    await shot(old,'04-complete');
    await old.reload();await check(old,'quay',1,true,true);
    await old.setViewportSize({width:568,height:320});
    await old.locator('#age2').tap();await check(old,'quay',2,true);
    await shot(old,'05-switched');
    await old.locator('#adult').tap();
    assert.match(await old.locator('#content').innerText(),/14~19세 · 시작 전/);
    await old.getByRole('button',{name:'닫기',exact:true}).tap();
    await old.locator('#age1').tap();await check(old,'quay',1,true,true);
    await shot(old,'06-restored');
    // 짧은 가로에서는 마지막 입구가 아래쪽에 있어도 키보드로 닿아야 한다.
    if(await old.locator('#kilnOpen').count()){
      await old.locator('#pastureOpen').focus();
      await old.keyboard.press('Tab');
      const kiln=old.locator('#kilnOpen');
      assert(await kiln.evaluate(n=>n===document.activeElement));
      const rect=await kiln.boundingBox();
      assert(rect.y>=0&&rect.y+rect.height<=320.5);
      console.log('작업장 입구 탭 초점',rect);
      await shot(old,'07-kiln');
    }
    await old.goto(file+'?tier=young&sound=off#quay');
    await check(old,'quay',0,false,false,true);
    await old.locator('#age1').tap();await check(old,'quay',1,false,true);
    await old.locator('#age0').tap();await old.reload();await check(old,'quay',0,false,false,true);
    assert.equal(await old.evaluate(key=>JSON.parse(localStorage.getItem(key)).slots[0].dock,saveKey),true);
    await old.close();assert.deepEqual(errors,[]);
    console.log('부두 표지와 입구 전환 통과');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
