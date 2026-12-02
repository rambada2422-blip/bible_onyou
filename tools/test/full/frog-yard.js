// 두 경로와 세 연령을 실제 조이스틱·카메라·기록 도구로 끝까지 확인한다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');
const out=path.resolve(process.argv[2]||'dist/check/frog-yard');
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_frog_yard_v1')));
async function play(browser,origin,tier,index){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(22000);
  await p.addInitScript(()=>{
    const probe=window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(f){probe.frame=f;options.onFrame(f);}});
      }}});
    }});
    Object.defineProperty(window,'FrogSound',{configurable:true,set(api){
      Object.defineProperty(window,'FrogSound',{value:{...api,create(){probe.audio=api.create();return probe.audio;}}});
    }});
  });
  let stick;
  try{
    await p.goto(origin+'/preview.html#home');await button(p,'둘째 재앙 · 개구리가 들어온 집').tap();
    await p.waitForURL('**/goshen.html?mission=frogs');
    if(index===1)await button(p,'소리 끄기').tap();
    const start=Date.now();let first=0;await button(p,tier).tap();
    await p.waitForFunction(()=>borderProbe.frame);stick=await joystick(p);
    async function go(id){
      const [x,z]={canal:[-4,.5],bowl:[4,.5],baker:[0,-1.3]}[id];
      await walkTo(p,stick,x,z,.4,id);
    }
    async function canal(){
      await go('canal');await button(p,'운하 살피기').tap();if(!first)first=Date.now()-start;
      if(index===0){
        await button(p,'쉬운 풀이 듣기').tap();await p.waitForFunction(()=>borderProbe.audio.inspect().reading&&!borderProbe.audio.inspect().track);
      }
      await button(p,'마당으로 걷기').tap();
    }
    async function inspect(){
      await go('bowl');await button(p,'반죽 그릇 들여다보기').tap();if(!first)first=Date.now()-start;
      await p.waitForFunction(()=>borderProbe.audio.inspect().region==='bowl');
      if(index!==1)await p.waitForFunction(()=>borderProbe.audio.inspect().track==='bowl'&&borderProbe.audio.inspect().rms>0);
      else assert.equal(await p.evaluate(()=>borderProbe.audio.inspect().rms),0);
      await stick.steer(.85,0);await p.waitForFunction(()=>borderProbe.frame.lookAngle>.23);await stick.release();
      await p.reload();await button(p,'그릇 사진 찍기').waitFor();await p.waitForFunction(()=>borderProbe.frame.lookAngle>.15);
      if(index===0){
        await button(p,'마당으로').tap();await p.waitForFunction(()=>borderProbe.audio.inspect().region==='yard');
        await button(p,'반죽 그릇 들여다보기').tap();
        await p.screenshot({path:path.join(out,'그릇안.png')});
      }
      await button(p,'그릇 사진 찍기').tap();
      const shot=(await state(p)).photo;assert(shot.startsWith('data:image/jpeg;base64,'));
      await p.reload();await p.getByRole('heading',{name:'내 렌즈에 담긴 개구리'}).waitFor();
      assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot);
      return shot;
    }
    let shot;
    if(index===1){
      shot=await inspect();await button(p,'탐사 계속').tap();await canal();await go('baker');
      await button(p,'일꾼의 손짓 보기').tap();await button(p,'사진 기록 잇기').tap();
      await button(p,'이 날짜 기록').tap();await p.getByText('온우와 출 8:10을 먼저 읽어 봐요.').waitFor();
      await button(p,'출 8:10 펼치기').tap();assert.match(await p.locator('blockquote').innerText(),/내일이니라/);await button(p,'두루마리 닫기').tap();
      await button(p,'이 날짜 기록').tap();await p.getByText(/바로가 정한 때를 말씀에서 다시/).waitFor();
      const slider=p.getByRole('slider',{name:'날짜 눈금'});await slider.scrollIntoViewIfNeeded();
      const scale=await slider.boundingBox();await slider.tap({position:{x:scale.width*.95,y:scale.height/2}});await p.reload();await p.getByText('선택한 날짜 · 내일').waitFor();await button(p,'이 날짜 기록').tap();
    }else{
      await canal();shot=await inspect();await button(p,'사진 기록 잇기').tap();
      if(index===2){
        await button(p,'출 8:15 살피기').tap();await button(p,'이 대목 잇기').tap();await p.getByText(/이 절이 가리키는/).waitFor();
        for(const ref of ['8:12','8:13','8:15']){
          await button(p,'출 '+ref+' 살피기').tap();await button(p,'이 대목 잇기').tap();
          if(ref==='8:12')await p.reload();
        }
      }
    }
    await p.getByRole('heading',{name:'그 뒤에는 어떻게 되었을까요?'}).waitFor();
    if(index===0){
      await button(p,'개구리 재앙 영상 보기').tap();
      for(const sec of [1,18,36,49]){
        await p.waitForFunction(t=>document.querySelector('video')?.currentTime>=t,sec,{timeout:45000});
        assert.equal(await p.evaluate(()=>borderProbe.audio.inspect().track),null);
      }
    }else await button(p,'마당의 기록으로 보기').tap();
    await p.getByRole('heading',{name:'재앙이 그친 뒤'}).waitFor();
    assert(await p.locator('.gs-photo').evaluate(img=>img.complete&&img.naturalWidth>0));
    await button(p,'가족 카드에 내 사진 담기').tap();
    const elapsed=Date.now()-start;assert(elapsed<300000);
    await p.setViewportSize({width:740,height:360});await button(p,'말씀 인장 · 출 8:13').tap();
    assert.equal(await p.locator('blockquote').innerText(),'여호와께서 모세의 말대로 하시니 개구리가 집에서, 마당에서, 밭에서 나와서 죽은지라');
    await button(p,'두루마리 닫기').tap();await p.setViewportSize({width:320,height:568});await p.reload();
    assert.equal(await p.locator('.gs-photo').getAttribute('src'),shot);
    await p.getByText('모세의 간구에 누가 응답하셨나요?',{exact:true}).waitFor();
    if(index===0)await p.screenshot({path:path.join(out,'가족카드.png')});
    await p.addStyleTag({content:'html{font-size:150%!important}'});
    assert(await p.locator('.gs-sheet').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    assert.deepEqual((await state(p)).reward,{part:'frog-yard',entry:'kneading-bowl'});
    await button(p,'셋째 재앙으로').tap();await p.waitForURL('**/goshen.html?mission=dust');
    assert.deepEqual(errors,[]);console.log(tier,'첫 관찰',Math.round(first/1000),'초, 가족 카드',Math.round(elapsed/1000),'초');
  }catch(error){console.error(await p.locator('body').innerText(),errors);throw error;}
  finally{if(stick)await stick.dispose();await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});const b=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{const url=await gameOrigin(b);for(const [i,tier] of ['8~10세','11~14세','15~17세'].entries())await play(b,url,tier,i);
    console.log('운하·그릇 안 왕복, 사진·날짜·본문 순서, 가족 카드와 셋째 재앙 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
