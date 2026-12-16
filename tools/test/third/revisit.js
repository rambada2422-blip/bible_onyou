'use strict';
// 한 문서 안에서 같은 관찰경을 열고 닫는다. 로드 전환·새로고침으로 누적 값을 지우지 않는다.
// V8 힙과 DOM 개체는 브라우저 전체 메모리나 GPU 사용량과 다르다.
const path=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [url,dir,cycles='30',film='without-film']=process.argv.slice(2);
const repeat=Number(cycles);
async function run(browser){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await ctx.newPage(),p=await ctx.newCDPSession(page);
  const report={cycles:repeat,film,start:new Date().toISOString(),samples:[],errors:[]};
  const tap=locator=>locator.tap(),item=s=>page.locator(s);
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url().slice(0,128));});
  await p.send('Performance.enable');
  await p.send('HeapProfiler.enable');
  async function collect(n,ms){
    const pre=await p.send('Runtime.getHeapUsage');
    await p.send('HeapProfiler.collectGarbage');
    const post=await p.send('Runtime.getHeapUsage');
    const dom=await p.send('Memory.getDOMCounters');
    const values=Object.fromEntries((await p.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    const {attached,playing,video,dialogs}=await page.evaluate(()=>({
      attached:document.getElementsByTagName('*').length,playing:[...document.querySelectorAll('audio,video')].filter(m=>!m.paused).length,
      video:document.querySelectorAll('video').length,dialogs:document.querySelectorAll('dialog').length
    }));
    const row={n,ms,pre:pre.usedSize,post:post.usedSize,backing:post.backingStorageSize,used:values.JSHeapUsedSize,...dom,attached,playing,video,dialogs};
    console.log(n,'회',post.usedSize,'bytes, DOM',dom.nodes,'이벤트',dom.jsEventListeners,'문서',dom.documents);
    assert.equal(video+dialogs+playing,0);
    report.samples.push(row);
    await fs.writeFile(path.join(dir,'재방문.json'),JSON.stringify(report,null,2)+'\n');
  }
  try{
    await page.goto(url+'#manna',{waitUntil:'domcontentloaded',timeout:85000});
    const open=page.getByRole('button',{name:'아침 이슬',exact:true});
    await open.waitFor();await page.evaluate(()=>document.fonts.ready);
    await collect(0,0);
    for(let i=1;i<=repeat;i++){
      const t=Date.now();
      await tap(open);
      const slider=page.getByRole('slider',{name:'이슬 전후 사진 비교선'});
      await slider.press(i%2?'End':'Home');
      if(film==='film'){
        await tap(item('.dew-open'));
        await page.waitForFunction(()=>document.querySelector('.dew-view video')?.currentTime>.18);
        if(i%2)await tap(item('.dew-exit'));
        else await page.keyboard.press('Escape');
        await item('.dew-view').waitFor({state:'detached'});
      }
      if(i===1||i===repeat)await page.screenshot({path:path.join(dir,'관찰-'+i+'.jpg'),quality:86});
      await tap(item('.wf-dialog header button'));
      await item('.wf-dialog').waitFor({state:'detached'});
      // 각 회를 끝낸 뒤 비동기 저장·소리·포커스 정리가 가능한 프레임 두 번을 보낸다.
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      if(i===1||i===repeat||i%5===0)await collect(i,Date.now()-t);
    }
    report.end=new Date().toISOString();
    report.navigation=await page.evaluate(()=>performance.getEntriesByType('navigation').length);
    assert.equal(report.navigation,1);assert.deepEqual(report.errors,[]);
    const a=report.samples.find(x=>x.n===5),b=report.samples.at(-1);
    if(a)report.growth=Object.fromEntries(['post','backing','nodes','jsEventListeners','documents','attached'].map(k=>[k,b[k]-a[k]]));
    console.log('다섯 번째 뒤 변화',report.growth);
  }catch(e){
    report.errors.push(e.message.slice(0,380));throw e;
  }finally{
    await fs.writeFile(path.join(dir,'재방문.json'),JSON.stringify(report,null,2)+'\n');
    await ctx.close();
  }
}
(async()=>{
  await fs.mkdir(dir,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-precise-memory-info']});
  try{await run(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
