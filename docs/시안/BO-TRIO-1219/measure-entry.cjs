// Compare two unpacked local site archives at the same origin prefix and network settings.
const fs = require('node:fs/promises');
const {chromium} = require('playwright');
const {serve} = require('../../../tools/test/third/site-server');
const [baseline, candidate, output] = process.argv.slice(2);

async function sample(browser, origin) {
  const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    const page = await ctx.newPage();
    const dev = await ctx.newCDPSession(page);
    await dev.send('Network.enable');
    await dev.send('Network.setCacheDisabled',{cacheDisabled:true});
    await dev.send('Network.emulateNetworkConditions',{
      offline:false,latency:170,downloadThroughput:200*1024,uploadThroughput:64*1024
    });
    const urls = new Map(), resources=[];
    dev.on('Network.responseReceived', ({requestId,response,type}) => {
      if (response.url.startsWith(origin)) urls.set(requestId,{file:new URL(response.url).pathname.split('/').pop(),type});
    });
    dev.on('Network.loadingFinished', ({requestId,encodedDataLength}) => {
      if (urls.has(requestId)) resources.push({...urls.get(requestId),wireBytes:encodedDataLength});
    });
    const start=performance.now();
    await page.goto(origin,{waitUntil:'commit'});
    const entry = page.locator('#title-main');
    await entry.waitFor();
    const titleMs=Math.round(performance.now()-start);
    await entry.tap();
    await page.locator('.tier').first().tap();
    await page.locator('.char').first().tap();
    await page.getByRole('button',{name:'출발 준비 완료'}).tap();
    const firstVillageRequest=resources.length, tick=performance.now();
    await page.locator('#hub-goshen').tap();
    await page.locator('#village-shell[data-state=ready]').waitFor({timeout:90000});
    const field = page.frameLocator('#village-frame');
    await field.locator('#gs-stick').waitFor();
    const villageMs=Math.round(performance.now()-tick);
    const completed=resources.slice(firstVillageRequest);
    return {titleMs,villageMs,completedRequests:completed.length,
      wireBytes:completed.reduce((n,r)=>n+r.wireBytes,0),largest:completed.sort((a,b)=>b.wireBytes-a.wireBytes).slice(0,4)};
  } finally { await ctx.close(); }
}

async function run() {
  const b = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const sites = {};
  try {
    sites.before=await serve(baseline);
    sites.after=await serve(candidate);
    const results={before:[],after:[]};
    // Alternate which version goes first. Each observation opens a fresh context.
    for(let i=0;i<5;i++) for(const key of i%2 ? ['after','before'] : ['before','after']) {
      const row=await sample(b,sites[key].url);
      results[key].push(row);
      await fs.writeFile(output,JSON.stringify(results,null,2)+'\n');
      console.log(key,results[key].length,row.titleMs,row.villageMs);
    }
  } finally {
    await b.close();
    Object.values(sites).forEach(server=>server.close());
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
