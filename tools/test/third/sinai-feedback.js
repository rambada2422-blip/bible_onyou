// node tools/test/third/sinai-feedback.js [사진 폴더] [preview.html 주소]
// 진행·시계·저장을 주입하지 않고 실제 조작으로 네 화면과 세 단계의 시내산 안내를 확인한다.
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const [out,url]=process.argv.slice(2);
const sizes=[[320,568],[568,320],[390,844],[1366,768]];
async function run(browser,home,[width,height],age){
  const pc=width>=900,tag='t'+(age+1)+'-'+width;
  const p=await browser.newPage({viewport:{width,height},locale:'ko-KR',hasTouch:!pc,isMobile:!pc,
    reducedMotion:age===0?'reduce':'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(16000);
  const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
  const hit=n=>pc?n.click():n.tap();
  const board=q('.sf-ridge .sf-board'),bar=q('.sf-action-bar'),tip=bar.locator('.sf-camera-tip'),shutter=bar.locator('button');
  const action=()=>pc?board.press('Enter'):hit(shutter);
  async function shot(label){
    if(out)await p.screenshot({path:path.join(out,tag+'-'+label+'.jpg'),quality:86});
  }
  async function check(label,expected,capture=false){
    await p.evaluate(()=>document.fonts.ready);
    assert.match(await tip.innerText(),expected,tag+' '+label);
    const state=await bar.evaluate(a=>{
      const b=document.querySelector('.sf-ridge .sf-board'),s=document.querySelector('.sf-scroll');
      const r=s.getBoundingClientRect(),button=a.querySelector('button');
      const visible=n=>{
        const t=n.getBoundingClientRect(),hit=document.elementFromPoint(t.x+t.width/2,t.y+t.height/2);
        return t.top>=r.top-1&&t.bottom<=r.bottom+1&&t.left>=r.left-1&&t.right<=r.right+1&&n.contains(hit);
      };
      const rect=n=>['x','y','width','height'].map(k=>Math.round(n.getBoundingClientRect()[k]));
      return {board:rect(b),tip:rect(a.firstChild),button:rect(button),shown:[b,a.firstChild,button].map(visible),
        scroll:s.scrollWidth-s.clientWidth,aria:document.querySelectorAll('.sf-feedback[role=status]').length};
    });
    console.log(tag,label,JSON.stringify(state));
    if(capture&&age===0)await shot(label);
    assert(state.shown.every(Boolean),tag+' '+label+' 현장·도움·촬영을 한 화면에서 확인');
    assert(state.scroll<=1&&state.button[2]>=44&&state.button[3]>=44);
    assert.equal(state.aria,1);
    return state;
  }
  async function aim(x,y){
    const r=await board.boundingBox(),at={position:{x:x*r.width,y:y*r.height}};
    if(pc)await board.click(at);else await board.tap(at);
  }
  async function shiftFilm(dx){
    if(pc||age!==0){
      for(let n=0;n<Math.abs(dx);n+=2)await board.press(dx<0?'ArrowLeft':'ArrowRight');
      return;
    }
    const r=await board.boundingBox(),cdp=await p.context().newCDPSession(p);
    const touch=(type,ratio)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ratio===null?[]:
      [{x:r.x+r.width*(.58+dx*ratio/100),y:r.y+r.height*.7}]});
    try{
      await touch('touchStart',0);
      for(let n=1;n<=6;n++)await touch('touchMove',n/6);
      await touch('touchEnd',null);
    }finally{await cdp.detach();}
  }
  try{
    await p.goto(home);await hit(btn('소리 끄기'));await hit(btn('최온 선택 화면 열기'));
    await hit(q('.tier').nth(age));await hit(btn('출발 준비 완료'));await q('.entry-kit-start').waitFor();
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).tier),'t'+(age+1));
    await p.goto(home+'#sinai-camp');
    await board.waitFor();
    await check('00-시작',/장막/);
    await action();
    await check('01-장막밖',/풍경 저장.*장막/,true);
    assert.match(await q('.sf-feedback').innerText(),/수첩에 담았어요/);
    assert.match(await q('.sf-personal').innerText(),/한가운데/);
    await aim(.14,.62);await check('02-장막',/초점이 맞았어요/);
    await action();
    const start=await check('03-필름',/필름/);
    await action();
    const first=await check('04-왼쪽',/왼쪽으로/,true);
    assert.deepEqual(first.button,start.button,'힌트 뒤에도 고정 단추 유지');
    assert.match(await q('.sf-feedback').innerText(),/왼쪽으로/);
    // 한 번 맞춘 뒤에도 같은 방향으로 더 밀면 바로잡을 방향이 뒤집혀야 한다.
    await shiftFilm(-14);
    await check('05-정렬',/이어졌어요/);
    await shiftFilm(-6);
    await check('06-오른쪽',/오른쪽으로/,true);
    if(width===320&&age===0){
      await p.setViewportSize({width:568,height:320});
      await check('06a-회전',/오른쪽으로/,true);
      await p.setViewportSize({width,height});
    }
    await action();
    assert.match(await q('.sf-feedback').innerText(),/오른쪽으로/);
    await p.reload();await board.waitFor();await action();
    await check('07-복귀',/오른쪽으로/);
    await shiftFilm(4);
    await check('08-고정',/이어졌어요/,true);
    await action();
    await check('09-백성',/무리/);
    await hit(btn('장막을 친 때'));await action();
    await check('10-이전사진',/구름이 덮인 때/,true);
    await hit(btn('구름이 덮인 때'));
    await aim(.2,.22);await action();await check('11-백성밖',/풍경 저장.*백성/,true);
    await aim(.84,.69);await action();await hit(btn('멀리 선 백성 사진 붙이기'));
    await btn('금송아지 사건으로').waitFor();
    assert.equal(await q('.sf-action-bar').count(),0);
    assert.equal(await q('.sf-prints figure').count(),2);
    assert.deepEqual(errors,[]);console.log(tag,'두 사진 확인 완료');
  }catch(e){await shot('중단');throw e;}
  finally{await p.close();}
}
(async()=>{
  if(out)await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const home=url||await gameOrigin(b)+'/index.html';
    for(const age of [0,1,2])for(const size of sizes)await run(b,home,size,age);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
