'use strict';
// 보조 검사. 다섯 장소에서 관찰을 마치고 두 장의 분류를 마친 사본으로 시작한다.
// node tools/test/third/desert-correction.js 사이트주소 증거폴더 [before]
const fs=require('node:fs/promises'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [url,out,variant]=process.argv.slice(2);
const before=variant==='before';
async function run(browser,age,width,height){
  const pc=width>=1000,label=age+'-'+width,errors=[];
  const p=await browser.newPage({viewport:{width,height},hasTouch:!pc,isMobile:!pc,reducedMotion:'reduce'});
  const press=loc=>pc?loc.press('Enter'):loc.tap();
  const shot=s=>p.screenshot({path:path.join(out,label+'-'+s+'.jpg'),quality:85});
  const card=id=>p.locator('[data-card="'+id+'"]');
  const pick=(id,food)=>press(card(id).getByRole('button',{name:food?'백성이 양식을 거둔 기록':'물을 본 기록',exact:true}));
  const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_demo_v1')).wilderness.sorted);
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  try{
    await p.goto(url+'preview.html');
    await p.evaluate(age=>{
      const app=BO.app2d;
      const stageIds=BO.wildField.stages.map(s=>s.id);
      app.state.tier='t'+(age+1);
      app.state.wilderness={stageIds,mode:age,sound:false,stops:stageIds.map((id,i)=>({pos:7,phase:i<5?3:0,dial:2})),
        sorted:{marah:'water',elim:'water'},index:4,desertIndex:4,earned:stageIds.map((_,i)=>i<5)};
      app.wilderness.open(()=>{},()=>{},false,false,'rock',
        {note(){},finish(){return true;},next(){},progress(){return '검사용 진도';}});
    },age);
    await press(p.getByRole('button',{name:age?'광야 기록 견주기':'광야 기록 비교하기',exact:true}));
    const original=await read();
    const item=card('manna');
    await item.waitFor();
    if(age)await press(item.locator('summary'));
    await pick('manna',false);assert.deepEqual(await read(),original);
    const v=await item.locator('li').first().isVisible();
    assert.equal(v,!before||!age);
    assert.equal(await item.getAttribute('data-sorted'),'false');
    if(!before&&age){
      assert(await item.locator('summary').evaluate(e=>e===document.activeElement));
      assert.equal(await item.locator('li:visible').count(),2);
      assert.equal(await card('sabbath').locator('details[open]').count(),0);
    }
    await shot('01-오답');
    console.log(label,'틀린 카드 다시 읽기',v);
    if(before)return;
    await pick('manna',true);
    assert.deepEqual(await read(),{...original,manna:'food'});
    await pick('sabbath',false);
    assert.equal(await card('sabbath').locator('li:visible').count(),2);
    await pick('sabbath',true);await pick('rock',false);
    await p.locator('#road-reward').waitFor();
    assert.deepEqual(await read(),{...original,manna:'food',sabbath:'food',rock:'water'});
    await shot('02-교정');assert.deepEqual(errors,[]);
  }catch(e){await shot('실패').catch(()=>{});console.error(label,errors);throw e;}
  finally{await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{
    for(const age of (before?[1,2]:[0,1,2]))for(const dims of (before?[[360,740]]:[[320,568],[740,360],[1366,768]]))await run(b,age,...dims);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
