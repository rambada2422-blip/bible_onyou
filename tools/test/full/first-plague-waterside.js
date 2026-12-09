// 첫째 재앙 물가 (동시10-01): 두 입구(고센 강기슭 · 나일강 부두)와 세 나이에서
// ① 세 아이가 물가에서 멈추고 물에 들어가지 않는지 (좌표로 확인)
// ② 물가에 서면 단추가 켜지고 손으로 하는 일이 둘 이상 있는지 (찍기 · 짚기 · 대 보기, 나이에 따라 잇기 · 장절 넣기)
// ③ 그 결과가 장절과 함께 수첩에 저장되고 다시 열어도 남는지를 실제 터치로 확인한다.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,openOfflineBundle,proxy}=require('../game-server');
const {joystick,walkTo}=require('../mobile-stick');

const out=path.resolve(process.argv[2]||'dist/check/first-plague-waterside');
const quayFile=path.resolve('dist/river-quay.html');
const tiers=['8~10세','11~13세','14~19세'];
const phone={width:390,height:844};
const centre=outline=>[0,1].map(k=>outline.reduce((s,v)=>s+v[k],0)/outline.length);

// 나이마다 같은 순서로 물가 기록을 채운다. 틀린 답을 한 번씩 골라 안내가 나오는지도 본다.
async function fillRecord(p,age,{choose,swatch,hint}){
  const done=['찍기','짚기'];
  if(age===0){await choose('물빛 대 보기');}
  else if(age===1){
    await choose('그 물이 다 피로 변하고');
    assert.match(await hint(),/물고기 칸의 일이 아니에요/);
    await choose('애굽 사람들이 하수 물을 마시지 못하며');
    assert.match(await hint(),/“애굽 사람들이 하수 물을 마시지 못하며”는 물고기 칸의 일이 아니에요/);
    await choose('하수의 고기가 죽고');done.push('낱말 잇기');
  }else{
    await choose('출 7:20 펴기');await choose('이 장절을 물고기 칸에 넣기');
    assert.match(await hint(),/물고기 칸의 일이 적혀 있지 않아요/);
    await choose('출 7:21 펴기');await choose('이 장절을 물고기 칸에 넣기');done.push('장절 넣기');
  }
  await swatch('blue');
  assert.match(await hint(),/파란빛 견본과 사진의 물빛이 달라요/);
  await swatch('red');done.push('대 보기');
  if(age===1){await choose('그 물이 다 피로 변하고');await choose('그 물에서는 악취가 나니');done.push('낱말 잇기','낱말 잇기');}
  if(age===2){
    await choose('출 7:21 펴기');await choose('이 장절을 강물 칸에 넣기');
    assert.match(await hint(),/바로 앞 절에 적혀 있어요/);
    await choose('출 7:20 펴기');await choose('이 장절을 강물 칸에 넣기');
    await choose('출 7:21 펴기');await choose('이 장절을 냄새 칸에 넣기');done.push('장절 넣기','장절 넣기');
  }
  return done;
}

function checkEdge(edge,age,where){
  assert.equal(edge.fish,true,where+' 물고기 칸');
  assert.equal(edge.tint,'red',where+' 물빛 칸');
  assert.equal(edge.smell,true,where+' 냄새 칸');
  assert.deepEqual([...edge.links].sort(),age===0?[]:['fish','smell','tint'],where+' 말씀 잇기');
}

async function notesText(p,slots){
  const text=await p.locator(slots).evaluateAll(items=>items.map(li=>li.dataset.slot+':'+li.dataset.filled+':'+li.innerText.replace(/\s+/g,' ')));
  assert.equal(text.length,3,'물가 기록은 세 칸');
  for(const row of text)assert.match(row,/:true:/,'빈 칸이 남음 · '+row);
  for(const [slot,ref] of [['fish','출 7:21'],['tint','출 7:20'],['smell','출 7:21']])
    assert(text.find(r=>r.startsWith(slot+':')).includes(ref),slot+' 칸에 '+ref+'이 있어야 함 · '+text);
  return text;
}

// (가) 고센 강기슭: web/goshen/index.html?mission=riverbank
async function riverbank(browser,origin,age){
  const p=await browser.newPage({viewport:phone,hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(22000);
  await p.addInitScript(()=>{
    window.borderProbe={};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
      Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,options){
        return api.create(canvas,{...options,onFrame(frame){borderProbe.frame=frame;options.onFrame(frame);}});
      }}});
    }});
  });
  const button=name=>p.getByRole('button',{name,exact:true});
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')));
  // 세 아이 모두 물보다 뭍 쪽에 있는지. 물은 RiverScenery.shore(x)보다 z가 작은 곳이다.
  const dry=()=>p.evaluate(()=>borderProbe.frame.party.map(([x,z])=>+(z-RiverScenery.shore(x)).toFixed(3)));
  let stick;
  try{
    await p.goto(origin+'/goshen.html?mission=riverbank');
    await button(tiers[age]).tap();
    await p.waitForFunction(()=>window.borderProbe.frame);
    stick=await joystick(p);
    await walkTo(p,stick,-4,-1.2,.5,'water');
    // 물가에 닿자마자 최온이 냄새에 놀라 돌아선다 (출 7:21).
    await p.locator('#gs-feedback').filter({hasText:'냄새'}).waitFor({timeout:4000});
    // 물 쪽으로 계속 밀어도 세 아이는 물가에 멈춰 선다.
    let pushed=false,least=Infinity;
    for(let k=0;k<26;k++){
      await stick.steer(.194,-.981);await p.waitForTimeout(60);
      const f=await p.evaluate(()=>({pushing:!!borderProbe.frame.pushing,near:borderProbe.frame.near}));
      pushed=pushed||f.pushing;least=Math.min(least,...await dry());
    }
    if(age===0)await p.screenshot({path:path.join(out,'강기슭-물가-멈춤.png')});
    await stick.release();await p.waitForTimeout(250);
    assert(pushed,'물가에서 물 쪽으로 밀면 멈춤 표시가 나야 함');
    assert(least>0,'세 아이 가운데 누군가 물에 들어감 · 물까지 '+least);
    const frame=await p.evaluate(()=>borderProbe.frame);
    assert.equal(frame.near,'water','물가에서 할 일이 잡혀야 함');
    assert(frame.edge<.3,'물가에 닿아야 함 · '+frame.edge);
    const action=p.locator('#gs-action');
    assert.equal(await action.isDisabled(),false,'물가 단추가 켜져 있어야 함');
    assert.equal((await action.innerText()).trim(),'강물 사진 찍기');
    assert.equal((await saved()).edge.smell,true,'냄새 칸은 물가에 닿으면 채워짐');

    await action.tap();
    const shot=(await saved()).edge.shot;
    assert(shot.image.startsWith('data:image/jpeg;')&&shot.outline.length>4,'물가 사진이 저장되어야 함');
    const photo=button('내 물가 사진에서 물고기 짚기');
    await photo.tap({position:{x:4,y:4}});
    assert.match(await p.locator('.gs-pick-hint').innerText(),/물고기가 떠 있어요/);
    const [cx,cy]=centre(shot.outline),r=await photo.boundingBox();
    await photo.tap({position:{x:r.width*cx,y:r.height*cy}});
    const done=await fillRecord(p,age,{
      choose:name=>button(name).tap(),
      swatch:id=>p.locator('#gs-panel [data-swatch="'+id+'"]').tap(),
      hint:()=>p.locator('#gs-panel').innerText()
    });
    await p.getByRole('heading',{name:'붉은 강 물가에서'}).waitFor();
    if(age===0)await p.screenshot({path:path.join(out,'강기슭-물가-수첩.png')});
    checkEdge((await saved()).edge,age,'강기슭');
    assert(done.length>=3,'물가에서 손으로 한 일이 둘 이상이어야 함');

    // 다시 열어도 탐험 수첩에서 물가 기록을 읽을 수 있다.
    await p.reload();await p.waitForFunction(()=>window.borderProbe.frame);
    checkEdge((await saved()).edge,age,'다시 연 강기슭');
    await p.locator('#gs-notes').tap();
    await button('물가 기록 보기').tap();
    const rows=await notesText(p,'.gs-edge-slots li');
    assert.equal(await p.locator('.gs-edge-shot img').getAttribute('src'),shot.image,'물가 사진이 수첩에 남아야 함');
    assert.deepEqual(errors,[],'브라우저 실행 오류');
    console.log('(가) 강기슭',tiers[age],'· 물까지 가장 가까이',least.toFixed(2),'· 손으로 한 일',done.join(', '),'·',rows.length,'칸');
  }finally{if(stick)await stick.dispose();await p.close();}
}

// (나) 나일강 부두: web/river-quay.html. 부두 뭍은 z=-3.5에서 끝나고 그 너머가 강물이다.
async function quay(browser,age){
  const context=await browser.newContext({viewport:phone,hasTouch:true,isMobile:true,offline:true,deviceScaleFactor:1});
  const errors=[];context.on('weberror',e=>errors.push(e.error().message));
  const p=await openOfflineBundle(context,quayFile);
  const touch=await context.newCDPSession(p);
  const choose=name=>p.locator('#panel').getByRole('button',{name,exact:true}).tap();
  const data=()=>p.locator('#world').evaluate(el=>({...el.dataset}));
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')));
  const water=-3.5;
  const party=d=>[[+d.x,+d.z],...d.party.split(' ').map(v=>v.split(',').map(Number))];
  try{
    await p.locator('#age'+age).tap();await p.locator('#enter').tap();await choose('현장으로');
    assert.equal(await p.locator('#world').getAttribute('data-renderer'),'3d');
    const box=await p.locator('#stick').boundingBox();
    const c={x:box.x+box.width/2,y:box.y+box.height/2},reach=box.width*.4;
    const move=point=>touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
    // 나무 부두와 왕궁 길 사이, 물로 내려가는 돌계단 앞으로 걸어간다.
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[c]});
    const limit=Date.now()+45000;
    for(;;){
      const d=await data(),dx=-4.6-d.x,dz=-2.6-d.z,dist=Math.hypot(dx,dz);
      if(dist<.3)break;
      assert(Date.now()<limit,'부두 물가까지 걸어가지 못함 · '+JSON.stringify(d));
      const travel=reach*Math.min(1,dist/1.5);
      await move({x:c.x+travel*dx/dist,y:c.y+travel*dz/dist});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    }
    let pushed=false,least=Infinity,smell='';
    await move({x:c.x+3,y:c.y-reach});
    for(let k=0;k<20;k++){
      await p.waitForTimeout(60);
      const d=await data();pushed=pushed||d.pushing==='true';
      smell=smell||(await p.locator('#message').innerText()).match(/냄새/)?.[0]||'';
      least=Math.min(least,...party(d).map(([,z])=>z-water));
    }
    if(age===0)await p.screenshot({path:path.join(out,'부두-물가-멈춤.png')});
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForTimeout(250);
    assert(pushed,'부두 끝에서 물 쪽으로 밀면 멈춤 표시가 나야 함');
    assert(least>.3,'세 아이 가운데 누군가 물에 들어감 · 물까지 '+least);
    const d=await data();
    assert.equal(d.near,'edge','부두 물가에서 할 일이 잡혀야 함');
    assert.equal(await p.locator('#act').innerText(),'사진');
    assert.equal(await p.locator('#act').isDisabled(),false);
    assert.equal(smell,'냄새','부두 물가에 닿으면 최온이 냄새에 놀라야 함 (출 7:21)');
    assert.equal((await saved()).slots[age].edge.smell,true);

    await p.locator('#act').tap();
    const edge=(await saved()).slots[age].edge;
    assert(edge.photo&&edge.spots.length>=2,'물가 사진 위의 물고기 자리가 저장되어야 함');
    const image=await p.evaluate(a=>JSON.parse(localStorage.getItem('onyou.nile-quay.edge-photo.v1'))[a],age);
    assert(image.startsWith('data:image/jpeg;'),'물가 사진이 저장되어야 함');
    const photo=p.getByRole('button',{name:'내 물가 사진에서 물고기 짚기'});
    const r=await photo.locator('img').boundingBox();
    await p.touchscreen.tap(r.x+4,r.y+4);
    assert.match(await p.locator('.edge-hint').innerText(),/물고기가 떠 있어요/);
    await p.touchscreen.tap(r.x+r.width*edge.spots[0][0],r.y+r.height*edge.spots[0][1]);
    const done=await fillRecord(p,age,{choose,swatch:id=>p.locator('[data-swatch="'+id+'"]').tap(),hint:()=>p.locator('#content').innerText()});
    assert.equal(await p.locator('#panel-name').innerText(),'붉은 강 물가에서');
    if(age===0)await p.screenshot({path:path.join(out,'부두-물가-수첩.png')});
    checkEdge((await saved()).slots[age].edge,age,'부두');
    await choose('현장으로');
    assert.equal(await p.locator('#act').innerText(),'물가 수첩');

    // 다시 열어도 퀘스트 수첩에서 물가 기록을 읽을 수 있다. 본편 진행(부두 관측)은 그대로다.
    await p.reload();
    checkEdge((await saved()).slots[age].edge,age,'다시 연 부두');
    assert.equal((await saved()).slots[age].dock,false,'물가 기록은 부두 관측을 대신하지 않음');
    await p.locator('#enter').tap();
    await p.locator('#quest').tap();
    assert.match(await p.locator('#content').innerText(),/물가 기록 3\/3/);
    await choose('물가 기록 3/3');
    const rows=await notesText(p,'.edge-slots li');
    assert.equal(await p.locator('.edge-shot img').getAttribute('src'),image,'물가 사진이 수첩에 남아야 함');
    await choose('수첩으로');
    assert.equal(await p.locator('#panel-name').innerText(),'부두에서 끊긴 물길');
    assert.deepEqual(errors,[],'브라우저 실행 오류');
    console.log('(나) 부두',tiers[age],'· 물까지 가장 가까이',least.toFixed(2),'· 손으로 한 일',done.join(', '),'·',rows.length,'칸');
  }finally{await context.close();}
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--enable-unsafe-swiftshader']});
  try{
    const origin=await gameOrigin(browser);
    for(const age of [0,1,2])await riverbank(browser,origin,age);
    for(const age of [0,1,2])await quay(browser,age);
    console.log('첫째 재앙 물가 · 두 입구 세 나이 · 멈춤·물가 기록·다시 열기 · no errors');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
