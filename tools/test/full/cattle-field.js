// 휴가 두 전망대에서 찍은 장면과 직접 놓은 표식을 새로고침 뒤에도 되찾는다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/cattle-field');
const spots={west:[-4.7,-.1],east:[4.8,-.1],strap:[-6.6,1.9],bench:[0,1],water:[1.9,-1.5],lookout:[5.95,2.45]};
async function test(browser,url,index){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(55000);
  const b=name=>p.getByRole('button',{name,exact:true});
  const h=name=>p.getByRole('heading',{name,exact:true}).waitFor();
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_cattle_field_v1')));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(info){borderProbe.frame=info;options.onFrame(info);}});
      }}});
    }});
    Object.defineProperty(window,'CattleSound',{configurable:true,set(api){
      Object.defineProperty(window,'CattleSound',{value:{...api,create(){borderProbe.audio=api.create();return borderProbe.audio;}}});
    }});
  });
  let stick;
  async function go(id){
    await p.waitForFunction(()=>window.borderProbe?.frame);
    // The pulley frame is solid at z=0. Cross the open travelling lane in front of it.
    const pos=await p.evaluate(()=>borderProbe.frame);
    if(pos.x*spots[id][0]<0||id==='water'&&pos.x<.8){
      await walkTo(p,stick,pos.x,1.05,.72);
      await walkTo(p,stick,spots[id][0],1.05,1.35);
    }
    await walkTo(p,stick,...spots[id],.42,id);
  }
  async function photo(id){
    await go(id);await b(({west:'서쪽 전망대 오르기',east:'동쪽 전망대 오르기',lookout:'샛길 전망대 오르기'})[id]).tap();
    if(index===1&&id==='west'){
      const original=await p.locator('.gs-photo').getAttribute('src');
      await p.reload();assert.equal(await p.locator('.gs-photo').getAttribute('src'),original);
    }
    await b('전망대 사진 찍기').tap();
  }
  async function attach(n){await b('출 9:'+n+' 읽기').tap();await h('출애굽기 9:'+n);await b('이 절을 기록에 붙이기').tap();}
  try{
    await p.goto(url+'/preview.html#home');await b('다섯째 재앙 · 두 목장의 기록').tap();await p.waitForURL('**/goshen.html?mission=cattle');
    if(index===1)await b('소리 끄기').tap();
    const age=['8~10세','11~14세','15~17세'][index];const start=Date.now();await b(age).tap();
    stick=await joystick(p);
    const first=index===2?'east':'west',second=index===2?'west':'east';
    await photo(first);const firstSeconds=(Date.now()-start)/1000;
    assert(firstSeconds<30,'첫 전망대 촬영 '+firstSeconds);
    const original=(await state()).photos[first];assert(original.startsWith('data:image/jpeg;'));
    await p.reload();assert.equal(await p.locator('.gs-photo').getAttribute('src'),original);await b('돌우물로 길 찾기').tap();
    if(index===0){
      await go('strap');await b('담 아래 가죽 끈 줍기').tap();
      await go('bench');await b('도르래 살피기').tap();await b('도르래에 장비 상자 걸기').tap();
      await p.waitForFunction(()=>document.querySelector('meter')?.value<.08);
      await b('줄 고정하기').evaluate(el=>el.click());
      await p.getByText(/상자가 받침에 닿을 때/).waitFor();
      await p.waitForFunction(()=>{const meter=document.querySelector('meter');if(meter?.dataset.ready!=='true')return false;[...meter.closest('.gs-sheet-content').querySelectorAll('button')].find(e=>e.textContent==='줄 고정하기').click();return true;});
      await b('가죽 끈으로 물병 묶기').tap();assert.equal((await state()).sips,2);await b('오솔길로').tap();
    }else{
      await go('water');await b('급수대 살피기').tap();await b('목장으로 걷기').tap();
    }
    await photo(index===1?'lookout':second);
    await b('두 사진 맞대 보기').tap();
    if(index===1){await h('목자가 짚은 두 방향');await b('내 자리로').tap();}
    await b('애굽의 우리에 표식 놓기').tap();await p.getByText(/빈 울타리와 고삐가 보여요/).waitFor();
    await b('이스라엘의 들에 표식 놓기').tap();await b('이 자리에 표식 붙이기').tap();await p.getByText(/어미 소 곁에 송아지가/).waitFor();
    const shot=await state();assert.equal(shot.herdShapes.length,3);
    const points=shot.herdShapes[[2,1,0][index]];
    const [x,y]=points.reduce((a,v)=>[a[0]+v[0]/points.length,a[1]+v[1]/points.length],[0,0]);
    const mark=p.locator('.cattle-mark');await mark.scrollIntoViewIfNeeded();const r=await mark.boundingBox();
    await mark.tap({position:{x:x*r.width,y:y*r.height}});await p.reload();
    await h('내 사진에서 가축이 있는 자리를 짚어요');if(index===0)await p.screenshot({path:path.join(out,'목장표식.png')});
    await b('이 자리에 표식 붙이기').tap();
    if(index===1){await attach(6);await p.getByText(/이 절이 들의 결과인지/).waitFor();await attach(7);}
    if(index===2){await attach(6);await p.reload();await h('확인한 뒤 바로가 내린 결정');await attach(7);}
    await h('바로는 확인한 뒤 어떻게 했을까요?');
    if(index===0){
      await b('다섯째 재앙 영상 보기').tap();
      await p.waitForFunction(()=>document.querySelector('video')?.currentTime>3);
      await p.reload();await p.waitForFunction(()=>document.querySelector('video')?.currentTime>=2);
      await p.locator('video').evaluate(v=>v.play());
      await h('보고를 받은 바로');
    }else{await b('왕궁 기록으로 보기').tap();}
    await b('가족 카드에 담기').tap();await h('휴가 찍은 이스라엘의 들');
    await p.setViewportSize({width:740,height:360});await b('말씀 인장 · 출 9:6').tap();
    assert.match(await p.locator('blockquote').innerText(),/이튿날에 여호와께서/);
    await b('두루마리 닫기').tap();await p.setViewportSize({width:320,height:568});await p.reload();
    await p.addStyleTag({content:'html{font-size:150%}'});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot.photos.east);
    assert.equal((await state()).reward.entry,'cattle-pastures');assert(Math.abs(Date.now()-start)<300000);
    if(index===0)await p.screenshot({path:path.join(out,'목장가족카드.png')});
    await b('여섯째 재앙으로').tap();await p.waitForURL('**/index.html#palace-kiln');assert.deepEqual(errors,[]);
    console.log(age,'첫 촬영',Math.round(firstSeconds),'초 · 가족 카드',Math.round((Date.now()-start)/1000),'초');
  }catch(e){console.error(await p.locator('body').innerText(),errors);throw e;}
  finally{if(stick)await stick.dispose();await p.close();}
}
(async()=>{await fs.mkdir(out,{recursive:true});const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{const url=await gameOrigin(b);for(const i of [0,1,2])await test(b,url,i);console.log('두 목장 왕복 · 사진 표식 · 두 근거 · 보급 장비와 결말 · no errors');}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
