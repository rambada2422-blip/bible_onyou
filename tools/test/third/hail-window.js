// 실제 단추부터 시작. 창의 위치를 저장에서 유추하지 않고 안내와 두 사진의 캡션만으로 판별한다.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const {attachScoreMeter}=require('../scene-music');
const out=process.argv[2],video=process.env.PALACE_RECORD;
async function trial(b,home,tier,width,height){
  const viewport={width,height},keyboard=tier===2;
  const cx=await b.newContext({viewport,isMobile:width<700,hasTouch:true,reducedMotion:tier?'no-preference':'reduce',
    ...(video&&tier===1?{recordVideo:{dir:video,size:viewport}}:{})});
  const p=await cx.newPage(),errors=[],name=width+'-';
  p.setDefaultTimeout(13000);await attachScoreMeter(p);
  p.on('pageerror',e=>errors.push(String(e)));
  const q=s=>p.locator(s),act=async t=>keyboard?(await t.focus(),await p.keyboard.press('Enter')):t.tap();
  const tap=name=>act(p.getByRole('button',{name,exact:true}));
  const data=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).palace);
  const board=q('.hw-board canvas'),status=q('.hw-result'),open=q('.hw-open'),dialog=q('.hw-window');
  async function shot(k){
    await p.waitForTimeout(video&&tier===1?740:120);
    if(out)await p.screenshot({path:path.join(out,name+k+'.jpg'),quality:93});
    const metrics=await p.evaluate(()=>{
      const d=document.querySelector('.hw-window');
      if(!d)return null;
      const rect=b=>b.getBoundingClientRect();
      return {screen:[innerWidth,innerHeight],over:d.scrollWidth-d.clientWidth,high:d.scrollHeight-d.clientHeight,
        small:[...d.querySelectorAll('button')].filter(b=>rect(b).height<43||rect(b).width<43).map(b=>b.innerText),
        off:[...d.querySelectorAll('button')].filter(b=>rect(b).top<0||rect(b).bottom>innerHeight+1).map(b=>b.innerText)};
    });
    if(metrics){
      console.log(name+k,JSON.stringify(metrics));
      assert(metrics.over<=1);assert.deepEqual(metrics.small,[]);assert.deepEqual(metrics.off,[]);
    }
  }
  async function close(){
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    assert(await open.evaluate(n=>n===document.activeElement));
  }
  async function enter(){
    const t=Date.now();await act(open);await board.waitFor();await p.waitForTimeout(80);
    console.log(name+'입력→그림 대기(ms, 80ms 포함)',Date.now()-t);
  }
  async function shoot(){
    if(keyboard)await board.press('Enter');else await act(q('.hw-snap'));
  }
  async function find(v,d){
    await act(q('.hw-switch button').nth(v));await act(q('.hw-levels button').nth(d));
    const found=async()=>/찍어 볼까요|이미 찍었어요/.test(await status.innerText());
    for(const left of [true,false]){
      if(await found())break;
      if(keyboard){
        await board.press(left?'Home':'End');
        for(let i=0;i<2;i++)await board.press(left?'ArrowRight':'ArrowLeft');
      }else{
        const r=await board.boundingBox();
        await p.touchscreen.tap(r.x+r.width*(left?.02:.98),r.y+r.height*.5);
        if(!await found()){
          await p.touchscreen.tap(r.x+r.width*(left?.56:.44),r.y+r.height*.5);
        }
      }
    }
    // 가까운 흙은 배경보다 많이 움직인다. 닿지 않았다면 막대로 미세 조정.
    if(!keyboard)for(const at of [.1,.9]){
      if(await found())break;
      const r=await q('.hw-pan input').boundingBox();
      await p.touchscreen.tap(r.x+r.width*at,r.y+r.height*.5);
    }
    assert(await found(),await status.innerText());await shoot();
  }
  try{
    await p.goto(home+'#pillar');if(tier!==1)await tap('소리 끄기');await q('.tier').nth(tier).tap();
    await tap('출발 준비 완료');await p.goto(home+'#palace-hail');
    await act(q('.palace-foot .onpaper'));await act(q('.palace-panel .palace-option').first());
    await act(p.getByRole('button',{name:/사진으로 살펴보기$/}));
    await tap(tier?'단서 따라가기':'찾아 줘');await tap('흔적 찍기');await shot('01-원판');
    const before=await data();assert(before.hailMarks.barley||before.hailMarks.ice);
    await act(open);await close();await enter();await shot('02-창');
    await shoot();assert.match(await status.innerText(),/왼쪽|오른쪽/);
    const r=await board.boundingBox();
    await p.mouse.move(r.x+r.width*.8,r.y+r.height*.4);await p.mouse.down();
    await p.mouse.move(r.x+r.width*.4,r.y+r.height*.4,{steps:15});await p.mouse.up();
    assert(+await q('.hw-pan input').inputValue()>50);
    await act(q('.hw-compare'));assert.equal(await q('.hw-guess button').count(),1);await tap('창가로');
    // 먼 곳도 단서다: 우박 맞은 들의 나무는 꺾였고 고센의 나무는 서 있다 (출 9:25-26). 집은 두 창에 다 있다.
    await find(0,2);assert.match(await status.innerText(),/꺾여 쓰러졌|곧게 서/);await shot('03-먼곳');
    await find(1,2);await act(q('.hw-compare'));assert.equal(await q('.hw-guess button').count(),tier===2?1:3);
    await shot('04-먼곳두장');await tap('창가로');
    await find(0,1);await shot('05-이삭');await close();
    const partial=(await data()).hailWindows;assert.equal(partial.shots.flat().filter(Number.isFinite).length,3);
    await p.reload();await enter();assert.deepEqual((await data()).hailWindows,partial);
    await find(1,1);await shot('06-이삭');await act(q('.hw-compare'));
    assert.equal(await q('.hw-guess button').count(),3);await shot('07-두창');
    if(tier===2){
      await tap('창가로');await find(1,0);await find(0,0);await shot('08-흙');await act(q('.hw-compare'));
    }
    const first=await q('.hw-pairs figcaption').first().innerText();
    const correct=/꺾인/.test(first)?'둘째 창 선택':'첫 창 선택';
    await tap(/꺾인/.test(first)?'첫 창 선택':'둘째 창 선택');assert.match(await status.innerText(),/흰 알|꺾인/);
    await shot('09-오답');await tap(correct);assert.match(await status.innerText(),/탐험 일지/);await shot('10-기록');
    if(tier!==2){
      await tap('창가로');await find(0,0);await shot('11-흙');await find(1,0);await act(q('.hw-compare'));
    }
    assert.equal((await data()).hailMatch.shots.flat().filter(Number.isFinite).length,6);
    await shot('12-여섯장');
    const music=await p.evaluate(()=>readScore().filter(x=>!x.ended));
    console.log(name+'창 안의 배경 음악',music);assert(music.every(x=>x.peak<.001));
    await close();await p.reload();await act(open);await q('.hw-album').waitFor();
    await tap('다시 견주기');await board.waitFor();await shot('13-다시');
    const after=await data();
    assert.equal(after.hailWindows.shots.flat().filter(Number.isFinite).length,0);
    assert.notEqual(after.hailMatch.hail,after.hailWindows.hail);
    assert.deepEqual(before.hailMarks,after.hailMarks);assert.equal(before.beat,after.beat);
    await close();await tap('탐험 일지');await act(q('.hw-journal summary'));
    await q('.hw-journal figure').first().waitFor();assert.equal(await q('.hw-journal figure').count(),6);
    await q('.hw-journal').evaluate(n=>n.scrollIntoView({block:'center'}));await shot('14-일지');
    assert.deepEqual(errors,[]);console.log(name+'전후 원래 기록 일치, 여섯 장 보존, 재도전 성공',after.hailMarks);
  }catch(e){if(out)await p.screenshot({path:path.join(out,name+'중단.jpg')});console.log(errors);throw e;}
  finally{await cx.close();if(video&&tier===1)console.log(await p.video().path());}
}
(async()=>{
  const b=await chromium.launch({proxy});
  try{
    const url=process.env.PALACE_ORIGIN,home=url?url.replace(/\/$/,'')+'/preview.html':(await gameOrigin(b))+'/index.html';
    for(const row of [[0,320,568],[1,390,844],[2,568,320],[2,1024,720]]){
      if(!process.env.WIDTH||+process.env.WIDTH===row[1])await trial(b,home,...row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
