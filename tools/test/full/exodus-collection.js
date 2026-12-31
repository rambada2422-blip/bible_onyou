'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const [,,folder,name]=process.argv;
 if(!folder||!name)throw Error('node tools/test/full/exodus-collection.js <site> <output>');
 const server=await serve(path.resolve(folder)),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const errors=[];
 try{
 for(const stage of [3,9,10]){
 const out=path.join(name,String(stage));fs.mkdirSync(out,{recursive:true});
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(16000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,250))}});
 await p.goto(server.url+('preview.html')+'?play='+stage);await p.locator('.ex-launch').waitFor();
 await p.evaluate(async(stage)=>{await BOSummer.warm(stage).decode();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))},stage);await p.screenshot({path:out+'/intro.jpg',type:'jpeg',quality:90});await p.evaluate(async(stage)=>{
 await BOSummer.warm(stage).decode();
 const f=EX10[stage],R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW){draw(...a);window.calls=this.info.render.calls;window.tris=this.info.render.triangles}}}};
 EX10[stage]=(h,a,s)=>{window.S=s;window.A=a;window.H=h;return f(h,a,s)};
 document.querySelector('.ex-launch').click();
 window.frameN=0;
 window.sim=(steps,dt=100)=>{
  for(let i=0;i<steps;i++){
   window.SHOW=i===steps-1;
   advance(100+frameN++*dt)
  }
  return [frameN,A.score(),S.phase,S.hits,S.needleBoard,S.traceWins,calls,tris];
 };
 },stage);
 const go=(n=1,dt=100)=>p.evaluate(([n,t])=>sim(n,t),[n,dt]),tap=s=>p.locator(s).tap(),snap=async id=>{await p.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:92})};
 const size=async(width,height)=>{await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await go(3)};
 const mat=i=>'[data-mat="'+i+'"]';

const st=()=>p.evaluate(()=>JSON.parse(JSON.stringify(S)));
await go(5);await snap('start');await size(844,390);await snap('wide');await size(390,844);
const readPin=()=>p.evaluate(n=>localStorage.getItem('bo:ex10:v1:badge'+n),stage);
assert.equal(await readPin(),null);
if(stage===3){
 await tap('.yard-paw');await go(4);await tap(mat(1));await go(34);
 const data=await st();
 assert.equal(data.tabby.missions,1);
 assert.equal(data.got[0],1);
 assert.equal(data.got[1],1);
 await tap('.ex-pause');await tap('.ex-leave');await tap('.bo-collection');
 await tap('[data-pin="3"]');await p.locator('.bo-theatre canvas').waitFor();
 assert.equal(await p.locator('.bo-medals .earned').count(),1);
 await snap('saved');await tap('[data-pin="7"]');await tap('.bo-cabinet .ex-gold');
 await p.locator('.ex-meadow').waitFor();
}else if(stage===9){
 await go(30);const x=await st();assert.equal(x.phase,'play');
 const loc=i=>p.locator('.ecTile[data-index="'+i+'"]');
 const point=async i=>{const b=await loc(i).boundingBox();return [b.x+b.width/2,b.y+b.height/2]};
 await p.mouse.move(...await point(x.seq[0]));await p.mouse.down();await p.mouse.move(...await point(x.seq[1]),{steps:12});await go(1);await snap('thread');
 await p.mouse.move(...await point(x.seq[2]),{steps:12});await p.mouse.up();await go(3);await snap('win');assert.equal((await st()).traceWins,1);assert.equal((await st()).wins,1)
}else {
 const count=x=>x.filled.filter(Boolean).length,prev=await st();await tap('.atNeedle');await go(6);await snap('thread');await go(7);await snap('win');let x=await st();assert.equal(count(x),count(prev)+1);assert.equal(x.needleBoard,x.round);
 await tap('.ex-pause');await tap('.ex-leave');await tap('[data-scene="10"]');await tap('.ex-launch');await go(3);
 assert.ok(await p.locator('.atNeedle').isDisabled());assert.equal((await st()).helpers,1)
}
assert.equal(await readPin(),'1');
await p.close();console.log('PASS',stage);
}
 assert.deepEqual(errors,[]);
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
