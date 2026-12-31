'use strict';
// Only the local, isolated Chromium page receives an accelerated clock.
// Keep every logic tick (10 per second) and render the sampled frames on a real WebGL context.
const {serve}=require('../third/site-server'),{chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.resolve(__dirname,'../../../dist');
const dest=path.resolve(process.argv[2]||path.join(dist,'check/voyages'));
const site=path.resolve(process.argv[3]||path.join(dist,fs.readFileSync(path.join(dist,'site-path.txt'),'utf8').trim()));
const cases=process.argv.slice(4).map(Number);
(async()=>{
 const server=await serve(site);
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const issues=[];
 fs.mkdirSync(dest,{recursive:true});
 try{
  for(const n of cases.length?cases:[3,4,5,6,7,8,9,10]){
   const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   p.setDefaultTimeout(32000);
   p.on('pageerror',e=>{issues.push(e.message);console.log('ERR',e.stack?.slice(0,350))});
   p.on('console',e=>{if(e.type()==='error'){issues.push(e.text().slice(0,170));console.log('ERR',e.text().slice(0,350))}});
   await p.goto(server.url+'preview.html?play='+n);
   await p.locator('.ex-launch').waitFor();
   const key='bo:ex10:v1:run'+n;
   await p.evaluate(n=>{
    localStorage.setItem('bo:ex10:v1:run1','{"sentinel":1}');
    const original=EX10[n],Renderer=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.nextFrame=fn;return -1}return raf(fn)};
    window.renderNow=true;
    THREE.WebGLRenderer=class extends Renderer {
     constructor(...args){
      super(...args);const draw=this.render.bind(this);
      this.render=(world,lens)=>{if(window.renderNow){
       draw(world,lens);
       if(this.domElement.isConnected&&!this.getContext().isContextLost())window.triangles=Math.max(window.triangles||0,this.info.render.triangles);
      }};
     }
    };
    EX10[n]=(h,a,s)=>{window.state=s;window.handle=a;return original(h,a,s)};
    let i=0;
    window.step=(count)=>{
     for(let j=0;j<count;j++){
      window.renderNow=j===count-1;
      if(n===4||n===5){
       const row=state.rows.find(r=>!r.passed);
       if(row){
        const [k,kind]=row.items[0];
        const press=key=>document.dispatchEvent(new KeyboardEvent('keydown',{key}));
        if(k!==state.lane&&kind!=='fence')press(k>state.lane?'ArrowRight':'ArrowLeft');
        if((kind==='fence'&&row.d-state.d<6||kind==='gate'&&row.d-state.d<11)&&!state.cool)press('ArrowUp');
       }
      }
      nextFrame(100+100*i++);
     }
     return {elapsed:handle.time(),score:handle.score(),triangles:window.triangles,chains:state.chains,gates:state.gates,perfect:state.perfect};
    };
   },n);
   await p.locator('.ex-launch').tap();
   const step=k=>p.evaluate(k=>window.step(k),k);
   const shot=tag=>p.screenshot({path:path.join(dest,n+'-'+tag+'.jpg'),quality:92,type:'jpeg'});
   const first=await step(n===4?37:n===5?40:n===7?28:7);
   assert(first.triangles>50,'#'+n+' missing 3D');
   await shot('start');
   const tap=async selector=>p.locator(selector).tap();
   if(n===3){
    assert.equal(await p.locator('.brick-yard canvas').count(),1);
    await tap('[data-mat="0"]');await step(24);
    assert.equal(await p.evaluate(()=>window.state.got[0]),1);
    for(let i=0;i<2;i++){await tap('.yard-do');await step(5)}
    for(const k of [1,2]){await tap('[data-mat="'+k+'"]');await step(26)}
    await tap('.yard-do');await step(24);
    for(let i=0;i<3;i++){await tap('.yard-do');await step(5)}
    await tap('.yard-do');await step(22);
    for(const i of [0,1,2]){await tap('[data-form="'+i+'"]');await step(4)}
    assert.equal((await step(3)).score,4);
   }
   if(n===6)await tap('.sp3-dash');
   if(n===8){await tap('.sp3-dash');await tap('.sp3-action')}
   if(n===10)await tap('.ecGuide');
   await p.setViewportSize({width:740,height:360});
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
   await step(11);await shot('wide');
   await p.setViewportSize({width:390,height:844});
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
   const mid=await step(60);
   if(n===4){assert(mid.chains>0);assert(mid.perfect>0)}
   if(n===5){assert(mid.gates>0);assert(mid.perfect>0)}
   await shot('play');
   await tap('.ex-pause');await tap('.ex-leave');
   const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   assert.equal(saved.score,mid.score);
   await tap('[data-scene="'+n+'"]');await tap('.ex-launch');
   assert.equal((await step(1)).elapsed,saved.elapsed);
   for(let m=1;m<=10;m++){
    // Keep 100 ms logic steps all the way to the actual summary, no injected final score.
    await step(600);
   }
   await p.locator('.ex-summary').waitFor();
   const [best,run,other]=await p.evaluate(([key,n])=>[JSON.parse(localStorage.getItem('bo:ex10:v1:best'+n)),localStorage.getItem(key),localStorage.getItem('bo:ex10:v1:run1')],[key,n]);
   assert(best.best>=mid.score&&best.plays===1);assert.equal(run,null);assert.equal(other,'{"sentinel":1}');
   console.log('OK scene',n,'triangles',first.triangles,'resume',saved.score,'600s best',best.best);
   await p.close();
   assert.deepEqual(issues,[]);
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

