// 연령, 친구, 출발, 복귀 경로를 새 브라우저에서 처음부터 조작한다.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path');
const [url,folder,...modes]=process.argv.slice(2);
const sizes=['320x568','360x740','390x844','428x926','430x932','480x320','568x320','740x360','844x390','768x1024','820x1180','1024x768','1366x768','1920x1080'];
async function run(browser,fromMap,subset){
 const p=await browser.newPage({viewport:{width:320,height:568},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const start=p.getByRole('button',{name:'탐험 시작',exact:true});
 const link=p.getByRole('link',{name:'탐험 입구로 돌아가기',exact:true});
 const mode=fromMap?'map':'direct';
 try {
  await p.goto(url+(fromMap?'?from=home':''));
  await start.waitFor();await p.evaluate(()=>document.fonts.ready);
  for(const size of subset){
   const [width,height]=size.split('x').map(Number);
   await p.setViewportSize({width,height});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   for(let i=0;i<3;i++){
    const measure=()=>p.locator('.menu3').evaluate(box=>{
     const info=Array.from(box.querySelectorAll('a,button')).map(el=>{
      const r=el.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2;
      const fits=r.x>=-1&&r.y>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1;
      return [el.textContent.slice(0,12),Math.round(r.top),Math.round(r.bottom),Math.round(r.width),Math.round(r.height),
        fits&&r.width>=44&&r.height>=44&&el.contains(document.elementFromPoint(cx,cy))];
     });
     return {info,extra:box.scrollWidth-box.clientWidth,y:box.scrollTop,empty:/null|undefined/.test(box.innerText)};
    });
    const first=await measure();
    const before=first.info.every(row=>row[5])&&first.y===0&&first.extra===0&&!first.empty;
    if(!before){
     console.log(mode,size,i,'출발 전',JSON.stringify(first));
     errs.push([size,i,'출발 전']);await p.screenshot({path:path.join(folder,mode+'-'+size+'-오류.jpg')});break;
    }
    const tier=p.locator('.tier').nth(i),ch=p.locator('.char').nth((i+1)%3);
    await tier.tap();await ch.tap();
    assert.equal(await tier.getAttribute('aria-pressed'),'true');
    assert.equal(await ch.getAttribute('aria-pressed'),'true');
    if(await p.locator('.tier-note').isVisible())assert.equal(await p.locator('.tier-note').innerText(),await tier.locator('.ds').textContent());
    const after=await measure();
    if(!after.info.every(row=>row[5])||after.y||after.extra||after.empty)errs.push([size,i,after]);
    if(i===2) {
     await p.screenshot({path:path.join(folder,mode+'-'+size+'.jpg'),quality:91});
     console.log(mode,size,'선택 단추',after.info.length,'마지막 아래끝',after.info.at(-1)[2],'화면 높이',height);
    }
   }
  }
  assert.deepEqual(errs,[]);
  assert.equal(await link.count(),Number(fromMap));
  await start.tap();await p.locator('.route-opts').waitFor();
  assert.equal(await link.count(),Number(fromMap));
  if(fromMap){
   await link.tap();await p.waitForURL('**/preview.html#home');
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('bo3d.save.v1')).stage),'route');
  }else {
   await p.reload();await p.getByRole('button',{name:'이어서 탐험하기'}).waitFor();
   assert.doesNotMatch(await p.locator('.menu3').innerText(),/null|undefined/);
  }
 }finally{await p.close()}
}
(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{
  await fs.mkdir(folder,{recursive:true});
  const exceptions=[];
  for(const map of [true,false])try{await run(browser,map,modes.length?modes:sizes)}catch(e){console.error(e);exceptions.push(e.message.slice(0,120))}
  assert.deepEqual(exceptions,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
