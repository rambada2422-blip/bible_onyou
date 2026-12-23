// Run from the repository root with a local build-site server. No save writes or scene jumps.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:3722';
const out = path.resolve(process.argv[3] || 'dist/final-quality');
const mode = process.argv[4] || 'walk';
fs.mkdirSync(out, {recursive:true});
const sizes = [[320,568],[360,800],[390,844],[412,915],[844,390],[768,1024],[1024,768],[1280,800],[1366,768]];
const log = {};
const save = () => fs.writeFileSync(path.join(out, mode + '.json'),JSON.stringify(log,null,2));
async function shot(p,id) {
  await p.evaluate(()=>document.fonts.ready);
  const capture = await p.context().newCDPSession(p);
  try {
    const result = await capture.send('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});
    fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(result.data,'base64'));
  } finally { await capture.detach(); }
}
const button = (f,name) => f.getByRole('button',{name,exact:true});
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));

// Read the rendered frame, leader projection and audio output level. Keep game inputs and state intact.
function observe() {
  const Audio = window.AudioContext;
  if (Audio) window.AudioContext = class extends Audio {
    constructor(...args) {
      super(...args);
      const meter=this.createAnalyser();
      meter.fftSize=256;
      const native=AudioNode.prototype.connect;
      const ctx=this;
      AudioNode.prototype.connect=function(to,...rest){
        if (to===ctx.destination) native.call(this,meter);
        return native.call(this,to,...rest);
      };
      window.qaAudioState=()=>ctx.state;
      window.sampleAudio=()=>{const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs));};
    }
  };
  Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
    Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,opts){
      let world;
      const history=window.qaFrames=[];
      world=api.create(canvas,{...opts,onFrame(frame){
        opts.onFrame(frame);
        if (!world) return;
        const {x,z,speed,facing,faded,near,lookAngle}=frame;
        const point=world.project(x,z,.65);
        history.push({t:performance.now(),x,z,speed,facing,faded,near,lookAngle,px:point.x*innerWidth,py:point.y*innerHeight});
        if(history.length>3500)history.shift();
      }});
      window.qaPickLeader=()=>{
        const f=history.at(-1),r=canvas.getBoundingClientRect();
        const point=world.project(f.x,f.z,1.55*1.12*.54);
        return world.pick({clientX:r.x+r.width*point.x,clientY:r.y+r.height*point.y})?.id;
      };
      return world;
    }}});
  }});
}
async function frameOf(p) {
  await p.locator('#village-shell[open]').waitFor();
  const f = await (await p.locator('#village-frame').elementHandle()).contentFrame();
  await f.waitForFunction(()=>window.qaFrames?.length>0,null,{timeout:30000});
  return f;
}
async function boxes(f,selectors) {
  return f.evaluate(selectors=>({
    viewport:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth-innerWidth,
    controls:Object.fromEntries(selectors.map(sel=>{
      const e=document.querySelector(sel);
      if(!e||!e.getClientRects().length)return [sel,null];
      const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
      const hit=(x,y)=>e.contains(document.elementFromPoint(x,y));
      const near=[[-21.5,0],[21.5,0],[0,-21.5],[0,21.5]].every(([dx,dy])=>hit(x+dx,y+dy));
      return [sel,{rect:[b.x,b.y,b.width,b.height].map(n=>Math.round(n*10)/10),font:getComputedStyle(e).fontSize,hit:hit(x,y),hit44:near}];
    })),leader:window.qaFrames?.at(-1)
  }),selectors);
}
async function landing(p,setup,friend=0) {
  await p.goto(base+'/index.html');
  await p.locator('#title-main').waitFor();
  if(setup){
    await shot(p,'01-title');
    const sound=p.locator('button.entry-sound'),initial=await sound.getAttribute('aria-pressed');
    await sound.click(); assert.notEqual(await sound.getAttribute('aria-pressed'),initial);
    await sound.click(); assert.equal(await sound.getAttribute('aria-pressed'),initial);
    await p.locator('#title-main').click();
    await p.locator('.tier').first().click();
    await p.locator('.char').nth(1).click();
    await shot(p,'02-friend');
    await button(p,'출발 준비 완료').click();
    await p.locator('#campaign-open').waitFor();
    await shot(p,'03-timetable');
    await p.locator('#campaign-open').click();
    await p.locator('#campaign-continue').waitFor();
    await shot(p,'04-campaign');
    await button(p,'처음 화면').click();
  }
  if (!setup) {
    await p.locator('#title-main').click();
    await p.locator('.tier').first().click();
    await p.locator('.char').nth(friend).click();
    await button(p,'출발 준비 완료').click();
    await p.locator('.hub #campaign-open').waitFor();
    await button(p,'처음 화면').click();
  }
  await p.locator('#title-more > summary').click();
  await button(p,'구름을 따라 · 출애굽기 원정').click();
  await p.locator('#cx-road').waitFor();
  if(setup)await shot(p,'05-expedition');
  await p.locator('#cx-road').click();
}
async function controls(p,f) {
  const client=await p.context().newCDPSession(p);
  const rect=await f.locator('#gs-stick').boundingBox();
  const mid={x:rect.x+rect.width/2,y:rect.y+rect.height/2};
  let pressed=false;
  async function steer(dx,dz,strength=1){
    if(!pressed){
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[mid]});
      pressed=true;
    }
    const norm=Math.hypot(dx,dz)*Math.SQRT2;
    await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
      x:mid.x+(dx-dz)/norm*rect.width*.43*strength,y:mid.y+(dx+dz)/norm*rect.height*.43*strength
    }]});
  }
  async function release(){
    if(pressed)await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    pressed=false;
  }
  async function walk(x,z){
    const until=Date.now()+25000;
    while(Date.now()<until){
      const at=await f.evaluate(()=>window.qaFrames.at(-1));
      const remaining=Math.hypot(x-at.x,z-at.z);
      if(remaining<.32){
        await release();
        await f.waitForFunction(()=>window.qaFrames.at(-1).speed<.05,null,{timeout:5000});
        return;
      }
      // Slow the thumb as the target approaches so a delayed input does not run past a doorway.
      await steer(x-at.x,z-at.z,Math.min(1,Math.max(.45,remaining)));
      await delay(70);
    }
    const last=await f.evaluate(()=>window.qaFrames.at(-1));
    throw Error('Joystick did not reach '+[x,z]+'; last '+JSON.stringify(last));
  }
  return {steer,release,walk};
}
const hud=['#gs-stick','#gs-action','#gs-task-box','#gs-sound','.gs-back','#gs-help'];
const mapControls=['#rd-act','#rd-hint','#rd-undo','#rd-help','#rd-zoom','#rd-task','.rd-pad'];
async function pressClay(p) {
  await p.locator('[data-go=e]').click();
  await p.locator('#rd-act').click();
  await button(p,'손으로 고르게 누르기').click();
  for(let i=0;i<3;i++)await button(p,'흙을 한 겹 누르기').click();
}
async function deliver(p){
  for(const d of 'esenwnee')await p.locator('[data-go='+d+']').click();
}
async function walkThrough(p){
  await landing(p,true);
  const f=await frameOf(p),start=Date.now();
  const mark=k=>{log.times[k]=(Date.now()-start)/1000;save();};
  log.times={};
  log.firstGoal=await f.locator('#gs-task').innerText();
  await shot(p,'06-village');mark('entry');
  const audio=f.locator('#gs-sound');
  log.sound={before:await audio.getAttribute('aria-label')};
  async function level(){
    let peak=0;for(let i=0;i<12;i++){peak=Math.max(peak,await f.evaluate(()=>window.sampleAudio?.()||0));await delay(50);}return peak;
  }
  await audio.click();await delay(250);log.sound.after=await audio.getAttribute('aria-label');log.sound.firstPeak=await level();
  await audio.click();await delay(450);log.sound.restored=await audio.getAttribute('aria-label');log.sound.secondPeak=await level();
  const stick=await controls(p,f);
  await stick.steer(1,0);await delay(260);await shot(p,'07-stride');await stick.release();
  await delay(360);await shot(p,'08-stop');
  await stick.walk(-5.65,.25);
  await f.locator('#gs-action').click();
  await button(f,'골목으로 걷기').click();mark('family');
  await stick.walk(-1.8,0);await stick.walk(0,0);
  await shot(p,'09-corner');log.corner=await f.evaluate(()=>qaFrames.at(-1));
  await f.locator('#gs-action').click();
  await button(f,'계속 걷기').click();mark('corner');
  await stick.steer(1,-.35);await delay(620);await stick.steer(-1,0);await delay(195);await stick.steer(1,0);await delay(195);
  await stick.release();await delay(230);await shot(p,'10-wall');
  await stick.walk(0,-1.8);await stick.walk(3.30,-1.50);
  await shot(p,'11-yard');mark('yard');
  await f.locator('#gs-action').click();
  await shot(p,'12-yard-sheet');
  log.motion=await f.evaluate(()=>qaFrames);
  await button(f,'수첩 모형 펴기').click();
  await p.locator('#village-shell').waitFor({state:'hidden'});await delay(330);
  await shot(p,'13-model');mark('model');
  await pressClay(p);mark('loaded');
  await p.locator('[data-go=e]').click();
  for(let i=0;i<3;i++)await p.locator('#rd-hint').click();
  await shot(p,'14-help');
  await p.locator('#rd-undo').click();
  await deliver(p);await shot(p,'15-delivery');mark('delivery');
  await p.locator('#rd-act').click();
  const back=await frameOf(p);await button(back,'다음 현장 준비하기').waitFor();
  await shot(p,'16-notebook');mark('return');
  await button(back,'다음 현장 준비하기').click();
  await p.locator('#village-shell').waitFor({state:'hidden'});await delay(350);await button(p,'관찰 렌즈').click();
  await button(p,'다음 현장으로').click();
  await p.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();mark('river');
}
async function matrix(p){
  await landing(p,false);const f=await frameOf(p);
  log.village={};log.model={};log.ageGoal=await f.locator('#gs-task').innerText();
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height}); await delay(280);
    const id=width+'x'+height;
    log.village[id]=await boxes(f,hud);await shot(p,'v-'+id);
  }
  await p.setViewportSize({width:390,height:844});await delay(300);
  await f.locator('.gs-back').click();await p.locator('#village-shell').waitFor({state:'hidden'});await delay(330);
  await pressClay(p);await p.locator('[data-go=e]').click();
  for(let i=0;i<3;i++)await p.locator('#rd-hint').click();
  for(const [width,height] of sizes){
    await p.setViewportSize({width,height});await delay(280);
    const id=width+'x'+height;log.model[id]=await boxes(p,mapControls);await shot(p,'m-'+id);
  }
  await p.setViewportSize({width:390,height:844});await delay(250);
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s);
  const prior=await read();await p.reload();await p.locator('#rd-hint').waitFor();
  assert.deepEqual(await read(),prior);log.reopen='same puzzle state';
  if (mode === 'matrix-still') {
    for (const [scene, buttons] of [['village',['#gs-stick','#gs-action','#gs-sound','.gs-back','#gs-help']],
        ['model',['#rd-act','#rd-hint','#rd-undo','#rd-help']]]) {
      for (const [size, sample] of Object.entries(log[scene])) {
        assert.equal(sample.overflow,0,scene+' '+size);
        for (const selector of buttons) {
          const control = sample.controls[selector], [x,y,w,h] = control.rect;
          assert(control.hit && x >= -.5 && y >= -.5 && x+w <= sample.viewport[0]+.5 &&
            y+h <= sample.viewport[1]+.5, scene+' '+size+' '+selector+' '+control.rect);
        }
      }
    }
  }
}
async function fallback(p){
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await landing(p,false);await p.locator('#rd-act').waitFor();
  await p.waitForFunction(()=>!document.querySelector('#village-shell')?.open && /3D|수첩/.test(document.querySelector('#rd-toast')?.textContent));
  log.fallback=await p.locator('#rd-toast').innerText();await shot(p,'no-webgl');
  await pressClay(p);await deliver(p);
  await p.locator('#rd-act').click();
  await button(p,'관찰 렌즈').waitFor();log.completed='equipment available under 4x CPU throttle';
}
async function movement(p){
  await landing(p,false);
  const f=await frameOf(p),input=await controls(p,f);
  const movie=path.join(out,'movement-frames');
  fs.mkdirSync(movie,{recursive:true});
  const stream=await p.context().newCDPSession(p);
  const stamps=[];
  stream.on('Page.screencastFrame',event=>{
    stream.send('Page.screencastFrameAck',{sessionId:event.sessionId}).catch(()=>{});
    const name='frame-'+String(stamps.length).padStart(4,'0')+'.jpg';
    fs.writeFileSync(path.join(movie,name),Buffer.from(event.data,'base64'));
    stamps.push({name,time:event.metadata.timestamp});
  });
  await f.evaluate(()=>{
    window.qaInputs=[];
    for(const type of ['pointerdown','pointermove','pointerup'])document.addEventListener(type,e=>{
      if(e.target.closest('#gs-stick'))qaInputs.push({type,t:performance.now()});
    },true);
  });
  await stream.send('Page.startScreencast',{format:'jpeg',quality:82,maxWidth:390,maxHeight:844,everyNthFrame:1});
  await delay(300);
  await input.steer(1,0);await delay(750);await input.release();await delay(460);
  await input.steer(1,0);await delay(270);await input.steer(-1,0);await delay(460);await input.release();await delay(550);
  await input.steer(1,0);await delay(650);await input.release();await delay(420);
  await f.waitForFunction(()=>qaFrames.at(-1).t>qaInputs.at(-1).t && qaFrames.at(-1).speed<.05,null,{timeout:20000});
  await stream.send('Page.stopScreencast');
  log.events=await f.evaluate(()=>qaInputs);
  log.frames=await f.evaluate(()=>qaFrames.filter(frame=>frame.t>=qaInputs[0].t-250));
  assert(log.frames.some(f=>f.speed>1),'Joystick produced visible movement');
  assert(log.frames.at(-1).speed<.05,'Released joystick stopped');
  const list=stamps.flatMap((s,i)=>["file '"+s.name+"'","duration "+Math.max(.02,(stamps[i+1]?.time||s.time+.12)-s.time).toFixed(4)]);
  list.push("file '"+stamps.at(-1).name+"'");
  fs.writeFileSync(path.join(movie,'frames.txt'),list.join('\n')+'\n');
  log.filmFrames=stamps.length;
}
async function timedWalk(p,alreadyEntered=false){
  if(!alreadyEntered)await landing(p,false);
  const start=Date.now(),f=await frameOf(p),stick=await controls(p,f);
  const mark=k=>{log.times[k]=Math.round((Date.now()-start)/10)/100;};
  log.times={};mark('ready');
  const guide = f.locator('#gs-stick .gs-coach');
  const hasJournal = await guide.isVisible();
  if (mode === 'journal') assert.ok(hasJournal, 'guide on a new village profile');
  if (hasJournal) {
    assert.equal(await guide.locator('.gs-coach-label').innerText(), '누른 채 밀기');
    await f.locator('#gs-stick').tap();
    assert.ok(await guide.isVisible(), 'one tap keeps the instruction on screen');
    await shot(p, 'guide');
  }
  // 가족의 관찰 반경 안에서 입구로부터 한 몸길이(1.7)보다 멀리 걷는다.
  await stick.walk(-5.09,.90);
  const label=await f.locator('#gs-action').innerText();
  assert(label.includes('문 앞 가족 보기'),'Expected family action at rest, saw '+label+' '+JSON.stringify(await f.evaluate(()=>qaFrames.at(-1))));
  await f.locator('#gs-action').click();
  if (await f.locator('.gs-field-photo').count()) {
    const image = f.locator('.gs-field-photo img');
    assert.deepEqual(await image.evaluate(async el => { await el.decode(); return [el.naturalWidth, el.naturalHeight]; }), [320,240]);
    await shot(p,'family-receipt');
  }
  await button(f,'골목으로 걷기').click();mark('family');
  if (hasJournal) assert.equal(await guide.isVisible(), false, 'instruction clears after walking');
  await stick.walk(-1.8,0);await stick.walk(0,0);await f.locator('#gs-action').click();await button(f,'계속 걷기').click();mark('corner');
  await stick.walk(0,-1.8);await stick.walk(3.30,-1.50);
  await f.locator('#gs-action').click();await button(f,'수첩 모형 펴기').click();
  await p.locator('#village-shell').waitFor({state:'hidden'});await delay(330);mark('model');
  await pressClay(p);await deliver(p);mark('delivered');
  await p.locator('#rd-act').click();const back=await frameOf(p);
  if (hasJournal) {
    const places = back.locator('#gs-panel .gs-stamp');
    await places.first().waitFor();
    const names = await places.evaluateAll(nodes => nodes.map(node => node.dataset.place));
    assert.deepEqual(names, ['family', 'corner']);
    await shot(p, 'two-observed-places');
    await places.first().tap();
    const photo = back.locator('#gs-panel img.gs-photo');
    await photo.waitFor();
    const dimensions = await photo.evaluate(async element => {
      await element.decode();
      return [element.naturalWidth, element.naturalHeight];
    });
    assert.deepEqual(dimensions, [320, 240]);
    await shot(p, 'observed-family');
    await button(back, '수첩으로 돌아가기').tap();
    console.log('직접 본 두 장소와 실제 사진 크기', JSON.stringify({ names, dimensions }));
  }
  await button(back,'다음 현장 준비하기').click();
  await p.locator('#village-shell').waitFor({state:'hidden'});await delay(350);
  await button(p,'관찰 렌즈').click();await button(p,'다음 현장으로').click();
  await p.getByRole('heading',{name:'누이가 보던 강둑'}).waitFor();mark('river');
  return log.times;
}


module.exports={observe,timedWalk,pressClay,deliver,controls,frameOf};
if(require.main===module) (async()=>{
  const browser=await chromium.launch({args:mode==='fallback'?['--disable-webgl']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,
      reducedMotion:mode==='matrix-still'?'reduce':'no-preference'});
    await ctx.addInitScript(observe);const p=await ctx.newPage();p.setDefaultTimeout(45000);
    log.errors=[];log.http=[];ctx.on('weberror',e=>log.errors.push(e.error().message));
    p.on('response',r=>{if(r.status()>=400)log.http.push([r.status(),new URL(r.url()).pathname]);});
    if(mode==='walk')await walkThrough(p);
    else if(mode==='party'){
      log.members=[];
      for(const friend of [0,1,2]){
        const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
        try{
          await c.addInitScript(observe);const t=await c.newPage();await landing(t,false,friend);
          const f=await frameOf(t);
          const picked=await t.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).char);
          const leader=await f.evaluate(()=>qaPickLeader());
          log.members.push({picked,leader});
          assert.equal(leader,'hyu');
        }finally{await c.close();}
      }
    }
    else if(mode==='loss'){
      await landing(p,false);const f=await frameOf(p);
      await f.evaluate(()=>{
        const canvas=document.querySelector('#goshen-world');
        const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')||canvas.getContext('experimental-webgl');
        const loss=gl.getExtension('WEBGL_lose_context');
        canvas.addEventListener('webglcontextlost',()=>{window.qaLost=true;},{once:true});
        loss.loseContext();
      });
      await f.waitForFunction(()=>window.qaLost);
      await delay(1500);log.autoClosed=await p.locator('#village-shell').evaluate(e=>!e.open);
      if(!log.autoClosed){
        log.controls=await f.locator('.gs-back').isVisible();await shot(p,'context-loss');
        await f.locator('.gs-back').click();
      }
      await p.locator('#village-shell').waitFor({state:'hidden'});await delay(350);
      await p.locator('#rd-village').click();await frameOf(p);log.reenter='3D rendered again';
    }
    else if(mode==='small'){
      await p.setViewportSize({width:320,height:568});
      await landing(p,false);const f=await frameOf(p);
      await f.locator('.gs-back').click();await p.locator('#village-shell').waitFor({state:'hidden'});await delay(350);
      await pressClay(p);await p.locator('[data-go=e]').click();
      for(let i=0;i<3;i++)await p.locator('#rd-hint').click();
      await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(120);
      const extent=()=>p.locator('#rd-undo').evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,scrollY};});
      log.before=await extent();await shot(p,'small-before');
      const style=await p.addStyleTag({path:path.join(__dirname,'small-screen.css')});
      log.after=await extent();await shot(p,'small-after');
      assert(log.before.bottom>568 && log.after.bottom<=568 && log.after.height>=44);
      await style.evaluate(el=>el.remove());
      await p.locator('#rd-undo').scrollIntoViewIfNeeded();
      log.afterScroll=await extent();await p.locator('#rd-undo').tap();
      log.afterUndo=await p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s);
    }
    else if(mode==='clay'){
      await landing(p,false);const f=await frameOf(p);
      await f.locator('.gs-back').click();await p.locator('#village-shell').waitFor({state:'hidden'});await delay(350);
      await p.locator('[data-go=e]').click();await p.locator('#rd-act').click();
      await button(p,'손으로 고르게 누르기').click();await button(p,'흙을 한 겹 누르기').click();
      await shot(p,'clay');
    }
    else if(mode==='motion')await movement(p);
    else if(mode==='controls-fixed'){
      await p.setViewportSize({width:320,height:568});
      await p.goto(base+'/index.html');
      await p.locator('#title-main').tap();
      await p.locator('.tier').first().tap();
      await p.locator('.char').first().tap();
      await button(p,'출발 준비 완료').tap();
      const entrance=p.locator('.hub #hub-goshen');
      async function visibleRect(locator){
        await locator.waitFor();
        return locator.evaluate(el=>{
          const r=el.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
          return {top:r.top,bottom:r.bottom,width:r.width,height:r.height,scrollY,
            hit:el.contains(document.elementFromPoint(cx,cy))};
        });
      }
      log.hub=await visibleRect(entrance);
      assert(log.hub.top>=0 && log.hub.bottom<=568 && log.hub.hit);
      await shot(p,'native-hub-320');
      await entrance.tap();
      await p.locator('#village-shell[open][data-state=ready]').waitFor({timeout:90000});
      await p.frameLocator('#village-frame').locator('.gs-back').tap({timeout:90000});
      await p.locator('#village-shell').waitFor({state:'hidden',timeout:90000});
      await delay(350);
      await pressClay(p);await p.locator('[data-go=e]').tap();
      for(let i=0;i<3;i++)await p.locator('#rd-hint').tap();
      await p.evaluate(()=>scrollTo(0,0));
      const undo=p.locator('#rd-undo');
      log.undo=await visibleRect(undo);
      assert(log.undo.top>=0 && log.undo.bottom<=568 && log.undo.height>=44 && log.undo.hit && log.undo.scrollY===0);
      await shot(p,'native-undo-320');
      const cart=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('onyou.exodus.road.v1')).s.cart);
      log.before=await cart();
      await undo.tap();log.after=await cart();
      assert.deepEqual(log.before,{x:5,y:4});assert.deepEqual(log.after,{x:4,y:4});
      await p.setViewportSize({width:844,height:390});await delay(300);
      await p.setViewportSize({width:320,height:568});await delay(300);
      assert.deepEqual(await cart(),log.after);
      await p.goto(base+'/index.html');
      if(await p.locator('#title-main').innerText().then(t=>t.includes('이어서 탐험하기')))await p.locator('#title-main').tap();
      else{await p.locator('#title-more > summary').tap();await button(p,'출애굽기 시간표').tap();}
      await entrance.tap();await p.locator('#rd-act').waitFor();
      await p.locator('#village-shell').waitFor({state:'hidden'});
      assert.deepEqual(await cart(),log.after);
      log.resume='same cart, no new village traversal';
    }
    else if(mode==='art'){
      await landing(p,false);
      const f=await frameOf(p),stick=await controls(p,f);
      await shot(p,'06-village');
      await stick.walk(-1.8,0);await stick.walk(0,0);
      await stick.walk(0,-1.8);await stick.walk(3.30,-1.50);
      await shot(p,'11-yard');
      await f.locator('#gs-action').tap();
      await button(f,'수첩 모형 펴기').tap();
      await p.locator('#village-shell').waitFor({state:'hidden',timeout:90000});
      await delay(350);
      await pressClay(p);
      await p.locator('[data-go=e]').tap();
      for(let i=0;i<3;i++)await p.locator('#rd-hint').tap();
      await shot(p,'14-help');
    }
    else if(mode==='lowcpu'){
      const session=await p.context().newCDPSession(p);
      await session.send('Emulation.setCPUThrottlingRate',{rate:4});
      await p.setViewportSize({width:320,height:568});
      await landing(p,false);
      const f=await frameOf(p);
      log.graphics=await f.evaluate(()=>{
        const canvas=document.getElementById('goshen-world');
        const gl=canvas.getContext('webgl2') || canvas.getContext('webgl');
        const tag=gl?.getExtension('WEBGL_debug_renderer_info');
        return {width:canvas.width,height:canvas.height,available:!!gl,
          renderer:tag?gl.getParameter(tag.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER)};
      });
      assert(log.graphics.available,'3D renderer must be live for the CPU-only case');
      await timedWalk(p,true);
    }
    else if(mode==='timing'||mode==='journal')await timedWalk(p);
    else if(mode==='matrix'||mode==='matrix-still')await matrix(p);
    else if(mode==='fallback')await fallback(p);
    else throw Error('Unknown mode '+mode);
    assert.deepEqual(log.errors,[]);assert.deepEqual(log.http,[]);log.passed=true;
  }finally{save();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
