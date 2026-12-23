// Title → Egypt → Horeb with one child profile. No completed state is injected.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {playBrickField}=require('../../../tools/test/bondage-field');
const [url,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});const b=await chromium.launch();
  try{
    const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const button=n=>p.getByRole('button',{name:n,exact:true}), errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url+'/index.html');await button('온우 선택 화면 열기').tap();
    await p.locator('.tier').first().tap();await button('출발 준비 완료').tap();
    await p.locator('[data-place=egypt]').tap();await p.locator('.by-picture').waitFor();
    await playBrickField(p,out);await button('시간표로 돌아가기').tap();
    await p.locator('[data-place=horeb]').tap();
    // The names below are the visible choice in the existing story, verified against the route table.
    const route=await p.evaluate(()=>BO.content.route.options.find(o=>o.to==='EX-01').label);
    await button(route).tap();await button('양 떼 살펴보기').tap();
    await button('떨기나무 살펴보기').tap();
    const shot=n=>p.screenshot({path:path.join(out,n+'.jpg'),quality:84});
    await shot('호렙-떨기나무');
    const portraits=[];
    for(let i=0;i<6;i++){
      const items=await p.evaluate(()=>[...document.querySelectorAll('.say,.find-ask')].map(el=>{
        const img=el.querySelector('img'),name=el.querySelector('b')?.textContent;
        const id=Object.keys(BO.content.chars).find(k=>BO.content.chars[k].name===name);
        return {id,name,match:!!id&&img?.getAttribute('src')===BO.rasterURLs[id+'-avatar']&&img.naturalWidth>0,role:el.className};
      }));
      portraits.push(...items);
      const words=p.locator('.find-word:not(.found)');
      if(await words.count()){await words.first().tap();continue;}
      if(!await button('다음').isVisible())break;
      await button('다음').tap();
    }
    assert(portraits.length>0);assert(portraits.every(r=>r.match));
    await shot('호렙-대화');await fs.writeFile(path.join(out,'화자.json'),JSON.stringify(portraits,null,2));
    assert.deepEqual(errors,[]);console.log('8~10세 온우 · 애굽 일터 다섯 관찰과 본문 재접속 · 호렙 양 떼와 떨기나무, 실제 화자 초상 일치 · no errors');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
