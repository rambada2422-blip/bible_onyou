// 부두·둘째·셋째·다섯째 현장의 표지에서 실제 보이는 진입 단추와 터치 위치 검사.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,proxy}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/third-controls');
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,executablePath:process.env.CHROMIUM_PATH});
  try{
    const origin=await gameOrigin(browser);
    const url=process.argv[3]||origin+'/river-quay.html';
    assert.equal(new URL(url).hostname,'127.0.0.1');
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const reports=[];
    for(const [width,height] of [[390,844],[320,568],[844,390],[568,320],[1366,768]]){
      await p.setViewportSize({width,height});
      for(const hash of ['quay','frogs','dust8','pasture9']){
        await p.goto(url+'?entryCheck='+hash+'&tier=young&sound=off#'+hash);
        await p.locator('#landing').waitFor();
        const buttons=p.locator('#landing button:visible');
        const list=await buttons.all();
        assert(list.length>0);
        if(width===390||width===320||width===568)await p.screenshot({path:path.join(out,'cover-'+width+'-'+hash+'.jpg'),quality:89});
        for(const b of list){
          const hit=await b.evaluate(el=>{
            const r=el.getBoundingClientRect();
            const within=r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
            return {id:el.id,w:r.width,h:r.height,within};
          });
          reports.push({width,height,hash,...hit});
          console.log(width+'×'+height,hash,hit.id,hit.w,hit.h,hit.within);
        }
      }
    }
    const bad=reports.filter(r=>r.w<44||r.h<44||!r.within);
    console.log('전체',reports.length,'건 중 미달',bad.length);
    assert.equal(bad.length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
