'use strict';
// 별도 ‘길 잇기 수첩’에서 처음 이슬을 본 후 본편의 그릇에 무늬만 옮긴다. 저장은 열람만 한다.
// node tools/test/third/manna-notes.js 사이트주소 출력경로
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [base,out]=process.argv.slice(2);
async function run(browser,width,height,age,mode){
  const wide=width>=1000,label=[width+'x'+height,age,mode].join('-');
  const p=await browser.newPage({viewport:{width,height},hasTouch:!wide,isMobile:!wide,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(16000);
  const shoot=name=>p.screenshot({path:path.join(out,label+'-'+name+'.jpg'),quality:84});
  const el=s=>p.locator(s),btn=s=>p.getByRole('button',{name:s,exact:true});
  const press=e=>wide?e.press('Enter'):e.tap();
  const tap=s=>press(btn(s));
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')||'{}'));
  const fresh=async id=>{await p.goto('about:blank');await p.goto(base+'preview.html#'+id);};
  const lens=el('.mr-lens'),slider=lens.getByRole('slider',{name:'이슬 전후 사진 비교선'});
  try{
    if(mode!=='fresh'){
      await fresh('home');
      await tap('탐험 시작');await press(el('.tier').nth(age));await tap('출발 준비 완료');
      if(mode==='field'){
        await fresh('manna');await el('.wf-pin').waitFor();
      }
    }
    const before=mode==='fresh'?{}:await saved();
    await fresh('manna-record');await tap('풀잎 곁 이슬 확대');
    await slider.waitFor();await shoot('01-첫확대');
    assert.deepEqual((await saved()).wilderness,before.wilderness);
    await press(lens.locator('.dew-open'));
    const d=el('.dew-view');
    await p.waitForFunction(()=>document.querySelector('.dew-view video')?.currentTime>.1);
    await tap('이슬');await tap('알갱이');await tap('무늬 찾기');
    await tap('붉은 점');
    assert.equal((await saved()).exodusTrail.mannaNotes.dewStripe,undefined);
    await tap('푸른 두 줄');await shoot('02-무늬');
    const ctrl=await d.evaluate(e=>[e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].map(n=>n.getBoundingClientRect()).filter(r=>r.width*r.height).map(r=>Math.min(r.width,r.height))]);
    assert(ctrl[0]<=1&&ctrl[1].length===5&&Math.min(...ctrl[1])>=43.9,JSON.stringify(ctrl));
    await press(d.locator('.dew-exit'));await d.waitFor({state:'detached'});
    assert.equal(await p.locator('video').count(),0);
    await slider.press('End');await tap('알갱이 위치 기록');
    await p.reload();await slider.waitFor();
    assert.equal(await slider.inputValue(),'100');
    await btn('아침 다시 보기 · 10초').waitFor();
    await tap('거두는 백성');await tap('거둔 뒤의 양');await tap('두루마리 열기 · 출 16:18');
    await el('.wf-verse').first().waitFor();await tap('닫기');
    await tap('길 잇기 수첩');await el('.mr-dialog').waitFor({state:'detached'});
    await p.getByText('모은 기록 0 / 12',{exact:true}).waitFor();
    const after=await saved();assert.deepEqual(after.wilderness,before.wilderness);
    assert.equal(after.exodusTrail.mannaNotes.dewStripe,true);
    await fresh('manna');await el('.wf-pin').waitFor();
    const entered=await saved();assert.equal(entered.wilderness.dewStripe,true);
    assert.equal(entered.wilderness.earned.some(Boolean),false);
    assert.equal(entered.wilderness.stops[2].grainMarked,undefined);
    await shoot('03-본편');assert.deepEqual(errors,[]);
    console.log(label,'수첩 먼저 / 이전 광야 보존 / 주행 0개·장식만 가져옴',ctrl);
  }catch(e){await shoot('실패').catch(()=>{});console.error(label,errors);throw e;}
  finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
  try{
    for(const args of [[390,844,0,'fresh'],[320,568,0,'new'],[568,320,1,'new'],[1366,768,2,'new'],[360,740,1,'field']])await run(b,...args);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
