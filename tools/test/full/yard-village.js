'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const [,,folder,out]=process.argv;
 if(!folder||!out)throw Error('Usage: node tools/test/full/yard-village.js <site-directory> <output-directory>');
 const server=await serve(path.resolve(folder)),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 fs.mkdirSync(out,{recursive:true});const errors=[];
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(18000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,250))}});
 await p.goto(server.url+'preview.html'+'?play=3');await p.locator('.ex-launch').waitFor();
 await p.evaluate(async()=>{
 await BOSummer.warm(3).decode();
 const f=EX10[3],R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW){draw(...a);window.calls=this.info.render.calls;window.tris=this.info.render.triangles}}}};
 EX10[3]=(h,a,s)=>{window.S=s;window.A=a;window.H=h;return f(h,a,s)};
 document.querySelector('.ex-launch').click();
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
 const mat=i=>'[data-mat="'+i+'"]';
 const act='.yard-do';
 // The offline browser advances the real game clock. Skip intermediate GPU draws, never inject scores or completion flags.
 const stepTo=async(target,secs=610)=>p.evaluate(([target,secs])=>{
 let cd=0;SHOW=false;
 while(A.time()<secs&&A.time()<599&&A.score()<target){
  advance(100+frameN++*100);
  const btn=document.querySelector('.yard-do');
  if(!btn||--cd>0||btn.classList.contains('yard-walking')||document.querySelector('.seeing-hut'))continue;
  const b=!btn.hidden?btn:document.querySelector('.yard-now:not(:disabled)');
  if(b){b.click();cd=8;}
 }
 return [A.score(),A.time(),S.yard,S.batches];},[target,secs]);
await go(9);await snap('entry');await tap('.yard-hut');await go(6);await snap('hut0');await tap('.yard-hut');
const box=await p.locator(act).boundingBox();await p.mouse.move(box.x+15,box.y+18);await p.mouse.down();await go(43);await p.mouse.up();let held=await go(3);assert.deepEqual(held[2],[7,0,0]);await snap('hold');
console.log('hold passed',held);for(let g of [12,36,72,120,180]){
 let v=await stepTo(g);console.log('target',g,v);assert(v[0]>=g);
 await go(38);await snap('village'+g);if(!(await p.locator('.seeing-hut').count()))await tap('.yard-hut');
 await go(9);await snap('hut'+g);
 await size(844,390);await snap('hutWide'+g);
 await size(390,844);await tap('.yard-hut');await go(12);
}
await tap('.ex-pause');await tap('.ex-leave');await tap('[data-scene="3"]');await tap('.ex-launch');const saved=await go(1);assert(saved[1]>=180);assert.equal(await p.locator('.yard-hut').innerText(),'창고 완성');
await stepTo(950,562);await go(7);await snap('end');await size(636,600);await snap('finish');await size(844,390);await snap('finishWide');
console.log('PASS',await go(1));
 assert.deepEqual(errors,[]);
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
