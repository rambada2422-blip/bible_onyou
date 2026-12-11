// 두 강변의 방문 순서·자기 사진 위 표적·세 연령의 본문 연결을 실조작으로 확인한다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');
const {recordFocus}=require('../goshen-focus');
const out=path.resolve(process.argv[2] || 'dist/check/riverbank');
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const key='bo_riverbank_v1';
const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
async function play(browser,origin,tier,index){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(22000);
  await p.addInitScript(()=>{
    window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(frame){borderProbe.frame=frame;options.onFrame(frame);}});
      }}});
    }});
  });
  let stick;
  try{
    await p.goto(origin+'/preview.html#home');
    await p.locator('#title-more > summary').tap(); // 2차-02: 처음 화면의 다른 입구는 '다른 탐험' 접기 안에 있다.
    await button(p,'첫째 재앙 · 강물과 강기슭 탐사').tap();
    await p.waitForURL('**/goshen.html?mission=riverbank');
    assert.equal(await p.locator('#goshen-world').getAttribute('aria-label'),'피로 변한 나일강과 애굽 사람들이 땅을 파는 강기슭');
    if(index===1)await button(p,'소리 끄기').tap();
    const start=Date.now();
    await button(p,tier).tap();
    await p.waitForFunction(()=>window.borderProbe.frame);
    stick=await joystick(p);
    async function go(place){
      const [x,z]={river:[-4,.5],bank:[4,.5],potter:[0,-1.3]}[place];
      return walkTo(p,stick,x,z,.4,place);
    }
    const first=index===1?'bank':'river',second=first==='bank'?'river':'bank';
    async function observe(place){
      await go(place);
      if(index===0)await p.screenshot({path:path.join(out,place+'.png')});
      await button(p,place==='river'?'강물 바라보기':'파낸 땅 살피기').tap();
      await recordFocus(p,{miss:index===0&&place==='river'});
      if(place==='river')assert.equal(await p.locator('#gs-title').innerText(),'피로 변한 나일강');
      // 손질-02: 출 7:24에 없는 '물항아리' 대신 본문대로 '강가를 두루 파 놓은 자리'.
      if(place==='bank'){const t=await p.locator('#gs-panel').innerText();assert(t.includes('강가를 두루 파 놓은 자리'),t);assert(!t.includes('물항아리'),t);}
      assert((await saved(p)).seen.includes(place));
      await button(p,'다시 걷기').tap();
    }
    await observe(first);
    const firstMs=Date.now()-start;
    await p.reload();await p.waitForFunction(()=>window.borderProbe.frame);
    assert.deepEqual((await saved(p)).seen,[first]);
    assert.equal(await p.locator('#gs-sound').getAttribute('aria-pressed'),String(index===1));
    await observe(second);
    if(index===1){
      await go('potter');await button(p,'토기장이의 손짓 보기').tap();
      await button(p,'손짓을 따라가기').tap();
    }
    await go('bank');await button(p,'강기슭 사진 찍기').tap();
    if(index===1)assert.equal(await p.locator('#gs-title').innerText(),'사람들은 왜 강 옆을 파서 물을 구했을까?');
    const shot=(await saved(p)).photo;
    assert(shot.image.startsWith('data:image/jpeg;') && shot.outline.length>4);
    await p.reload();
    if(index===0){
      const photo=button(p,'내 사진에서 사람들이 판 땅 짚기');
      await photo.tap({position:{x:4,y:4}});await p.getByText(/다시 살펴봐요/).waitFor();
      const x=shot.outline.reduce((s,v)=>s+v[0],0)/shot.outline.length;
      const y=shot.outline.reduce((s,v)=>s+v[1],0)/shot.outline.length;
      const r=await photo.boundingBox();await photo.tap({position:{x:r.width*x,y:r.height*y}});
    }else{
      await button(p,'출 '+(index===1?'7:17':'7:21')+' 읽기').tap();
      await button(p,'이 말씀을 사진에 연결').tap();await button(p,'사진과 말씀으로').tap();
      for(const ref of index===1?['7:24','7:21']:['7:17']){
        await button(p,'출 '+ref+' 읽기').tap();await button(p,'이 말씀을 사진에 연결').tap();
      }
    }
    await p.getByRole('heading',{name:'강기슭에 남긴 한 장'}).waitFor();
    assert.deepEqual((await saved(p)).reward,{part:'riverbank',entry:'riverbank-digging'});
    assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot.image);
    assert.equal(await p.locator('.gs-photo').getAttribute('alt'),'휴의 사진에 담긴, 애굽 사람들이 파낸 땅');
    const elapsed=Date.now()-start;
    assert(elapsed<300000);
    await p.setViewportSize({width:740,height:360});
    await button(p,'출 7:24 말씀 인장').tap();
    assert.equal(await p.locator('blockquote').innerText(), '애굽 사람들은 하수 물을 마실 수 없으므로 하숫가를 두루 파서 마실 물을 구하였더라');
    await button(p,'두루마리 닫기').tap();await p.setViewportSize({width:320,height:568});
    await p.reload();assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot.image);
    if(index===0){
      await p.screenshot({path:path.join(out,'family.png')});
      await p.addStyleTag({content:'html{font-size:150% !important}'});
      const paper=p.locator('.gs-river-panel .gs-sheet');
      await button(p,'출 7:24 말씀 인장').scrollIntoViewIfNeeded();
      assert(await paper.evaluate(n=>n.scrollWidth<=n.clientWidth+1 && n.scrollTop>0));
      await button(p,'출 7:24 말씀 인장').tap();await button(p,'두루마리 닫기').tap();
      assert.equal(await paper.evaluate(n=>n.scrollTop),0);
    }
    await button(p,'그 뒤 바로의 반응').tap();
    assert.equal(await p.locator('#gs-eyebrow').innerText(),'왕궁의 바로 · 출 7:22–23');
    // 2차-01: 같은 부두로 가는 단추가 둘이던 것을 하나로 ('나일강 부두 잠입 탐험'은 뺐다).
    assert.equal(await button(p,'나일강 부두 잠입 탐험').count(),0);
    if(index===0)await p.screenshot({path:path.join(out,'ending.png')}); // 손질-02: 강기슭 끝 단추 사진
    {
      // 2차-02: 강기슭 다음은 첫째 재앙의 두 번째 장소인 나일강 부두다. 부두를 마쳐야 둘째 재앙이 열린다.
      await button(p,'나일강 부두로').tap();
      await p.getByRole('heading',{name:'끊긴 물길'}).waitFor();
      assert.equal(new URL(p.url()).hash,'#quay');
      assert.equal(await p.locator('#frogsOpen').isVisible(),false,'부두를 마치기 전에는 둘째 재앙 입구가 없어야 함');
      assert.equal(await p.locator('#age'+index).getAttribute('aria-pressed'),'true');
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).sound),index!==1);
    }
    assert.deepEqual(errors,[]);
    console.log(tier,first,'→',second,'첫 기록',Math.round(firstMs/1000),'초, 가족 카드',Math.round(elapsed/1000),'초');
  }catch(error){
    console.error('마지막 화면',await p.locator('body').innerText(), '런타임 오류', errors);throw error;
  }finally{if(stick)await stick.dispose();await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{const origin=await gameOrigin(b);
    for(const [i,tier] of ['8~10세','11~13세','14~19세'].entries())await play(b,origin,tier,i);
    console.log('강기슭 조작·사진·말씀·가족 카드·복귀 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
