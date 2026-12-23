const {chromium}=require('playwright');
const path=require('node:path'), fs=require('node:fs/promises'), assert=require('node:assert/strict');
const [before,after,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    const rows=[];
    for(const [name,url,reducedMotion] of [['before',before,'no-preference'],['after',after,'no-preference'],['reduce',after,'reduce']]){
      const p=await b.newPage({viewport:{width:390,height:844},reducedMotion});
      await p.addInitScript(()=>Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
        const create=api.create;api.create=(...args)=>window.cameraStudy=create(...args);
        Object.defineProperty(window,'GoshenWorld',{value:api});
      }}));
      await p.goto(url+'/goshen.html?mission=village');await p.waitForFunction(()=>window.cameraStudy);
      const pixels=()=>p.evaluate(()=>{const a=cameraStudy.project(0,0,.77);return [a.x*innerWidth,a.y*innerHeight];});
      await p.evaluate(()=>cameraStudy.restore({x:0,z:0}));
      await p.waitForTimeout(400);const resting=await pixels();
      await p.evaluate(()=>cameraStudy.pointTo({x:0,z:-1.8},2.5));
      await p.waitForTimeout(750);const guided=await pixels();
      await p.screenshot({path:path.join(out,name+'.jpg')});
      await p.waitForTimeout(3200);const again=await pixels();
      const distance=(a,z)=>Math.hypot(a[0]-z[0],a[1]-z[1]);
      rows.push({name,resting,guided,again,shiftPx:distance(resting,guided),returnPx:distance(resting,again)});
      await fs.writeFile(path.join(out,'camera.json'),JSON.stringify(rows,null,2));await p.close();
    }
    assert(rows[0].shiftPx<1&&rows[1].shiftPx>5&&rows[1].shiftPx<70&&rows[1].returnPx<4&&rows[2].shiftPx<1);
    console.log(rows.map(r=>[r.name,r.shiftPx,r.returnPx]),'no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
