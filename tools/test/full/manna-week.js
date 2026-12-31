'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const [,,folder,out]=process.argv;
 if(!folder||!out)throw Error('node tools/test/full/manna-week.js <site> <screenshots>');
 const server=await serve(path.resolve(folder)),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 fs.mkdirSync(out,{recursive:true});const errors=[];
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(16000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,250))}});
 await p.goto(server.url+'preview.html'+'?play=7');await p.locator('.ex-launch').waitFor();
 await p.evaluate(async()=>{await BOSummer.warm(7).decode();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))});await p.screenshot({path:out+'/intro.jpg',type:'jpeg',quality:90});await p.evaluate(async()=>{
 await BOSummer.warm(7).decode();
 const f=BOMeadow,R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW){draw(...a);window.calls=this.info.render.calls;window.tris=this.info.render.triangles}}}};
 BOMeadow=(h,a,s)=>{window.S=s;window.A=a;window.H=h;return f(h,a,s)};
 document.querySelector('.ex-meadow').click();
 window.frameN=0;
 window.sim=(steps,dt=100)=>{
  for(let i=0;i<steps;i++){
   window.SHOW=i===steps-1;
   advance(100+frameN++*dt)
  }
  return [A.score(),S.grove.day,S.grove.count,S.grove.mode,S.grove.delivered,A.time(),calls,tris];
 };
 });
 const go=(n=1,dt=100)=>p.evaluate(([n,t])=>sim(n,t),[n,dt]),tap=s=>p.locator(s).tap(),snap=async id=>{await p.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:92})};
 const size=async(width,height)=>{await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await go(3)};
await go(3); await snap('start');await size(844,390); await snap('wide'); await size(390,844);
const state=()=>p.evaluate(()=>JSON.parse(JSON.stringify(S.grove)));await tap('.dew-reach');await go(15);assert.equal((await state()).count,1);
await tap('.ex-pause');await tap('.ex-leave');const prev=await state();await tap('[data-scene="7"]');await tap('.ex-launch');await go(1);assert.equal((await state()).mask,prev.mask);assert.equal((await state()).count,1);
for(let i=0;i<62;i++){let x=await state();if(x.week>1)break;if(x.mode==='dance'){await snap('arrive'+x.day);await go(23);continue}if(x.mode==='rest'){let score=await p.evaluate(()=>A.score());await snap('rest');await go(16);assert.equal((await state()).mode,'rest');assert.equal(await p.evaluate(()=>A.score()),score);await go(38);continue}
 if(x.day===6)assert.equal(x.need,6);
 await tap('.dew-reach');await go(19);}
let d=await state(); assert.equal(d.week,2);assert.equal(d.delivered,21);
const before=await p.evaluate(()=>[A.time(),A.score()]);
await tap('.ex-pause');await tap('.ex-leave');await tap('[data-scene="7"]');await tap('.ex-meadow');
await go(4);await snap('run');await p.locator('.hv-pads').waitFor();
await tap('.ex-pause');await tap('.ex-leave');await tap('[data-scene="7"]');await tap('.ex-meadow');await go(2);
const after=await p.evaluate(()=>[A.time(),A.score()]);assert.ok(after[0]>=before[0]&&after[0]<before[0]+1);assert.equal(after[1],before[1]);assert.equal((await state()).delivered,21);
for(let i=0;i<10;i++){if(await p.locator('.ex-summary').count())break;await go(600)}await p.locator('.ex-summary').waitFor(); console.log('600s PASS');
 assert.deepEqual(errors,[]);
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
