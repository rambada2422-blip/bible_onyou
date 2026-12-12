// 실제 터치 간격과 키보드 연주, 다시 듣기, 잘못 짚은 뒤 재개, 무음, 나이별 연습을 확인한다.
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs/promises');
const path=require('node:path'),assert=require('node:assert/strict');
const [url,out,...modes]=process.argv.slice(2);
const layouts={'세박':[320,568,0],'느린박':[360,740,1],'다섯박':[390,844,2],'자판':[1366,768,2]};
async function run(b,mode){
  const [width,height,k]=layouts[mode],keys=mode==='자판',echo=k===2;
  const p=await b.newPage({viewport:{width,height},isMobile:!keys,hasTouch:!keys,reducedMotion:k===1?'reduce':'no-preference'});
  p.setDefaultTimeout(18000);
  await p.addInitScript(()=>{
    const start=OscillatorNode.prototype.start,set=AudioParam.prototype.setValueAtTime;
    // 예약 시각에 넣은 주파수를 읽는다. .value는 다음 렌더 직전 이전 값일 수 있다.
    const frequency=new WeakMap();window.heardDrum=[];
    AudioParam.prototype.setValueAtTime=function(...args){
      frequency.set(this,args[0]);return set.apply(this,args);
    };
    OscillatorNode.prototype.start=function(...args){
      const hz=frequency.get(this.frequency);
      if(hz===155||hz===310)heardDrum.push([hz,performance.now()]);
      return start.apply(this,args);
    };
  });
  const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  const q=s=>p.locator(s),btn=name=>p.getByRole('button',{name,exact:true});
  const hit=el=>keys?el.press('Enter'):el.tap();
  const tap=name=>hit(btn(name)),base=['가운데','가장자리','가운데'];
  const dialog=q('.rp-time'),mine=q('.rp-mine .rp-bead'),goal=q('.rp-goal .rp-bead');
  const label=q('.rp-time p'),hear=()=>p.evaluate(()=>heardDrum.length);
  const board=[q('.rp-drum.rp-center'),q('.rp-drum.rp-rim')],seq=echo?[1,0,0,1,0]:[0,1,0];
  const shot=async tag=>{
    await p.screenshot({path:path.join(out,mode+'-'+tag+'.jpg'),quality:91});
    if(!await dialog.isVisible())return;
    const data=await dialog.evaluate(d=>{
      const boxes=[...d.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      const y=boxes.find(r=>r.height>80)?.y;
      return {letters:d.innerText.replace(/\s+/g,'').length,n:boxes.length,
        extra:d.scrollWidth-d.clientWidth,
        failed:boxes.some(r=>r.left<0||r.top<0||r.right>innerWidth+.1||r.bottom>innerHeight+.1||r.width<43.99||r.height<43.99),y};
    });
    console.log(mode,tag,JSON.stringify(data));
    assert(!data.failed&&data.n<=5&&data.extra<=1);
    if(!k)assert(data.letters<=120);
    return data;
  };
  try{
    await p.goto(url+'#pillar');await hit(q('.tier').nth(k));await tap('출발 준비 완료');
    await p.goto(url+'#redsea-drum');
    const mute=q('.rs-nav [data-muted]').first();
    if(k===1&&await mute.innerText()==='음악 듣기')await hit(mute);
    if((await mute.getAttribute('data-muted')==='true')!==(k===1))await hit(mute);
    assert.equal(await mute.getAttribute('data-muted'),k===1?'true':'false');
    await tap('가장자리 치기');assert.equal(await q('.struck').count(),0);
    assert.match(await q('.rs-chorus strong').innerText(),/처음은 가운데/);
    assert(await q('.rs-pad.rs-center.rs-again').isVisible());
    await shot('00-잘못짚기');
    const centers=()=>q('.rs-pad').evaluateAll(pads=>pads.map(node=>{
      const r=node.getBoundingClientRect();return [r.left+r.width/2+scrollX,r.top+r.height/2+scrollY];
    }));
    const orig=await centers();
    async function beat(name){
      await tap(name+' 치기');
      assert.deepEqual(await centers(),orig);
    }
    for(const [i,key] of base.entries()){
      await beat(key);
      if(i<2)assert((await q('.rs-chorus strong').innerText()).endsWith('다음은 '+base[i+1]));
    }
    if(echo){
      await tap('메아리 장단 도전');
      assert.deepEqual(await centers(),orig);
      for(const i of seq)await beat(i?'가장자리':'가운데');
      console.log('3박에서 5박까지 타점 고정',orig);
    }
    assert.equal(await q('.struck').count(),seq.length);
    await btn('내 박자 견주기').scrollIntoViewIfNeeded();
    await shot('00-진입');await tap('내 박자 견주기');await dialog.waitFor();
    assert.equal(await goal.count(),seq.length);assert.equal(await mine.count(),seq.length);
    assert(await board[seq[0]].evaluate(b=>b===document.activeElement));
    await shot('01-나란히');
    await p.setViewportSize({width:568,height:320});await shot('02-가로');
    await p.setViewportSize({width,height});
    const before=await hear();await tap('친구 박자 듣기');
    await p.waitForTimeout(200);
    if(k===1)assert.equal(await q('.rp-needle').isVisible(),false);
    await shot('03-친구');await tap('그만 듣기');await tap('천천히');
    await tap('친구 박자 듣기');await btn('친구 박자 듣기').waitFor();
    const notes=(await hear())-before;
    console.log(mode,'연습 안내음',notes);
    if(k===1)assert.equal(notes,0);else assert(notes>=seq.length);
    await tap('친구 박자 듣기');
    await hit(board[1-seq[0]]);
    assert.match(await label.innerText(),seq[0]?/첫 박은 가장자리/:/첫 박은 가운데/);
    assert.equal(await mine.count(),0);
    await hit(board[seq[0]]);await hit(board[seq[0]]);
    assert.equal(await mine.count(),1);
    assert.match(await label.innerText(),/멈춘/);
    await shot('04-다시');
    await tap('원래 빠르기');
    const start=await shot('05-출발');
    for(let i=0;i<seq.length;i++){
      if(i)await p.waitForTimeout(i===1?60:i===2?1100:490);
      await hit(board[seq[i]]);assert.equal(await mine.count(),i+1);
    }
    const after=await shot('06-엇박');
    assert.equal(start.y,after.y);assert.match(await label.innerText(),/늦게|일찍/);
    const old=await mine.evaluateAll(x=>x.map(n=>n.style.left));
    const first=await label.innerText();console.log(mode,first,old);
    await tap('닫기');await p.reload();
    await tap('내 박자 견주기');assert.match(await label.innerText(),/전에/);
    assert.deepEqual(await mine.evaluateAll(x=>x.map(n=>n.style.left)),old);
    await shot('07-재개');
    for(let i=0;i<seq.length;i++){
      if(i)await p.waitForTimeout([720,570,480][k]*(echo&&i===2?1.5:1)-55);
      await hit(board[seq[i]]);
    }
    await shot('08-연습');console.log(mode,await label.innerText());
    await p.setViewportSize({width:568,height:320});
    await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
    await shot('08-돌아온자리');
    assert(await btn('내 박자 견주기').evaluate(b=>{
      const r=b.getBoundingClientRect();
      return document.activeElement===b&&r.top>=0&&r.bottom<=innerHeight;
    }));
    await p.setViewportSize({width,height});
    assert.equal(await q('.struck').count(),seq.length);
    await tap('홍해 탐험 일지 열기');await q('.rs-story details').first().waitFor();
    await shot('09-일지');
    await p.goto(url+'#miriam-record');await tap('미리암이 있는 물가로');
    assert.equal(await q('.cr-count').innerText(),'내 장단 0 / 3');
    let book=await centers();
    async function hitBook(i){
      await tap((i?'가장자리':'가운데')+' 치기');
      assert.deepEqual(await centers(),book);
    }
    await hitBook(1);await shot('10-수첩오답');
    assert.match(await q('.rs-chorus strong').innerText(),/처음은 가운데/);
    for(const i of [0,1,0])await hitBook(i);
    await shot('11-수첩세박');
    // 작은 화면에서는 별도 도전 단추가 아래 있다. 손으로 스크롤한 뒤 전환 직전과 직후의 좌표를 센다.
    await btn('메아리 장단 도전').scrollIntoViewIfNeeded();
    console.log(mode,'세 박에서 도전 단추로 스크롤',book,await centers());
    book=await centers();await tap('메아리 장단 도전');assert.deepEqual(await centers(),book);
    for(const i of [1,0,0,1,0])await hitBook(i);
    await shot('12-수첩다섯박');
    console.log(mode,'수첩 세 박부터 다섯 박까지',book);
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});const b=await chromium.launch();
  try{for(const mode of modes.length?modes:Object.keys(layouts))await run(b,mode);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
