'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const [,,folder,out]=process.argv;
 if(!folder||!out)throw Error('Usage: node tools/test/full/yard-voyage.js <site-directory> <output-directory>');
 const server=await serve(path.resolve(folder)),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 fs.mkdirSync(out,{recursive:true});const errors=[];
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(16000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,250))}});
 await p.goto(server.url+'preview.html'+'?play=3');await p.locator('.ex-launch').waitFor();
 await p.evaluate(async()=>{await BOSummer.warm(3).decode();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))});await p.screenshot({path:out+'/intro.jpg',type:'jpeg',quality:90});await p.evaluate(async()=>{
 await BOSummer.warm(3).decode();
 const f=EX10[3],R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 // The isolated page advances through all physics ticks. Only sample frames are painted.
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW){draw(...a);window.calls=this.info.render.calls;window.tris=this.info.render.triangles}}}};
 EX10[3]=(h,a,s)=>{window.S=s;window.A=a;window.H=h;return f(h,a,s)};
 window.frameN=0;
 window.sim=(steps,dt=100)=>{
  for(let i=0;i<steps;i++){
   window.SHOW=i===steps-1;
   advance(100+frameN++*dt)
  }
  return [frameN,A.score(),S.got,S.phase,S.knead,S.done,S.yard,S.batches,calls,tris];
 };
 });
 const go=(n=1,dt=100)=>p.evaluate(([n,t])=>sim(n,t),[n,dt]),tap=s=>p.locator(s).tap(),snap=async id=>{await p.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:92})};
 const size=async(width,height)=>{await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await go(3)};
const at=async (d,id,step=100)=>{let z=await p.evaluate(([d,step])=>{while(S.sailing&&S.sailing.d<d&&!S.sailing.done&&A.time()<80){SHOW=false;advance(100+frameN++*step)};sim(1,step);return [S.sailing?.d,S.sailing?.flowers,S.sailing?.gates,S.sailing?.bump,A.score(),calls,tris]},[d,step]);console.log(id,z);await snap(id)};
await p.locator('.ex-sail').tap();await go(4);await snap('start');await size(636,600);await snap('square');await size(844,390);await snap('wide');await size(390,844);
await at(12,'lotus');await tap('.ferry-right');await at(25,'starboard');await at(31,'turbo');await tap('.ferry-left');await at(41,'first');await at(47,'gate');await tap('.ferry-left');
await at(60,'sun');await at(68,'bend');await at(78,'canyon');await at(81,'pass');await tap('.ferry-right');await at(93,'gate2');await tap('.ferry-right');await at(98,'rocks');await at(106,'temple');await at(116,'goleft');await tap('.ferry-left');await at(122,'last');await at(126,'approach');await tap('.ferry-left');await at(145,'sprint');await at(156,'arrival');await tap('.ferry-right');await at(169,'end');await at(172,'done');
console.log(await p.evaluate(()=>S.sailing));await go(20);await snap('perfect');await size(844,390);await snap('widebonus');await size(390,844);
assert.deepEqual(await p.evaluate(()=>[A.score(),S.sailing.flowers,S.sailing.gates,S.sailing.bump,S.nav.paid]),[12,6,3,0,1]);await tap('.ferry-home');await go(4);await snap('back');await tap('.yard-launch');await go(5);await snap('again');
 await at(172,'practice');
 assert.deepEqual(await p.evaluate(()=>[A.score(),S.sailing.reward,S.nav.paid,S.nav.done]),[12,0,1,2]);
 assert.deepEqual(errors,[]);
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
