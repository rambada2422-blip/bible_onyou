'use strict';
// 카메라와 결과 값을 쓰지 않는다. 화면 표시 뒤 연속 RAF 간격과 브라우저 주 스레드 사용량을 기록한다.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./site-server');
const [target,out,match='.',label='기본',display='390x844',rounds='1']=process.argv.slice(2);
const [width,height]=display.split('x').map(Number);
const mobile=width<1000;
const paths=[
  ['강기슭','goshen.html?mission=riverbank&tier=young&sound=off','#goshen-world'],
  ['고센','goshen.html?tier=young&sound=off','#goshen-world'],
  ['부두','river-quay.html?tier=young&sound=off','#view','#enter','현장으로'],
  ['개구리','river-quay.html?tier=young&sound=off#frogs','#frogView','#frogsOpen','[data-frog-next]'],
  ['티끌','river-quay.html?tier=young&sound=off#dust8','#dustView','#dustOpen','[data-dust-next]'],
  ['작업장','kiln-lookout.html#age=0&sound=0','#kilnCanvas','#kilnStart','[data-kiln-next]'],
  ['두목장','river-quay.html?tier=young&sound=off#pasture9','#pastureView','#pastureOpen','[data-pasture-next]']
];
const median=ns=>ns.slice().sort((a,b)=>a-b)[Math.floor(ns.length/2)];
async function trial(browser,url,[name,uri,sel,open,next],round){
  const errors=[],id=[label,display,name,round].join('-');
  const ctx=await browser.newContext({viewport:{width,height},locale:'ko-KR',isMobile:mobile,hasTouch:mobile,deviceScaleFactor:Number(process.env.TEST_DPR)||(mobile?2:1)});
  const page=await ctx.newPage(),start=Date.now(),beforeLoad=os.loadavg()[0];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(60000);
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const perf=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const act=async loc=>mobile?loc.tap():loc.click();
  try {
    await page.goto(url+uri,{waitUntil:'domcontentloaded'});
    if(open){
      await act(page.locator(open));
      await act(next[0]==='['?page.locator(next):page.getByRole('button',{name:next,exact:true}));
    }
    const c=page.locator(sel);
    await c.waitFor();
    await page.waitForFunction(s=>document.querySelector(s)?.width>300,sel);
    const readyMs=Date.now()-start;
    const begin=await perf();
    const result=await c.evaluate(canvas=>new Promise(resolve=>{
      const timeline=[];
      const sample=()=>{
        timeline.push([performance.now(),canvas.width,canvas.height]);
        if(timeline.length<27)requestAnimationFrame(sample);
        else resolve({timeline,css:[canvas.clientWidth,canvas.clientHeight],dpr:devicePixelRatio});
      };
      requestAnimationFrame(sample);
    }));
    const end=await perf();
    const frames=result.timeline.slice(1).map((t,i)=>Math.round((t[0]-result.timeline[i][0])*10)/10);
    const steady=frames.slice(-16);
    const device=await c.evaluate(canvas=>{
      const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      return gl?{context:'3D',aa:gl.getContextAttributes().antialias,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]}:{context:'평면',buffer:[canvas.width,canvas.height]};
    });
    await page.screenshot({path:path.join(out,id+'.jpg'),quality:91});
    const summary={id,readyMs,beforeLoad,afterLoad:os.loadavg()[0],...device,
      medianMs:median(steady),meanMs:Math.round(steady.reduce((a,b)=>a+b)/16*10)/10,maxMs:Math.max(...steady),
      busy:Math.round((end.TaskDuration-begin.TaskDuration)*1000),interval:Math.round((end.Timestamp-begin.Timestamp)*1000),
      usedHeap:end.JSHeapUsedSize,frames,...result,errors};
    console.log(id,device.context,device.buffer.join('×'),readyMs+' ms 입장',summary.meanMs+' ms/프레임',errors.length+' 오류');
    return summary;
  }catch(e){
    console.log(id,e.message.slice(0,200));await page.screenshot({path:path.join(out,id+'-실패.jpg')}).catch(()=>{});
    return {id,errors:[e.message.slice(0,450),...errors]};
  }finally{await ctx.close();}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const server=await serve(target),rows=[];
  const b=await chromium.launch({args:['--enable-precise-memory-info']});
  try{
    for(let i=1;i<=Number(rounds);i++)for(const info of paths){
      if(!RegExp(match).test(info[0]))continue;
      rows.push(await trial(b,server.url,info,i));
      fs.writeFileSync(path.join(out,label+'-'+display+'.json'),JSON.stringify(rows,null,2));
    }
    assert(rows.length&&rows.every(r=>!r.errors.length));
  }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
