// Hold the embedded village document to test the way out while it has not sent "ready".
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [origin,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{
    const rows=[];
    for(const [width,height,friend,stay] of [[320,568,0,false],[844,390,2,false],[390,844,1,true]]){
      const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
      let held=0,finish;
      const gate=new Promise(resolve=>{finish=resolve;});
      await p.route('**/goshen.html*',async route=>{
        held++;
        await gate;
        if(stay) await route.continue().catch(()=>{});
        else await route.abort().catch(()=>{});
      });
      try {
        await p.goto(origin+'/index.html');await p.locator('#title-main').tap();
        await p.locator('.tier').first().tap();await p.locator('.char').nth(friend).tap();await p.getByRole('button',{name:'출발 준비 완료'}).tap();
        await p.locator('#hub-goshen').tap();
        await p.locator('#village-shell[open][data-state=shown]').waitFor();
        const back=p.getByRole('button',{name:'수첩으로 먼저 놀기',exact:true});
        await p.getByText('고센 마을을 여는 중…',{exact:true}).waitFor();
        assert(await p.locator('.vs-wait-note img').evaluate(async img=>{await img.decode();return img.naturalWidth>0 && img.src===document.querySelector('.rd-friend-face').src;}));
        const box=await back.boundingBox();
        assert(held>0 && box && box.x>=0 && box.y>=0 && box.x+box.width<=width && box.y+box.height<=height);
        await p.screenshot({path:path.join(out,width+'-wait.jpg'),quality:86});
        if(stay){
          finish();
          await p.locator('#village-shell[open][data-state=ready]').waitFor({timeout:90000});
          assert(!(await back.isVisible()) && !(await p.locator('.vs-wait-note').isVisible()));
          await p.frameLocator('#village-frame').locator('#gs-me[data-friend=hyu]').waitFor();
          await p.screenshot({path:path.join(out,width+'-ready.jpg'),quality:86});
          rows.push({width,height,friend:'휴',delayedVillageReady:true,hintRemoved:true});
          continue;
        }
        await back.tap();await p.locator('#village-shell').waitFor({state:'hidden'});
        await p.locator('[data-go=e]').tap();await p.locator('#rd-act').tap();
        await p.getByRole('button',{name:'손으로 고르게 누르기'}).tap();
        await p.getByRole('button',{name:'오른쪽 흙 누르기'}).waitFor();
        await p.screenshot({path:path.join(out,width+'-play.jpg'),quality:86});
        rows.push({width,height,blockedVillageRequests:held,button:box,puzzle:'흙 누르기 입력 가능'});
      }finally{finish();await p.close();}
    }
    await fs.writeFile(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log('지연 중 세로·가로에서 수첩 퍼즐 진입, 응답을 기다린 경우 휴의 3D 마을 진입 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
