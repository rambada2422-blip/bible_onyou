// Fresh phone, tablet, or desktop context; no save setup. Measure visible controls before any automatic scrolling.
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:3722';
const out=path.resolve(process.argv[3]||'dist/device-audit');
fs.mkdirSync(out,{recursive:true});
const sizes=[[320,568],[360,800],[390,844],[412,915],[844,390],[768,1024],[1280,800]];
function measure(page,selectors){
  return page.evaluate(selectors=>{
    const visible=e=>e.getClientRects().length && !e.closest('[hidden]');
    return Object.fromEntries(selectors.map(s=>[s,[...document.querySelectorAll(s)].filter(visible).map(e=>{
      const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const h=(x,y)=>e.contains(document.elementFromPoint(x,y));
      return {name:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,32),rect:[r.x,r.y,r.width,r.height].map(Math.round),
        font:getComputedStyle(e).fontSize,onScreen:r.top>=-1&&r.bottom<=innerHeight+1,center:h(x,y),
        touch44:h(x-21.5,y)&&h(x+21.5,y)&&h(x,y-21.5)&&h(x,y+21.5)};
    })]));
  },selectors);
}
(async()=>{
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 const rows=[];
 try{
   for(const [width,height] of sizes){
     const touch=width!==1280;
     const c=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:width<768||height===390,deviceScaleFactor:1});
     try{
       const p=await c.newPage();const activate=loc=>touch?loc.tap():loc.click();
       await p.goto(url+'/');await p.locator('#title-main').waitFor();await p.evaluate(()=>document.fonts.ready);
       const row={width,height,touch};
       row.title=await measure(p,['#title-main','#title-more summary','button.entry-sound']);
       await activate(p.locator('#title-main'));await p.locator('.tier').first().waitFor();
       row.setup=await measure(p,['.tier','.char','button.btn.wide','.char .ag','.tier-hint']);
       await activate(p.locator('.tier').first());await activate(p.locator('.char').first());
       await activate(p.getByRole('button',{name:'출발 준비 완료',exact:true}));
       await p.locator('.hub #campaign-open').waitFor();
       row.hub=await measure(p,['#campaign-open','.hub-links button','.hub-more button']);
       row.who=await p.locator('.hub-head .who').innerText();
       assert.match(row.who,/8~10세/);
       // On real tablet/PC aspect and pointer mode, also enter the interactive world and the puzzle.
       if(width===768||width===1280){
         await activate(p.getByRole('button',{name:'출애굽기 원정',exact:true}));
         await activate(p.locator('#cx-road'));
         const f=p.frameLocator('#village-frame');await f.locator('#gs-stick').waitFor();
         row.villageAction=await f.locator('#gs-action').boundingBox();
         await activate(f.locator('.gs-back'));await p.locator('#village-shell').waitFor({state:'hidden'});
         await p.waitForTimeout(350);await activate(p.locator('[data-go=e]'));
         row.map=await measure(p,['#rd-act','#rd-hint','#rd-undo']);
         assert.match(await p.locator('#rd-act').innerText(),/흙 다지기/);
       }
       rows.push(row);fs.writeFileSync(path.join(out,'devices.json'),JSON.stringify(rows,null,2));
       console.log(width,height,touch?'touch':'mouse');
     }finally{await c.close();}
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
