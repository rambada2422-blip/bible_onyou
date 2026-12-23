const {chromium}=require('playwright');
const {where,stick,walk,approach,photograph}=require('../../../tools/test/full/quay-jar-slide');
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const [url,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    for(const route of ['hold','around']){
      const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      const page=await ctx.newPage(), touch=await ctx.newCDPSession(page), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const tap=id=>page.locator('#'+id).tap();
      const choose=name=>page.locator('#panel').getByRole('button',{name,exact:true}).tap();
      await page.goto(url+'/river-quay.html');await tap('age1');await tap('enter');await choose('현장으로');
      await walk(page,touch,'dock');await tap('act');await photograph(page);
      await walk(page,touch,'boatman');await tap('act');await choose('발자국 따라가기');
      await approach(page,touch,{x:-3.4,z:1.55});await tap('hide');
      if(route==='hold'){
        const from=await where(page), {center,reach}=await stick(page);
        const dx=8-from.x,dz=-2.4-from.z,d=Math.hypot(dx,dz);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[center]});
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x+reach*dx/d,y:center.y+reach*dz/d}]});
        let trace;
        try{
          trace=await page.evaluate(()=>new Promise(resolve=>{
            const start=performance.now(), track=[], w=document.querySelector('#world');
            function sample(now) {
              track.push({ms:Math.round(now-start),x:Number(w.dataset.x),z:Number(w.dataset.z),caught:!document.querySelector('#knock').hidden});
              if(now-start>=6000)resolve(track);else requestAnimationFrame(sample);
            }
            sample(start);
          }));
        } finally {await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
        const cross=trace.findIndex(p=>p.x>-.28);
        const closest=Math.min(...trace.map(p=>Math.hypot(p.x+1,p.z-.4)));
        await fs.writeFile(path.join(out,'hold.json'),JSON.stringify(trace));
        assert(cross>=0&&!trace.slice(0,cross+1).some(p=>p.caught)&&closest>=.72-Math.SQRT2*.005);
        console.log('강둑을 향해 고정',trace.at(-1).ms,'ms · 항아리 오른쪽 끝',trace[cross].ms,'ms · 최소 거리',closest);
      }else{
        await approach(page,touch,{x:-1.54,z:1.64});await approach(page,touch,{x:.11,z:1.65});
        const pos=await where(page);assert(pos.x>-.28&&!pos.knock);console.log('북쪽 강둑 반대편으로 돌아감',pos);
      }
      assert.deepEqual(errors,[]);await page.screenshot({path:path.join(out,route+'.jpg')});await ctx.close();
    }
    console.log('no errors');
  }finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
