'use strict';
const {serve}=require('../third/site-server'),{chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const dist=path.resolve(__dirname,'../../../dist');
 const folder=path.resolve(process.argv[2]||path.join(dist,fs.readFileSync(path.join(dist,'site-path.txt'),'utf8').trim()));
 const server=await serve(folder),b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
 for(const mode of ['portrait','wide','reduced']){
 const wide=mode==='wide';
 const fps=15;
 const p=await b.newPage({viewport:wide?{width:844,height:390}:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:mode==='reduced'?'reduce':'no-preference'});p.setDefaultTimeout(16000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.stack.slice(0,450))});p.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,60));console.log('ERR',e.text().slice(0,310))}});
 await p.goto(server.url+'preview.html?play=4');await p.locator('.ex-launch').waitFor();
 await p.evaluate(fps=>{const f=EX10[4],R=THREE.WebGLRenderer,raf=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.advance=fn;return -1}return raf(fn)};
 window.SHOW=true;
 THREE.WebGLRenderer=class extends R{constructor(...args){super(...args);const draw=this.render.bind(this);this.render=(...a)=>{if(SHOW)draw(...a)}}};
 EX10[4]=(h,a,s)=>{window.S=s;window.A=a;return f(h,a,s)};
 document.querySelector('.ex-launch').click();
 window.last='';window.post=0;
 window.tick=i=>{
   const r=S.runaway;
   if(r.catch>0&&r.lost>=1&&r.catch<1.07)document.querySelector('.esc-dash').click();
   if(r.rescue){post++;
    const row=S.rows.find(x=>!x.passed);
    if(row){const [k,kind]=row.items[0];if(k!==S.lane&&kind!=='fence')document.querySelector(k>S.lane?'.rw-right':'.rw-left').click();
    if(row.d-S.d<8&&kind==='fence'&&!S.cool)document.querySelector('.rw-action').click()}
   }
   const tag=r.catch>0?'catch':r.fail>0?'caught':r.recover>0?'again':S.power?'surge':'road';
   SHOW=i===9||i===26||i===42||i===56||i===71||i===85||i===188||post===15||tag!==last;
   advance(100+1000*i/fps);
   const snap=(i===9||i===26||i===42||i===56||i===71||i===85||i===188||post===15||tag!==last);
   last=tag;
   return [snap,tag,Math.round(S.d),S.gap.toFixed(1),r.lost,r.rescue,post]
 };
 },fps);
 let state,captured=false,close=false,clear=false;
 for(let i=0;i<25*fps;i++){
   state=await p.evaluate(i=>tick(i),i);
   if(state[1]==='caught'&&!captured){
    captured=true;assert.equal(state[4],1);
    assert.match(await p.locator('.esc-danger').innerText(),/따라잡혔어/);
   }
   if(state[1]==='catch'&&!close&&state[4]){
    close=true;assert(Number(state[3])<=.8);
    const sizes=await p.evaluate(()=>[...document.querySelectorAll('.rw-key')].map(el=>el.getBoundingClientRect().toJSON()).sort((a,b)=>a.x-b.x));
    assert(sizes.length===4&&sizes.every((s,j)=>s.width>=44&&s.height>=40&&(!j||sizes[j-1].right<=s.left)));
   }
   if(state[5]&&Number(state[3])>6)clear=true;
   if(state[6]>=53)break;
 }
 assert(captured&&close&&clear&&state[4]===1&&state[5]===1);assert.deepEqual(errors,[]);
 console.log('OK',mode,'caught once, escaped once, separated by',state[3]+'m');
 await p.close();
 }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

