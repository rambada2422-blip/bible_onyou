const {chromium}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), path=require('node:path');
const {walk,photograph,where}=require('../../../tools/test/full/quay-jar-slide');
const {observe}=require('../크리스마스_최종품질검증_GPT/verify.cjs');
const [url,out]=process.argv.slice(2);
const write=(name,obj)=>fs.writeFile(path.join(out,name+'.json'),JSON.stringify(obj,null,2));
async function run(){
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    const rows=[];
    for(const [width,height] of [[320,568],[390,844],[412,915]]){
      const ctx=await b.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
      const page=await ctx.newPage();await page.addInitScript(observe);const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(url+'/index.html');await page.locator('#title-main').tap();
      await page.locator('.tier').first().tap();await page.locator('.char').first().tap();
      await page.getByRole('button',{name:'출발 준비 완료'}).tap();await page.locator('#hub-goshen').tap();
      await page.locator('#village-shell[data-state="ready"]').waitFor({timeout:60000});
      const frame=await(await page.locator('#village-frame').elementHandle()).contentFrame();
      const shot=name=>page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:80});
      const controls=async()=>frame.evaluate(()=>{
        const measured={};
        for(const id of ['gs-stick','gs-action','gs-sound','gs-help']){
          const e=document.getElementById(id),r=e.getBoundingClientRect();
          measured[id]=[r.left,r.top,r.width,r.height].map(Math.round);
          if(!r.width||!r.height||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
             !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error(id+' 터치 불가 '+JSON.stringify(measured[id]));
        }
        return {viewport:[innerWidth,innerHeight],measured};
      });
      const stance=()=>frame.evaluate(()=>window.qaFrames?.at(-1));
      await frame.waitForFunction(()=>window.qaFrames?.length);
      const first=await stance(), portrait=await controls();await shot('세로');
      await page.setViewportSize({width:height,height:width});await frame.waitForFunction(w=>innerWidth===w,height);
      const landscape=await controls();await shot('가로');
      await page.setViewportSize({width,height});await frame.waitForFunction(w=>innerWidth===w,width);
      const restored=await controls();assert.deepEqual(restored,portrait);const last=await stance();
      assert.equal(last.x,first.x);assert.equal(last.z,first.z);
      const sound=frame.locator('#gs-sound'),original=await sound.getAttribute('aria-label');
      await sound.tap();const muted=await sound.getAttribute('aria-label');assert.notEqual(muted,original);
      assert.equal(muted,'소리 켜기');
      await frame.waitForFunction(()=>window.qaAudioState?.()==='suspended');
      const mutedState=await frame.evaluate(()=>window.qaAudioState());
      const peak=async()=>{let value=0;for(let i=0;i<16;i++){value=Math.max(value,await frame.evaluate(()=>window.sampleAudio?.()||0));await page.waitForTimeout(70);}return value;};

      await sound.tap();assert.equal(await sound.getAttribute('aria-label'),original);
      await frame.waitForFunction(()=>window.qaAudioState?.()==='running');
      await page.waitForTimeout(350);const audiblePeak=await peak();assert(audiblePeak>0);
      const client=await ctx.newCDPSession(page);
      const before=await page.evaluate(()=>localStorage.getItem('onyou.goshen-village.v1'));
      await client.send('Page.setWebLifecycleState',{state:'frozen'});await new Promise(r=>setTimeout(r,400));
      await client.send('Page.setWebLifecycleState',{state:'active'});await frame.locator('#gs-stick').waitFor();
      const after=await page.evaluate(()=>localStorage.getItem('onyou.goshen-village.v1'));
      assert.equal(after,before);
      await frame.locator('#gs-action').tap();
      await frame.locator('.gs-back').tap();await page.locator('#village-shell').waitFor({state:'hidden'});
      await page.goBack({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#title-main')||document.querySelector('.hub #hub-goshen'));
      assert(!page.url().includes('expedition.html'));assert.deepEqual(errors,[]);
      rows.push({width,portrait,landscape,restored:true,frozenSaveUnchanged:true,back:page.url(),original,muted,mutedState,audiblePeak,errors});
      await write('devices',rows);console.log(width,height,mutedState,audiblePeak,page.url());await ctx.close();
    }
    // Two isolated synthetic browser profiles; a real active older save is restored after a completed observation.
    const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const page=await ctx.newPage();await page.goto(url+'/river-quay.html');
    const touch=await ctx.newCDPSession(page), tap=id=>page.locator('#'+id).tap();
    await tap('age2');await tap('enter');await page.getByRole('button',{name:'현장으로',exact:true}).tap();
    await walk(page,touch,'dock');await tap('act');await photograph(page);await tap('pause');
    await page.getByRole('button',{name:'첫 화면',exact:true}).tap();
    const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')));
    const before=await record();assert(before.slots[2].dock&&before.slots[2].checkpoint===1);
    const other=await b.newContext();const sibling=await other.newPage();
    await sibling.goto(url+'/river-quay.html');await sibling.locator('#age0').click();await sibling.locator('#enter').click();
    const siblingData=await sibling.evaluate(()=>JSON.parse(localStorage.getItem('onyou.nile-quay.v1')));
    assert(siblingData.slots[0].started&&!siblingData.slots[2].dock);await other.close();
    await page.reload();assert.deepEqual(await record(),before);assert.equal(await page.locator('#age2').getAttribute('aria-pressed'),'true');
    await tap('enter');await page.waitForFunction(()=>document.querySelector('#world').dataset.stage==='bank');
    const p=await where(page);assert(Math.hypot(p.x-before.slots[2].x,p.z-before.slots[2].z)<.01);
    await write('older',{stage:p.stage,x:p.x,z:p.z,checkpoint:before.slots[2].checkpoint,otherProfileIndependent:true});
    await ctx.close();console.log('14~19세 다시 열기, 두 브라우저 프로필 독립 · no errors');
  }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
