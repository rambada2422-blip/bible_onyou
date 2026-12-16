// 실제 물벽 입구에서 부두로 이동해 샤론과 멈춤의 중심을 번갈아 짚는다.
'use strict';
const fs=require('node:fs/promises'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {openOfflineBundle}=require('../game-server');
const [addr,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({args:['--disable-webgl']});
  const errors=[];
  try{
    const c=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true});
    c.setDefaultTimeout(30000);c.setDefaultNavigationTimeout(80000);
    c.on('weberror',e=>errors.push(e.error().message));
    const file=!addr.startsWith('http');
    const p=file?await openOfflineBundle(c,addr):await c.newPage();
    if(!file)await p.goto(addr);
    const shot=async label=>p.screenshot({path:path.join(out,label+'.jpg'),quality:86});
    const center=async id=>{
      const pos=await p.evaluate(id=>{
        const frame=document.querySelector('#quay-frame'),doc=frame.contentDocument;
        const el=doc.getElementById(id),r=el.getBoundingClientRect(),f=frame.getBoundingClientRect();
        const x=r.left+r.width/2,y=r.top+r.height/2;
        return {x:f.x+x,y:f.y+y,w:r.width,h:r.height,inside:el.contains(doc.elementFromPoint(x,y)),
          uncovered:document.elementFromPoint(f.x+x,f.y+y)===frame};
      },id);
      console.log(id,JSON.stringify(pos));
      assert(pos.h>=44&&pos.w>=44&&pos.inside&&pos.uncovered);
      await p.touchscreen.tap(pos.x,pos.y);
    };
    const wait=expression=>p.waitForFunction(exp=>{
      const d=document.getElementById('quay-frame')?.contentDocument;
      return d?.querySelector(exp)?.offsetHeight>0;
    },expression,{timeout:60000});
    const caption=text=>p.waitForFunction(s=>document.getElementById('quay-frame').contentDocument?.getElementById('frogTitle')?.textContent===s,text);
    const next=async()=>{
      const pos=await p.evaluate(()=>{
        const frame=document.querySelector('#quay-frame'),d=frame.contentDocument,b=Array.from(d.querySelectorAll('#frogChoices button')).find(el=>['현장으로','계속 탐험'].includes(el.textContent));
        const r=b.getBoundingClientRect(),f=frame.getBoundingClientRect();
        return [r.left+r.width/2+f.left,r.top+r.height/2+f.top,b.textContent];
      });
      assert(['현장으로','계속 탐험'].includes(pos[2]),pos[2]);
      await p.touchscreen.tap(pos[0],pos[1]);
    };
    for(let i=0;i<2;i++){
      await p.locator('#cx-quay').tap();await wait('#frogsOpen');
      await center('frogsOpen');
      if(!i){await caption('개구리가 들어온 집');await next();}
      await wait('#frogBag');
      for(const [width,height] of (i?[[360,740]]:[[360,740],[740,360],[320,568],[568,320],[390,844],[844,390]])){
        await p.setViewportSize({width,height});await p.waitForTimeout(420);
        const tag=i+'-'+width;
        await shot(tag+'-현장');await center('frogBag');await caption('다음 단서');
        await shot(tag+'-샤론');await next();
        await center('frogPause');await caption('탐험 일시정지');await shot(tag+'-멈춤');await next();
        assert(await p.locator('#quay-shell').isVisible());
      }
      await p.locator('#leave-quay').tap();await p.locator('#quay-shell').waitFor({state:'hidden'});
      await p.waitForTimeout(500);
    }
    assert.deepEqual(errors,[]);console.log('통과 · 두 번 입장과 복귀, 여섯 크기로 샤론과 멈춤');
  }catch(e){console.error(errors);throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
