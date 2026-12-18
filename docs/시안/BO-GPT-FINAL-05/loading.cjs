const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const {serve}=require('../../../tools/test/third/site-server');
const [previous,current,out]=process.argv.slice(2);
async function cold(browser,origin) {
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try{
    const page=await ctx.newPage(), c=await ctx.newCDPSession(page);
    const docs=[];page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())docs.push(new URL(r.url()).pathname);});
    await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});
    await c.send('Network.emulateNetworkConditions',{offline:false,latency:170,downloadThroughput:200*1024,uploadThroughput:64*1024});
    const start=Date.now();await page.goto(origin,{waitUntil:'commit'});await page.locator('#title-main').waitFor();
    const title=Date.now()-start,entryDocs=[...docs];await page.locator('#title-main').tap();
    await page.locator('.tier').first().tap();await page.locator('.char').first().tap();
    await page.getByRole('button',{name:'출발 준비 완료'}).tap();
    const open=Date.now();await page.locator('#hub-goshen').tap();await page.locator('#village-shell[data-state="ready"]').waitFor({timeout:90000});
    const f=await(await page.locator('#village-frame').elementHandle()).contentFrame();
    assert(await f.locator('#gs-stick').isVisible());
    return {titleMs:title,hubToVillageMs:Date.now()-open,entryDocs,fieldURL:f.url(),errors:await page.pageErrors().then(a=>a.map(e=>e.message))};
  }finally{await ctx.close();}
}
async function films(browser,origin) {
  const page=await browser.newPage(), rows=[];
  try{
    const manifest=await(await page.request.get(origin+'manifest.json')).json();
    const media=manifest.files.filter(f=>f.file.endsWith('.mp4'));assert.equal(media.length,21);
    await page.goto(origin+'manifest.json',{waitUntil:'commit'});
    for(const {file,bytes} of media) {
      const url=origin+file, part=await page.request.get(url,{headers:{Range:'bytes=0-31'}});
      assert.equal(part.status(),206);assert.equal(part.headers()['content-range'],'bytes 0-31/'+bytes);
      const frame=await page.evaluate(url=>new Promise((resolve,reject)=>{
        const v=document.createElement('video'); v.muted=true;v.playsInline=true;
        const deadline=setTimeout(()=>finish(new Error('첫 프레임 시간 초과')),15000);
        function finish(error,row){clearTimeout(deadline);v.onerror=null;v.pause();v.removeAttribute('src');v.load();v.remove();if(error)reject(error);else resolve(row);}
        v.onerror=()=>finish(new Error(v.error?.message||'영상 오류'));
        document.body.append(v);v.src=url;
        v.requestVideoFrameCallback((_t,m)=>finish(null,{width:v.videoWidth,height:v.videoHeight,duration:v.duration,frames:m.presentedFrames}));
        v.play().catch(e=>finish(e));
      }),url);
      assert(frame.width&&frame.height&&frame.duration>0&&frame.frames>0);
      rows.push({file,bytes,...frame});await fs.writeFile(path.join(out,'films.json'),JSON.stringify(rows,null,2));
    }
    console.log('영상',rows.length,'편 부분 요청·메타데이터·디코딩한 첫 프레임 확인');
  }finally{await page.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});const a=await serve(previous), b=await serve(current);
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    await films(browser,b.url);
    const results={before:[],after:[]};
    for(const name of ['before','after','after','before','before','after']){
      const r=await cold(browser,(name==='before'?a:b).url);assert.deepEqual(r.errors,[]);
      results[name].push(r);console.log(name, r);
      await fs.writeFile(path.join(out,'loading.json'),JSON.stringify(results,null,2));
    }
  }finally{await browser.close();a.close();b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
