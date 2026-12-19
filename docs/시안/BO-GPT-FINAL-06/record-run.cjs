// Load before story-site.cjs. One film per save, preserving every reopened page in order.
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const out=process.env.BO06_EVIDENCE;
const film=process.env.BO06_FILM==='1';
if(!out) throw Error('BO06_EVIDENCE needs an output directory');
let attempt=0;
const launch=chromium.launch.bind(chromium);
chromium.launch=async options=>{
  const browser=await launch(options);
  const newContext=browser.newContext.bind(browser);
  browser.newContext=async options=>{
    const dir=path.join(out,'attempt-'+(++attempt));
    await fs.mkdir(dir,{recursive:true});
    const ctx=await newContext({...options,...(film?{recordVideo:{dir,size:options.viewport}}:{})});
    const clips=[],metrics=[],errors=[];
    const started=Date.now();
    const newPage=ctx.newPage.bind(ctx);
    ctx.newPage=async ()=>{
      const p=await newPage();
      if(film) clips.push(p.video());
      p.on('pageerror',e=>errors.push(e.message));
      const cdp=await ctx.newCDPSession(p);
      await cdp.send('Performance.enable');
      const timer=setInterval(async()=>{
        try {
          const {metrics:sample}=await cdp.send('Performance.getMetrics');
          const heap=sample.find(m=>m.name==='JSHeapUsedSize');
          if(heap) metrics.push({seconds:Math.round((Date.now()-started)/1000),url:p.url().split('/').pop(),heapMiB:+(heap.value/1048576).toFixed(2)});
        } catch {}
      },5000);
      p.once('close',()=>clearInterval(timer));
      const getByRole=p.getByRole.bind(p);
      const screenshot=p.screenshot.bind(p);
      const introduction=film && clips.length===1;
      const dwellBeforeTap=(target,ms)=>{
        const tap=target.tap.bind(target);
        target.tap=async options=>{
          await target.waitFor();
          await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))));
          await p.waitForTimeout(ms);
          return tap(options);
        };
        return target;
      };
      if(introduction){
        const locator=p.locator.bind(p);
        p.locator=(selector,...options)=>{
          const target=locator(selector,...options);
          if(selector==='#title-main') return dwellBeforeTap(target,2300);
          if(selector==='.hub #hub-goshen') return dwellBeforeTap(target,1500);
          return target;
        };
      }
      p.getByRole=(role,opts)=>{
        const obj=getByRole(role,opts);
        if(introduction && role==='button' && opts?.name==='출발 준비 완료') return dwellBeforeTap(obj,2200);
        if(role==='button' && opts?.name==='관찰 렌즈'){
          for(const action of ['click','tap']){
            const original=obj[action].bind(obj);
            obj[action]=async options=>{
              await screenshot({path:path.join(dir,'gear.jpg'),quality:90});
              return original(options);
            };
          }
        }
        return obj;
      };
      p.screenshot=async options=>{
        const result=await screenshot(options);
        if(options.path?.endsWith('사진을-건넸다.jpg')){
          const receipt=p.locator('.rv-signed');
          await receipt.screenshot({path:path.join(dir,'receipt.png')});
          const faces=p.locator('.rv-signers img');
          for(let i=0;i<await faces.count();i++) await faces.nth(i).screenshot({path:path.join(dir,'ending-'+i+'.png')});
          await fs.writeFile(path.join(dir,'ending.json'),JSON.stringify(await faces.evaluateAll(imgs=>imgs.map(img=>({alt:img.alt,src:img.getAttribute('src').slice(0,80)}))),null,2));
        }
        return result;
      };
      return p;
    };
    const close=ctx.close.bind(ctx);
    ctx.close=async (...args)=>{
      await close(...args);
      await fs.writeFile(path.join(dir,'run.json'),JSON.stringify({seconds:(Date.now()-started)/1000,clips:await Promise.all(clips.map(v=>v.path().then(f=>path.basename(f)))),metrics,errors},null,2));
    };
    return ctx;
  };
  return browser;
};
