// CDP로 왼손 입력을 보내고 입력 대기, 3D 표시 주기와 다음 조작 가능 시각을 분리한다.
// 원본 walkTo 시간·판정과 카메라, 위치·저장은 바꾸지 않는다.
'use strict';
const {chromium}=require('playwright');
const {joystick,walkTo}=require('../mobile-stick');
const {gameOrigin}=require('../game-server');
const path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os');
const [out,...sites]=process.argv.slice(2);
const round=n=>Math.round(n*1000)/1000;
const metric=arr=>{
  const s=arr.toSorted((a,b)=>a-b);
  return [s[Math.floor(s.length*.5)],s[Math.floor(s.length*.9)],s.at(-1)];
};
async function sample(b,origin,site,id){
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(60000);
  const clicks=[],errors=[],load=os.loadavg()[0],at=Date.now();
  p.on('pageerror',e=>errors.push(e.message));
  if(!site.startsWith('http'))await p.route('**/goshen.html',r=>r.fulfill({path:site,contentType:'text/html;charset=utf-8'}));
  // 선택 시 화면 갱신만 늦춰 한 지점으로 접근하는 두 이동 방식의 차이를 분리해 본다.
  const frameMs=Number(process.env.FRAME_MS||0);
  await p.addInitScript(delay=>{
    if(delay){
      const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
      const waiting=new Map();
      window.requestAnimationFrame=cb=>{
        const id=setTimeout(()=>waiting.set(id,request(t=>{waiting.delete(id);cb(t);})),delay);
        waiting.set(id,null);return id;
      };
      window.cancelAnimationFrame=id=>{
        if(waiting.get(id))cancel(waiting.get(id));
        clearTimeout(id);waiting.delete(id);
      };
    }
    const frames=[],moves=[];
    const f=n=>Math.round(n*1000)/1000,t=()=>Math.round(performance.now());
    const probe=window.borderProbe={frame:null,moves,frames};
    Object.defineProperty(window,'GoshenWorld',{configurable:true,set(w){
      Object.defineProperty(window,'GoshenWorld',{configurable:true,writable:true,value:{...w,create(c,options){
        const world=w.create(c,{...options,onFrame(info){
          const {x,z,moving,near}=info;
          probe.frame=info;frames.push([t(),f(x),f(z),moving,near,c.width,c.height]);
          return options.onFrame(info);
        }});
        const move=world.move;
        world.move=(x,y)=>{moves.push([t(),f(x),f(y)]);return move.call(world,x,y);};
        return world;
      }}});
    }});
  },frameMs);
  let stick,first,walk,elapsed,arrived=false;
  try{
    await p.goto(site.startsWith('http')?site:origin+'/goshen.html',{waitUntil:'domcontentloaded'});
    stick=await joystick(p);
    const input={
      async steer(x,y){
        const start=Date.now();await stick.steer(x,y);
        clicks.push([start-at,Date.now()-start,round(x),round(y)]);
      },
      release:stick.release
    };
    await p.getByRole('button',{name:/8.*10세/}).tap();
    await p.waitForFunction(()=>borderProbe.frame?.region==='egypt');
    first=Date.now()-at;
    await walkTo(p,input,-4.8,0);
    const action=p.locator('#gs-action');await action.tap();
    walk=Date.now()-at;
    await walkTo(p,input,4.5,0);
    elapsed=Date.now()-at-walk;
    await action.tap();
    await p.waitForFunction(()=>JSON.parse(localStorage.bo_goshen_v1).run.phase==='load',null,{timeout:15000});
    arrived=true;
  }catch(e){errors.push(e.message.slice(0,300));}
  finally{
    const detail=await p.evaluate(()=>window.borderProbe);
    const {frames,moves}=detail;
    const notice={id,frameMs,load,first,walk,elapsed,arrived,clicks:clicks.length,inputs:moves.length,frames:frames.length,
      inputDelay:metric(clicks.map(c=>c[1])),
      frameDelay:metric(frames.map((v,i)=>i?v[0]-frames[i-1][0]:0)),errors};
    console.log(JSON.stringify(notice));
    await fs.writeFile(path.join(out,id+'.json'),JSON.stringify({site,notice,clicks,...detail}));
    await stick?.dispose().catch(()=>{});await p.close();
  }
  return arrived&&errors.length===0;
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  try{
    const origin=await gameOrigin(b);
    for(const [i,s] of sites.entries())if(!await sample(b,origin,s,String(i+1).padStart(2,'0')))process.exitCode=1;
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
