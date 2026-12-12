'use strict';
const {serve}=require('./site-server');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
async function measure(browser,folder,label,out,n) {
  const server=await serve(folder);
  const trials=[];
  try{
    // Warm only the server's compressed response. Browser profile/cache is new for each run.
    await fetch(server.url+'preview.html',{method:'HEAD'});
    for(let i=0;i<n;i++){
      const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ko-KR'});
      try{
        const p=await ctx.newPage();
        const errs=[],reqs=[];
        p.on('pageerror',e=>errs.push(String(e)));
        p.on('response',r=>{if(!r.ok()&&r.status()!==304)errs.push(r.status()+' '+r.url());reqs.push(r.url().replace(server.url,''));});
        const client=await ctx.newCDPSession(p);
        await client.send('Network.enable');
        await client.send('Network.setCacheDisabled',{cacheDisabled:true});
        await client.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:1250000,uploadThroughput:1250000,connectionType:'cellular4g'});
        const t=Date.now();
        await p.goto(server.url,{waitUntil:'commit',timeout:135000});
        const start=p.getByRole('button',{name:'탐험 시작',exact:true}).first();
        await start.waitFor({state:'visible',timeout:135000});
        const ready=Date.now()-t;
        const info=await start.evaluate(b=>{
          const rect=b.getBoundingClientRect(),nav=performance.getEntriesByType('navigation')[0];
          return {inView:rect.top>=0&&rect.bottom<=innerHeight,x:rect.left,y:rect.top,width:rect.width,height:rect.height,
            htmlBytes:nav.decodedBodySize,encodedBytes:nav.encodedBodySize,
            fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime};
        });
        if(!i)await p.screenshot({path:path.join(out,label+'-첫화면.jpg'),quality:87});
        await start.tap({timeout:20000});
        await p.getByText(/8\s*[~–]\s*10세/).first().waitFor({timeout:15000});
        const row={label,round:i+1,ready,untilSelected:Date.now()-t,...info,errors:errs,requests:reqs};
        trials.push(row);console.log(JSON.stringify(row));
        fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify(trials,null,2));
        assert.deepEqual(errs,[]);
      }finally{await ctx.close();}
    }
    console.log(label,'진입 중앙값',median(trials.map(t=>t.ready)),'ms');
  }finally{server.close();}
}
(async()=>{
  const [dir,label,out,n='5']=process.argv.slice(2);
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  try{await measure(b,dir,label,out,Number(n));}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
