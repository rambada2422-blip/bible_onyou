// 저장을 바꾸거나 프레임을 늦추지 않는다. 고센 첫 화면과 첫 24프레임을 구분해 기록한다.
// node tools/test/third/goshen-timing.js 출력폴더 고센HTML [고센HTML...] (경로 또는 URL)
const {chromium}=require('playwright'),assert=require('node:assert/strict'),os=require('node:os');
const fs=require('node:fs/promises'),path=require('node:path');
const {gameOrigin}=require('../game-server');
async function measure(browser,url,source,out,n){
  const name=String(n).padStart(2,'0')+'-'+(url===source?'site':path.basename(path.dirname(source)));
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  p.setDefaultTimeout(95000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  if(url!==source)await p.route(url,r=>r.fulfill({path:source,contentType:'text/html;charset=utf-8'}));
  const load=os.loadavg()[0];
  try{
    await p.addInitScript(()=>{
      localStorage.setItem('bo_demo_v1',JSON.stringify({tier:'t3',profile:{age:14}}));
      const now=()=>Math.round(performance.now()*10)/10;
      const note=window.startReport={marks:{},frames:[],tasks:[],gl:{},draws:0,triangles:0};
      const mark=key=>{note.marks[key]??=now();};
      addEventListener('DOMContentLoaded',()=>mark('dom'));
      new PerformanceObserver(list=>{for(const e of list.getEntries())note.tasks.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({entryTypes:['longtask']});
      new MutationObserver(()=>{
        const el=document.getElementById('gs-action');
        if(el&&!el.hidden&&el.offsetHeight>0)mark('hud');
      }).observe(document,{attributes:true,childList:true,subtree:true});
      Object.defineProperty(window,'GoshenWorld',{configurable:true,set(world){
        Object.defineProperty(window,'GoshenWorld',{configurable:true,writable:true,value:{...world,
          create(canvas,options){
            mark('create');
            const obj=world.create(canvas,{...options,onFrame(info){
              if(note.frames.length<24)note.frames.push([now(),canvas.width,canvas.height,note.draws,note.triangles]);
              note.draws=0;note.triangles=0;
              return options.onFrame(info);
            }});
            mark('built');return obj;
          }
        }});
      }});
      const ctx=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...other){
        const gl=ctx.call(this,type,...other);
        if(this.id!=='goshen-world'||!gl||!type.includes('webgl')||note.context)return gl;
        mark('gl');note.context=type;
        const methods=['compileShader','linkProgram','getProgramParameter','getShaderParameter','drawElements','drawArrays','bufferData','texImage2D'];
        for(const m of methods){
          const original=gl[m], row=note.gl[m]={count:0,total:0,longest:0};
          gl[m]=function(...args){
            if(note.frames.length>=24)return original.apply(this,args);
            const a=performance.now();
            if(m.startsWith('draw')){
              mark('drawing');note.draws++;
              if(args[0]===gl.TRIANGLES)note.triangles+=(args[m==='drawElements'?1:2]/3);
            }
            try{return original.apply(this,args);}finally{
              const dt=performance.now()-a;row.count++;row.total+=dt;row.longest=Math.max(row.longest,dt);
            }
          };
        }
        return gl;
      };
    });
    const start=Date.now();
    await p.goto(url,{waitUntil:'domcontentloaded'});
    const dom=Date.now()-start;
    await p.locator('#gs-action').waitFor();
    const action=Date.now()-start;
    await p.waitForFunction(()=>window.startReport.frames.length===24);
    const data=await p.evaluate(()=>({...window.startReport,tier:JSON.parse(localStorage.bo_goshen_v1).tier}));
    const last=data.frames.slice(-16),perFrame=Math.round((last.at(-1)[0]-last[0][0])/15);
    await p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
    const record={name,source,load,dom,action,perFrame,errors,...data};
    await fs.writeFile(path.join(out,name+'.json'),JSON.stringify(record,null,2));
    console.log(name,JSON.stringify({load,dom,action,perFrame,...data.marks,first:data.frames[0],end:last.at(-1)}));
    assert.deepEqual(errors,[]);assert.equal(data.tier,'older');
  }finally{await p.close();}
}
(async()=>{
  const [out,...files]=process.argv.slice(2);await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  try{
    const origin=await gameOrigin(browser);
    for(const [n,f] of files.entries())await measure(browser,/^https?:/.test(f)?f:origin+'/goshen.html',f,out,n);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
