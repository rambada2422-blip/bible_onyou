// Isolated composition study. Rebuild a witnessed corner pose, never award progress.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = process.argv[2] || 'http://127.0.0.1:3722';
const out = path.resolve(process.argv[3] || 'dist/final-roof');
const corner = {x:.61,z:.04}; // rounded from an ordinary joystick run
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
    // Only change the local response in this test tab. The baseline runs the original branch.
    await p.route('**/goshen.html*',async route=>{
      const response=await route.fetch();
      const original=await response.text();
      const changes=[
        ['function fadeOccluders(dt){','function fadeOccluders(dt){ const crossed=[];'],
        ['if(t0<=t1&&t0<best){best=t0;hit=o;}','if(t0<=t1)crossed.push(o); if(t0<=t1&&t0<best){best=t0;hit=o;}'],
        ['const target=o===hit?.33:1;', 'const target=window.studyTwo && crossed.includes(o) ? .18 : o===hit?.33:1;'],
        ['faded=hit;', 'faded=hit; window.studyHits=crossed.map(o=>o.id);']
      ];
      let body=original;
      for(const [from,to] of changes){
        assert.equal(body.split(from).length,2,'Exact test revision for '+from);
        body=body.replace(from,to);
      }
      await route.fulfill({response,body});
    });
    await p.addInitScript(()=>{
      Object.defineProperty(window,'GoshenWorld',{configurable:true,set(api){
        Object.defineProperty(window,'GoshenWorld',{value:{...api,create(canvas,opts){
          return window.studyWorld=api.create(canvas,opts);
        }}});
      }});
    });
    await p.goto(origin+'/goshen.html?mission=village');
    await p.waitForFunction(()=>window.studyWorld);
    await p.evaluate(pos=>studyWorld.restore(pos),corner);
    const status=()=>p.evaluate(()=>({hits:studyHits,materials:VillageScenery.occluders.filter(o=>o.alpha<.995).map(o=>[o.id,Number(o.alpha.toFixed(2))])}));
    const camera=await p.context().newCDPSession(p);
    async function photo(id){
      const {data}=await camera.send('Page.captureScreenshot',{format:'jpeg',quality:92});
      fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(data,'base64'));
    }
    await p.waitForFunction(()=>window.studyHits?.length===2 && VillageScenery.occluders.some(o=>o.alpha<=.331));
    const before=await status();await photo('roof-before');
    await p.evaluate(()=>window.studyTwo=true);
    await p.waitForFunction(()=>VillageScenery.occluders.filter(o=>o.alpha<=.181).length===2);
    const after=await status();await photo('roof-after');
    await p.evaluate(()=>studyWorld.restore(VillageScenery.start));
    await p.waitForFunction(()=>VillageScenery.occluders.every(o=>o.alpha>=.999));
    const clear=await status();
    fs.writeFileSync(path.join(out,'roof.json'),JSON.stringify({corner,before,after,clear},null,2));
    console.log({before,after,clear});
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
