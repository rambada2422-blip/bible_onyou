// 8~10세 밝은 거처. 한 장을 찍고 다른 사람을 짚을 때 사진과 표식은 서로 별도의 기록이다.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const [home,out]=process.argv.slice(2);
const young=['아이를 바라보는 여인','고개를 든 아이'];
async function trip(b,width,height,markFirst){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true}),errors=[];
  p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(e.message));
  const tag=width+'-'+(markFirst?'표식먼저':'사진먼저');
  const button=name=>p.getByRole('button',{name,exact:true}),tap=name=>button(name).tap();
  const next=()=>p.locator('.palace-foot .onpaper').tap();
  const marks=()=>p.evaluate(()=>JSON.parse(localStorage.bo_demo_v1).palace.darknessMarks);
  const photo=label=>p.screenshot({path:path.join(out,tag+'-'+label+'.jpg'),quality:90});
  const take=button('사진 남기기');
  try{
    await p.goto(home);await tap('소리 끄기');await tap('최온 선택 화면 열기');
    await p.locator('.tier').first().tap();await tap('출발 준비 완료');
    await p.locator('.entry-kit-start').waitFor();await p.goto(home+'#palace-darkness');
    await p.locator('.palace-option').first().tap();
    await p.locator('.palace-screen').getByRole('button',{name:/사진으로 살펴보기/}).tap();
    await p.locator('[data-darkness-view=room]').waitFor();
    for(const name of ['웅크리고 앉은 아이','벽에 기댄 사람'].slice(0,markFirst?1:2)){
      await tap(name);await take.tap();
    }
    assert.equal((await marks()).room.length,markFirst?1:2);
    await next();await p.locator('[data-darkness-view=light]').waitFor();
    const index=+markFirst;
    await tap(young[index]);await take.tap();
    assert.deepEqual((await marks()).light,[index]);
    await button('표식 놓기').waitFor();if(markFirst)await tap('표식 놓기');
    await tap('탐험 일지');await tap('왕궁으로');await p.reload();
    await tap(young[1-index]);await photo('01-둘째초점');
    console.log(tag,'두 번째 조준',JSON.stringify(await marks()),await p.locator('.pf-tools [data-young-task]:visible').allTextContents());
    assert(await take.isVisible(),'아직 찍지 않은 사람을 고르면 사진 단추가 보여야 한다');
    assert.equal(await p.locator('.pf-tools [data-young-task]:visible').count(),1);
    await p.reload();await take.waitFor();await take.tap();
    assert.deepEqual((await marks()).light,[index,1-index]);
    if(!markFirst)await tap('표식 놓기');
    assert.equal((await marks()).brightHomeMarked,true);
    const back=button('어두운 방으로 돌아가기');
    if(markFirst){
      const r=await back.boundingBox();
      assert(r.width>=44&&r.height>=44);
      assert(await back.evaluate(b=>{
        const s=b.getBoundingClientRect();
        return [0.1,0.5,0.9].every(t=>b.contains(document.elementFromPoint(s.left+s.width*t,s.top+s.height/2)));
      }));
      await photo('돌아가기');await back.tap();await p.reload();
      await p.locator('[data-darkness-view=room]').waitFor();
      await tap('벽에 기댄 사람');await take.tap();await next();
      await p.locator('[data-darkness-view=light]').waitFor();
    }
    assert.equal((await marks()).room.length,2);assert(await back.isHidden());
    await tap('탐험 일지');
    const prints=p.locator('.pf-entry .darkness-prints img');
    assert.equal(await prints.count(),4);await prints.first().scrollIntoViewIfNeeded();
    await photo('02-네장');await tap('왕궁으로');await p.reload();
    await p.locator('[data-darkness-view=light]').waitFor();
    assert.deepEqual((await marks()).light,[index,1-index]);assert.equal((await marks()).brightHomeMarked,true);
    assert(await take.isHidden());await next();
    await p.locator('[data-darkness-view=condition]').waitFor();
    assert.deepEqual(errors,[]);console.log(tag,'독립된 두 거처 2+2장과 표식, 복귀 통과');
  }catch(e){await photo('중단');console.error(errors,(await p.locator('body').innerText()).slice(-260));throw e;}
  finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{
    let failure;
    for(const spec of [[320,568,false],[360,640,true],[568,320,false],[390,844,true]]){
      try{await trip(b,...spec);}catch(e){failure=e;console.error(e.message);}
    }
    if(failure)throw failure;
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
