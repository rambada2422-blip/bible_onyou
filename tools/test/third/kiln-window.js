// 왕궁 여섯째 사진의 부가 관찰. 연령 선택부터 실제 단추만 이용하고 저장은 검증용으로만 읽는다.
'use strict';
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const assert=require('node:assert/strict'),path=require('node:path');
const {attachScoreMeter}=require('../scene-music');
const out=process.argv[2],video=process.env.PALACE_RECORD;
async function run(b,home,age,width,height){
  const viewport={width,height},key=age===2,videoMode=video&&age===1;
  const cx=await b.newContext({viewport,isMobile:width<800,hasTouch:true,reducedMotion:!age?'reduce':'no-preference',
    ...(videoMode?{recordVideo:{dir:video,size:viewport}}:{})});
  const p=await cx.newPage(),errors=[];
  p.setDefaultTimeout(20000);await attachScoreMeter(p);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  const q=s=>p.locator(s),dlg=q('.kw-story'),trigger=q('.kw-trigger');
  const act=async n=>key?n.press('Enter'):n.tap(),tap=name=>act(p.getByRole('button',{name,exact:true}));
  const time=q('.kw-seek input'),toggle=q('.kw-toggle'),note=q('.kw-story .kw-note:visible');
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).palace);
  const shot=async k=>{
    await p.waitForTimeout(videoMode?600:110);
    if(out)await p.screenshot({path:path.join(out,width+'-'+k+'.jpg'),quality:93});
    const m=await p.evaluate(()=>{
      const d=document.querySelector('.kw-story');if(!d)return null;
      const buttons=[...d.querySelectorAll('button')].filter(x=>x.offsetWidth);
      const rect=x=>x.getBoundingClientRect();
      return {width:d.scrollWidth-d.clientWidth,height:d.scrollHeight-d.clientHeight,
        small:buttons.filter(x=>x.offsetWidth<44||x.offsetHeight<44).map(x=>x.innerText),
        off:buttons.filter(x=>rect(x).top<0||rect(x).bottom>innerHeight).map(x=>x.innerText),
        sound:[...document.querySelectorAll('audio,video')].filter(x=>!x.paused&&!x.muted).length,
        music:window.readScore().filter(x=>x.state==='running'&&!x.ended&&x.peak>.001).length,
        status:window.readScore().filter(x=>!x.ended).map(x=>x.state)};
    });
    if(m){
      console.log(width,k,JSON.stringify(m));assert(m.width<=1&&m.height<=1);
      assert.deepEqual(m.small,[]);assert.deepEqual(m.off,[]);assert.equal(m.sound+m.music,0);
    }
  };
  const close=async()=>{
    await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});
    assert(await trigger.evaluate(n=>n===document.activeElement));
  };
  const point=async(x,y)=>{
    const r=await q('.kw-rack canvas').boundingBox();
    await p.touchscreen.tap(r.x+r.width*x/960,r.y+r.height*y/540);
  };
  try{
    await p.goto(home+'#pillar');if(age!==1)await tap('소리 끄기');await q('.tier').nth(age).tap();await tap('출발 준비 완료');
    await p.goto(home+'#palace-kiln');await act(q('.palace-panel .palace-option').first());await tap('작업장 사진으로 살펴보기');
    const [frame,clue,item,tag]=[
      [1,'내려놓은 연장',0,'tool'],[1,'팔을 감싸 쥔 사람',2,'arm'],
      width===568?[2,'가축의 옆구리',1,'beast']:[0,'화덕 곁의 재더미',0,'ash']
    ][age];
    await act(q('.kiln-strip button').nth(frame));await tap(clue);
    await trigger.scrollIntoViewIfNeeded();await shot('01-작업장');const before=await read();
    await act(trigger);await close();await act(trigger);
    if(!age){
      await p.waitForTimeout(310);assert.equal(await time.inputValue(),'0');await shot('02-동작줄임');
    }
    await tap('처음');await shot('03-연장');
    await act(toggle);await p.waitForFunction(()=>+document.querySelector('.kw-seek input').value>.45);await act(toggle);
    const held=await time.inputValue();await p.waitForTimeout(310);assert.equal(await time.inputValue(),held);
    await close();await p.reload();await act(trigger);assert.equal(await time.inputValue(),held);
    assert.equal(await dlg.getAttribute('data-playing'),'false');
    await tap('처음');
    await p.evaluate(()=>{
      const s=document.querySelector('.kw-story'),seek=s.querySelector('.kw-seek input'),list=[];
      window.progressSamples=list;
      const seen=new MutationObserver(()=>{if(s.dataset.playing==='true')list.push([performance.now(),Number(seek.value)]);});
      seen.observe(seek,{attributes:true,attributeFilter:['aria-valuetext']});
    });
    const start=Date.now();await act(toggle);
    await p.waitForFunction(()=>document.querySelector('.kw-story')?.dataset.playing==='false');
    console.log(width,'원속 전체 재생 경과',Date.now()-start,'ms');assert(Date.now()-start>=5970);
    const events=await p.evaluate(()=>window.progressSamples);
    console.log(width,'재생 중 갱신',events.length,'시작~마지막',events[0],events.at(-1));
    assert(events.length>5&&events.every((p,i)=>!i||p[1]>=events[i-1][1]));
    assert.equal(await time.inputValue(),'6');await shot('04-건넴');
    await point(642,100);assert.match(await note.innerText(),/작업대/);
    await point(764,454);assert.match(await note.innerText(),/작업대에 남았어요/);
    await tap('처음');await point(559,426);await act(q('.kw-compare'));
    assert.equal(await p.evaluate(()=>document.activeElement.innerText),'상상 그림');
    const ash=tag==='ash';
    await tap(ash?'상상 그림':'성경 말씀');assert.match(await note.innerText(),ash?/모세가 보이지/:/그림에 있는/);await shot('05-구분');
    await tap(ash?'성경 말씀':'상상 그림');assert.match(await note.innerText(),/출 9:10/);await shot('06-근거');
    await tap('그림으로');
    for(const which of ['그릇','천']){
      await tap('처음');await tap(which+' 관찰');await tap('끝');await tap(which+' 관찰');
      await act(q('.kw-compare'));await tap(age===2?'성경 말씀':'상상 그림');
      assert.match(await note.innerText(),/출 9:10/);await shot('07-'+which);await tap('그림으로');
    }
    await act(q('.kw-compare'));await tap('출 9:10 펼치기');
    await q('dialog.by-scroll[open]').waitFor();assert.match(await q('dialog.by-scroll').innerText(),/9:10/);
    await act(q('dialog.by-scroll button').first());await q('dialog.by-scroll').waitFor({state:'detached'});
    assert(await q('.kw-reader').isVisible());assert.equal(await p.evaluate(()=>document.activeElement.innerText),'출 9:10 펼치기');
    await shot('07-말씀복귀');await close();
    const after=await read();assert.deepEqual(after.kilnMarks,before.kilnMarks);
    assert.equal(after.beat,before.beat);assert.equal(after.kilnFrame,before.kilnFrame);
    assert.deepEqual(after.kilnStudy.learned,[true,true,true]);
    assert.equal(after.kilnStudy.links[item],tag);
    await p.reload();await act(trigger);assert.equal(await time.inputValue(),'6');
    await close();await tap('탐험 일지');assert.equal(await q('.kw-journal').count(),3);
    await act(q('.kw-journal summary').nth(item));await q('.kw-journal .kw-pair').waitFor();
    await q('.kw-journal').nth(item).evaluate(n=>n.scrollIntoView({block:'center'}));await shot('08-일지');
    assert.deepEqual(errors,[]);console.log(width,'통과',after.kilnStudy);
  }catch(e){if(out)await p.screenshot({path:path.join(out,width+'-중단.jpg')});throw e;}
  finally{await cx.close();if(videoMode)console.log(await p.video().path());}
}
(async()=>{
  const b=await chromium.launch({proxy});
  try{
    const url=process.env.PALACE_ORIGIN,home=url?url.replace(/\/$/,'')+'/preview.html':(await gameOrigin(b))+'/index.html';
    for(const row of [[0,320,568],[1,390,844],[2,568,320],[2,1024,720]]){
      if(!process.env.WIDTH||+process.env.WIDTH===row[1])await run(b,home,...row);
    }
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
