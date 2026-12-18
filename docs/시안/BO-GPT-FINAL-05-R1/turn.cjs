// An isolated motion measurement. The continuous video uses ordinary touch on a real-time clock.
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [before,after,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    const results=[];
    for(const [version,url] of [['before',before],['after',after]])for(const fps of [30,60]){
      const p=await b.newPage({viewport:{width:390,height:844}});
      await p.addInitScript(()=>{
        localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:1,sound:false,slots:{}}));
        let pending=[],time=1000;
        window.requestAnimationFrame=fn=>pending.push(fn);
        window.stepForTest=ms=>{time+=ms;const todo=pending;pending=[];todo.forEach(fn=>fn(time));};
        Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
          const original=api.create;
          api.create=(canvas,options)=>window.study=original(canvas,{...options,onFrame(frame){window.sample=frame;options.onFrame(frame);}});
          Object.defineProperty(window,'GoshenWorld',{value:api});
        }});
      });
      await p.goto(url+'/goshen.html?mission=village',{waitUntil:'commit'});
      await p.waitForFunction(()=>window.study,null,{polling:40});
      const measure=await p.evaluate(fps=>{
        const ms=1000/fps,w=window.study,q=Math.SQRT1_2;
        w.restore(window.VillageScenery.start);stepForTest(ms);stepForTest(ms);w.move(q,q);
        for(let i=0;i<fps*.38;i++)stepForTest(ms);
        const v0=sample.speed;
        let last=sample.facing,peak=0;
        w.move(-q,-q);
        for(let i=0;i<fps*.55;i++){
          stepForTest(ms);
          peak=Math.max(peak,Math.abs(Math.atan2(Math.sin(sample.facing-last),Math.cos(sample.facing-last)))*fps);
          last=sample.facing;
        }
        w.move(0,0);
        for(let i=0;i<fps*.4;i++)stepForTest(ms);
        return {initialSpeed:v0,peakRadiansPerSec:peak,restSpeed:sample.speed};
      },fps);
      console.log(version,fps,measure);assert(measure.initialSpeed>1);assert(measure.restSpeed<.1);
      if(version==='after')assert(measure.peakRadiansPerSec<=8.01);
      results.push({version,fps,...measure});await p.close();
    }
    await fs.writeFile(path.join(out,'turn.json'),JSON.stringify(results,null,2));console.log(results);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
