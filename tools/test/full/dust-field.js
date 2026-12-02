// 촬영 위치, 조립 상태와 왕궁 기록을 실제 터치로 바꾸고 다시 열어 본다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/dust-field');
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_dust_field_v1')));
const positions={soil:[-3.7,.55],worker:[-.3,-1.45],bench:[1.8,1.1],court:[5.65,-.65],shade:[3.95,2.72],alcove:[-6.55,-.47]};
async function session(browser,origin,tier,index){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(22000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    const probe=window.borderProbe={};
    if(location.search==='?mission=dust'){
      const totals=JSON.parse(sessionStorage.getItem('dustTestTime')||'{"walk":0,"puzzle":0}');
      let last=performance.now();
      function sample(){
        const now=performance.now(),dt=Math.min(now-last,500);last=now;
        if(document.hidden)return;
        const dialog=document.querySelector('dialog[open]'),heading=dialog?.querySelector('h1,h2')?.textContent||'';
        if(!dialog&&probe.frame)totals.walk+=dt;
        else if(dialog?.querySelector('.dust-pad,.dust-notch')||/술객들이|술객이 바로에게|말을 들은 뒤의 반응|출애굽기 8:1[89]/.test(heading))totals.puzzle+=dt;
      }
      setInterval(sample,150);
      window.addEventListener('pagehide',()=>{sample();sessionStorage.setItem('dustTestTime',JSON.stringify(totals));});
      probe.times=totals;
    }
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(c,o){return api.create(c,{...o,onFrame(f){probe.frame=f;o.onFrame(f);}});}}});
    }});
    Object.defineProperty(window,'DustSound',{configurable:true,set(api){
      Object.defineProperty(window,'DustSound',{value:{...api,create(){probe.audio=api.create();return probe.audio;}}});
    }});
  });
  let stick;
  const b=n=>button(p,n);
  async function show(n){await p.getByRole('heading',{name:n,exact:true}).waitFor();}
  async function go(n){await p.waitForFunction(()=>window.borderProbe?.frame);await walkTo(p,stick,...positions[n],.43,n);}
  async function atCanvas(x,y){
    const canvas=p.locator('.dust-pad');await canvas.scrollIntoViewIfNeeded();
    const r=await canvas.boundingBox();await canvas.tap({position:{x:r.width*x,y:r.height*y}});
  }
  try{
    let prior;
    if(index===0){
      await p.goto(origin+'/goshen.html?mission=frogs');await b('8~10세').tap();stick=await joystick(p);
      await walkTo(p,stick,4,.5,.43,'bowl');await b('반죽 그릇 들여다보기').tap();await b('그릇 사진 찍기').tap();
      prior=await p.locator('.gs-photo').getAttribute('src');await stick.dispose();stick=null;
    }
    await p.goto(origin+'/preview.html#home');await b('셋째 재앙 · 티끌과 술객의 증언').tap();
    await p.waitForURL('**/goshen.html?mission=dust');if(index===1)await b('소리 끄기').tap();
    const start=Date.now();await b(tier).tap();stick=await joystick(p);
    await go(index===2?'alcove':'soil');
    await b(index===2?'담 틈에서 확대하기':'티끌 확대경 열기').tap();
    const first=Date.now()-start;assert(first<30000,'첫 현장 조작 30초');
    await b('확대경 사진 찍기').tap();await p.getByText('이 자리에는 흙 알갱이가 보여요.',{exact:false}).waitFor();
    await atCanvas(.69,.38);await b('확대경 사진 찍기').tap();await p.getByText(/윤곽이 겹쳐요/).waitFor();
    const wheel=p.getByRole('slider',{name:'초점 바퀴'});await wheel.scrollIntoViewIfNeeded();
    const rim=await wheel.boundingBox();await wheel.tap({position:{x:rim.width*.69,y:rim.height*.5}});
    await p.getByText('작은 다리가 또렷하게 움직여요.').waitFor();
    await p.reload();await show('흙 위에서 움직이는 것은?');
    assert(Number(await wheel.inputValue())>60);
    const saved=await state(p);assert(Math.abs(saved.lens[0]-.69)<.03);
    if(index===0){
      await p.screenshot({path:path.join(out,'티끌확대.png')});
      assert.equal(await p.evaluate(()=>borderProbe.audio.inspect().track),null);
      await atCanvas(.69,.38);await p.waitForFunction(()=>borderProbe.audio.inspect().track==='lens');
    }
    if(index===1)assert.equal(await p.evaluate(()=>borderProbe.audio.inspect().rms),0);
    await b('확대경 사진 찍기').tap();await show('확대경에 담긴 이');const shot=(await state(p)).photo;
    assert(shot.startsWith('data:image/jpeg;base64,'));assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot);
    if(index===0){await b('쉬운 풀이 듣기').tap();await p.waitForFunction(()=>borderProbe.audio.inspect().reading&&!borderProbe.audio.inspect().track);}
    await b('마당으로 걷기').tap();
    if(prior){
      await b('탐험 수첩').tap();await b('지난 탐사 사진 펼치기').tap();assert.equal(await p.locator('.gs-photo').getAttribute('src'),prior);
      await b('이번 수첩으로').tap();await b('현장으로').tap();
    }
    if(index===1){
      await go('court');await b('문 앞 기록대 살피기').tap();await show('파란 깃발 아래 기록대');await b('우리로 걷기').tap();
      await go('worker');await b('일꾼의 손짓 살피기').tap();await b('기록대로 걷기').tap();
    }
    if(index===2){
      await go('shade');await b('천 그늘 살피기').tap();assert.equal((await state(p)).wick,true);
    }
    if(index!==1){
      await go('bench');await b('여행자 작업대').tap();
      if(index===0){await atCanvas(.77,.42);assert.equal((await state(p)).wick,false);await atCanvas(.18,.49);}
      await atCanvas(.77,.42);await show('심지 길이 맞추기');await p.reload();await show('심지 길이 맞추기');
      for(let retry=0;retry<8 && !((await state(p)).lamp);retry++){
        await p.waitForFunction(()=>{const n=document.querySelector('.dust-notch i');return n&&Math.abs(parseFloat(n.style.left)-50)<5;});
        await b('심지 고정하기').tap();
      }
      assert.equal((await state(p)).lamp,true);await b('등불 들고 걷기').tap();
      if(index===2){
        await go('soil');await b('티끌 확대경 열기').tap();await b('우리로 돌아가기').tap();
        assert.equal((await state(p)).photo,shot);
      }
    }
    await go('court');await b('문 앞 기록대 살피기').tap();
    if(index===0)await b('사진 기록 잇기').tap();
    else{
      const links=index===1?[['8:18','술객'],['8:19','술객']]:[['8:19','술객'],['8:19','바로']];
      for(const [i,[ref,person]] of links.entries()){
        if(!i){
          const wrong=ref==='8:18'?'8:19':'8:18';
          await b('출 '+wrong+' 펼치기').tap();await b('이 절을 내 기록에 잇기').tap();assert.equal((await state(p)).links.length,0);
        }
        await b('출 '+ref+' 펼치기').tap();await b('이 절을 내 기록에 잇기').tap();
        if(!i){await b('바로의 기록에 붙이기').tap();assert.equal((await state(p)).links.length,0);}
        await b(person+'의 기록에 붙이기').tap();if(!i)await p.reload();
      }
    }
    await show('그 뒤 왕궁에서는?');
    if(index===0){
      await b('셋째 재앙 영상 보기').tap();
      for(const sec of [1,13,27,39]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>t,sec,{timeout:45000});
        assert.equal(await p.evaluate(()=>borderProbe.audio.inspect().track),null);
      }
    }else await b('왕궁의 기록으로 보기').tap();
    await show('그 말을 들은 바로');await b('가족 카드에 붙이기').tap();
    const elapsed=Date.now()-start;assert(elapsed<300000);
    const times=await p.evaluate(()=>borderProbe.times);
    await p.setViewportSize({width:740,height:360});await b('말씀 인장 · 출 8:19').tap();
    assert.match(await p.locator('blockquote').innerText(),/이는 하나님의 권능이니이다/);
    await b('두루마리 닫기').tap();await p.setViewportSize({width:320,height:568});await p.reload();
    assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot);
    await p.getByText('술객들은 이 일이 누구의 권능이라고 말했나요?',{exact:true}).waitFor();
    if(index===0)await p.screenshot({path:path.join(out,'가족카드.png')});
    await p.addStyleTag({content:'html{font-size:150%!important}'});assert(await p.locator('.gs-sheet').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    assert.deepEqual((await state(p)).reward,{part:'dust-lens',entry:'dust-testimony'});
    await b('넷째 재앙 고센으로').tap();await p.waitForURL('**/goshen.html');await b('8~10세').waitFor();
    assert.deepEqual(errors,[]);console.log(tier,Math.round(first/1000),'초 첫 확대경,',Math.round(elapsed/1000),'초 가족 카드 · 이동/현장 퍼즐',Math.round(times.walk/1000),Math.round(times.puzzle/1000),'초');
  }catch(e){console.error(await p.locator('body').innerText(),errors);throw e;}
  finally{if(stick)await stick.dispose();await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{const url=await gameOrigin(b);for(const [i,tier] of ['8~10세','11~14세','15~17세'].entries())await session(b,url,tier,i);
    console.log('티끌 확대경·등잔·지난 사진·술객과 바로·가족 카드·고센 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
