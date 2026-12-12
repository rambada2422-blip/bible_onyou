/* 길 잇기 마지막 장을 직접 연다. 구름 표식과 수첩의 손 과제를 번갈아 열고 새로고침한다. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  let [url,out,mode]=process.argv.slice(2);
  const browser=await chromium.launch();
  try{
    if(url==='--web')url=(await require('../game-server').gameOrigin(browser))+'/index.html';
    for(const [width,height] of [[390,844],[320,568],[740,360],[1366,768]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000});
      const issues=[];page.on('pageerror',e=>issues.push(e.message));
      page.setDefaultTimeout(20000);
      const read=()=>page.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).exodusTrail);
      const button=name=>page.getByRole('button',{name,exact:true});
      const hit=name=>width<1000?button(name).tap():button(name).click();
      const shot=name=>page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:88});
      await page.goto(url+'#tabernacle');
      await page.locator('.tent-ending').waitFor();
      const original=await read();
      const choices=page.locator('.tent-detours button');
      await shot('첫화면');
      console.log(width,'구름 화면에서 열 수 있는 다른 관찰',await choices.allTextContents());
      assert.equal(await choices.count(),mode==='--before'?0:2);
      if(mode!=='--before'){
        await hit('머문 진영에 표식 찍기');
        for(const [study,selector,key] of [['두 돌판 살펴보기','.ts-picture','tabletNotes'],['성막 천 살펴보기','.cs-frame','curtainNotes']]){
          await hit(study);
          await page.locator(selector).waitFor();
          if(key==='tabletNotes'){
            await hit('두 돌판');await hit('두 돌판 수첩에 찍기');
          }else{
            await hit('고리 있는 가장자리 확대');
            await page.locator('.cs-frame[data-view="edge"]').waitFor();
          }
          await page.reload();
          await page.locator(selector).waitFor();
          assert.equal((await read()).tentRecord.detour,key);
          if(key==='tabletNotes')assert.match(await page.locator('.ts-count').innerText(),/1\s*\/\s*3/);
          else assert.equal(await page.locator(selector).getAttribute('data-view'),'edge');
          await shot(study);
          await hit('구름 기록으로');
          await page.locator('.ts-dialog').waitFor({state:'detached'});
          assert(await button(study).evaluate(el=>el===document.activeElement));
          assert.equal((await read()).tentRecord.detour,undefined);
        }
        await hit('떠난 때');await hit('길 위의 행렬에 표식 찍기');
        await page.reload();await button('길 위의 행렬 표식 확인').waitFor();
        const end=await read();
        assert(end.tentRecord.campMark&&end.tentRecord.roadMark);
        assert.deepEqual(end.pages,original.pages);assert.deepEqual(end.best,original.best);
        assert.equal(await page.locator('.ts-dialog').count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        await shot('표식둘');console.log(width,'관찰 두 개 재개·복귀와 표식 둘 보존');
      }
      assert.deepEqual(issues,[]);await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
