'use strict';
// node tools/test/full/ten-paths.js dist/site-... [1 2 ... 10]
// Exercise actual pointer paths, with frames advanced on the local test page only.
const {serve}=require('../third/site-server'),{chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const server=await serve(path.resolve(process.argv[2])),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const cases=process.argv.slice(3).map(Number);
 try{
 for(const stage of cases.length?cases:[1,2,3,4,5,6,7,8,9,10]){
 const errors=[];
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1.25,hasTouch:true});p.setDefaultTimeout(38000);
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,250))}});
 await p.goto(server.url+'preview.html'+'?play='+stage);await p.locator('.ex-launch').waitFor();
 await p.evaluate(async(stage)=>{await BOSummer.warm(stage).decode();await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))},stage);await p.evaluate(async(stage)=>{
 await BOSummer.warm(stage).decode();
 const f=stage===7?BOMeadow:EX10[stage],R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW){draw(...a);window.cam=a[1];window.calls=this.info.render.calls;window.tris=this.info.render.triangles}}}};
 const wrap=(h,a,s)=>{window.S=s;window.A=a;window.H=h;return f(h,a,s)};
 if(stage===7)BOMeadow=wrap;else EX10[stage]=wrap;
 document.querySelector(stage===7?'.ex-meadow':'.ex-launch').click();
 window.frameN=0;
 window.sim=(steps,dt=100)=>{
  for(let i=0;i<steps;i++){
   window.SHOW=i===steps-1;
   advance(100+frameN++*dt)
  }
  return [frameN,A.score(),S.phase,S.hits,S.needleBoard,S.traceWins,calls,tris];
 };
 },stage);

 const go=(n,ms)=>p.evaluate(([n,ms])=>sim(n,ms),[n,ms]);
 const mat=i=>'[data-mat="'+i+'"]';
 const grid=async i=>{const [x,y]=await p.evaluate(i=>{
   const index=i==='first'?S.route[0]:i;
   const size=(S.tents?10.35:8.8)/S.n;
   const pt=new THREE.Vector3((index%S.n-(S.n-1)/2)*size,S.tents?.44:.06,(Math.floor(index/S.n)-(S.n-1)/2)*size).project(cam);
   const r=document.querySelector('.sp3d canvas').getBoundingClientRect();
   return [r.x+(1+pt.x)*r.width/2,r.y+(1-pt.y)*r.height/2]
   },i);return [x,y]};

 const n=stage,ctl=async(q,i=0)=>p.locator(q).nth(i).tap({timeout:12000});

  const center=async(s,i=0)=>{const b=await p.locator(s).nth(i).boundingBox();if(!b)throw Error('hidden '+s);return [b.x+b.width/2,b.y+b.height/2]};
 const lerp=(a,b,q)=>[a[0]*(1-q)+b[0]*q,a[1]*(1-q)+b[1]*q];
 const move=async a=>p.mouse.move(...a),down=async a=>{await move(a);await p.mouse.down()},up=()=>p.mouse.up();

 let seq,route,src,dst;
 await go(n===9?70:3,50);
 const limit=[0,45,98,99,99,99,99,97,99,99,99][n];
 for(let t=0;t<limit;t++){

if(n===9||n===10){
 if(!route){route=await p.locator('.atPeak').boundingBox();seq=await p.evaluate(()=>S.seq);}
 const u=Math.min(route.width*.52,route.height),x=route.x+route.width*(n===10?.682:.29),y=route.y+route.height*(n===10?.385:.87)-(n===9?.347*u:0);
 if(n===9){
  const a=t%32;
  if(t<96&&a===3){src=[x,y];dst=await center('[data-index="'+seq[Math.floor(t/32)]+'"]');await down(src)}
  if(a>3&&a<=18)await move(lerp(src,dst,(a-3)/15));
  if(a===19)await up();
 }else{
  const a=t%32;
  if(a===1){
   const colour=await p.evaluate(()=>S.pattern[S.filled.indexOf(false)]);if(colour!=null)await ctl('[data-color="'+colour+'"]')
  }
  if(a>=5&&a<=26){const z=2*Math.PI*(a-5)/21,b=[x+u*.263*Math.cos(z),y+u*.263*Math.sin(z)];if(a===5)await down(b);else await move(b)}
  if(a===27)await up()
 }
} if(n===3){
  if(t===3){route=await Promise.all([0,1,2].map(i=>center(mat(i))));await down(route[0])}
  if(t>=4&&t<=19){const i=t<12?0:1;await move(lerp(route[i],route[i+1],(t-3-8*i)/8))}
  if(t===21)await up();
  if(t===32||t===39)await ctl('.yard-bound')
 }
 
 if(n===1){
  if(t===10)await down([195,489]);
  if(t>10&&t<=20)await move([195+(t-10)*9,489]);
  if(t>26&&t<=32)await move([285-(t-26)*31,489]);
  if(t===41)await up();
  if(t===49||t===59)await ctl('.rw-air')
 }
 if(n===4){
  if(t===5)await down([195,460]);
  if(t>5&&t<=15)await move([195+9.8*(t-5),460]);
  if(t===16)await up();
  if(t===22)await ctl('.rw-left');
  if(t===55||t===65)await ctl('.rw-air')
 }
 if(n===5){
  if(t===41){src=await center('.rw-line-target');dst=await center('.rw-line-home');await down(src)}
  if(t>41&&t<=52)await move(lerp(src,dst,(t-41)/11));if(t===53)await up();
  if(t===62||t===72)await ctl('.rw-air')
 }
 if(n===2){
  if(t===5)await down([70,495]);
  if(t>5&&t<=13)await move(lerp([70,495],[320,495],(t-5)/8));
  if(t>13&&t<=19)await move(lerp([320,495],[210,350],(t-13)/6));
  if(t===20)await up()
 }
 if(n===7){
  const a=t%31;if(t<91){
   if(a===4){src=[193,529];dst=[[118,444],[280,422],[208,401]][Math.floor(t/31)];await down(src)}
   if(a>4&&a<=8)await move(lerp(src,dst,(a-4)/4));if(a===9)await up()
  }
 }
 if(n===6||n===8){
  if(t===5){
   let ids=await p.evaluate(()=>S.tents?[S.waiting[0],S.spring]:S.route);
   route=await Promise.all(ids.map(grid));await down(route[0])
  }
  const m=n===8?15:7;
  if(route&&t>5){
   const i=Math.floor((t-6)/m);
   if(i<route.length-1)await move(lerp(route[i],route[i+1],((t-6)%m+1)/m));else if(t===6+(route.length-1)*m)await up();
  }
 }

  await p.evaluate(t=>{window.SHOW=t%6===0;advance(100+frameN++*50)},t);
 }
 await go(2,50);
 const results=await p.evaluate(()=>[0,S.routeSkill?.wins,S.strung,S.relayRuns,S.routeSkill?.wins,S.routeSkill?.wins,S.waves,S.grove?.tosses,S.cables,S.soaring,S.windWins]);
 assert.deepEqual(errors,[]);
 assert.ok(results[stage]>0,'scene '+stage+' did not record the gesture');
 console.log('PASS',stage,results[stage]);
 await p.close();
 }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

