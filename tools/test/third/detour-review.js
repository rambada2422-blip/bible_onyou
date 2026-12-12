'use strict';
// 저장값·정답 배열을 읽지 않고 앞서 화면에 나온 문장을 수집해 다시 읽은 네 장과 대조한다.
// node tools/test/third/detour-review.js 사이트주소 증거폴더 [before]
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const [base,out,variant]=process.argv.slice(2);
const before=variant==='before';
const places=[
  ['요셉',/서른 살/,/창 41:46/,['바로가 요셉을 애굽 온 땅 위에 세웠다','요셉이 인장 반지와 금 사슬을 받았다','요셉의 나이가 서른 살이다']],
  ['여호수아',/여호수아/,/수 3:1, 3:7/,['백성이 강을 건너고 있다','제사장들이 언약궤를 메고 있다','백성을 이끄는 사람이 여호수아다']]
];
async function run(browser,[name,person,reference,options],width,height) {
  const pc=width>1000,mode=name+'-'+width;
  const p=await browser.newPage({viewport:{width,height},isMobile:!pc,hasTouch:!pc,reducedMotion:'reduce'});
  const errors=[],events=[];
  p.on('pageerror',e=>errors.push(e.message));
  const el=s=>p.locator(s);
  const button=s=>p.getByRole('button',{name:s,exact:true});
  const press=loc=>pc?loc.press('Enter'):loc.tap();
  const tap=s=>press(button(s));
  const shot=async label=>{
    await p.screenshot({path:path.join(out,mode+'-'+label+'.jpg'),quality:84});
    events.push({label,choices:await el('.sheet-body .opt[aria-pressed=true]').allInnerTexts(),text:await el('.sheet-body').innerText()});
  };
  p.setDefaultTimeout(13000);
  try{
    await p.goto(base+'preview.html');
    await tap('탐험 시작');await press(el('.tier').nth(1));await tap('출발 준비 완료');
    await tap('목적지 다시 고르기');await tap(name);await tap('이야기 읽기');
    const next=el('.sheet-foot .onpaper'),story=[];
    await el('.narr').first().waitFor();
    while(await el('.narr').count()&&story.length<10){
      for(const w of await el('.narr.findtext .fw:not(.found)').all())await press(w);
      story.push((await el('.narr').first().innerText()).trim());await press(next);
    }
    assert.equal(story.length,4);
    const cover=el('.note.look details');
    assert.equal(await cover.count(),0);
    for(const label of options.slice(0,2))await tap(label);
    await tap('확인');
    await el('.note.look').waitFor();
    assert(await next.isDisabled());
    await shot('01-덜고름');
    const preserved=()=>el('.sheet-body .opt[aria-pressed=true]').allInnerTexts();
    const chosen=await preserved();assert.equal(chosen.length,2);
    if(before){
      assert.equal(await cover.count(),0);
      console.log(mode,'기존 다시 펼치기 0');
      return;
    }
    const summary=cover.locator('summary');
    assert.equal(await summary.innerText(),'읽은 이야기 다시 펼치기');
    assert.equal(await cover.evaluate(e=>e.open),false);
    assert((await summary.boundingBox()).height>=44);
    for(let i=0;i<2;i++){
      await press(summary);
      const rows=cover.locator('.it');
      assert.equal(await rows.count(),story.length);
      for(const [i,line]of story.entries()){
        const r=rows.nth(i);assert((await r.innerText()).includes(line));
        assert(await r.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      }
      const item=rows.filter({hasText:reference});
      assert.match(await item.innerText(),person);
      await item.scrollIntoViewIfNeeded();
      if(!i)await shot('02-다시읽기');
      await press(summary);
      assert.equal(await cover.evaluate(e=>e.open),false);
      assert.deepEqual(await preserved(),chosen);assert(await next.isDisabled());
    }
    await tap(options[2]);await tap('확인');await el('.note.good').waitFor();
    assert.equal(await cover.count(),0);assert(!(await next.isDisabled()));
    await shot('03-재도전');await press(next);
    await el('.q-kicker').filter({hasText:'타임머신 다시 맞추기'}).waitFor();
    console.log(mode,'원래 네 대목, 두 차례 왕복, 두 선택 보존, 직접 보충 후 다음 관문');
    assert.deepEqual(errors,[]);
  }catch(e){await shot('실패').catch(()=>{});console.error(mode,errors);throw e;}
  finally{await fs.writeFile(path.join(out,mode+'.json'),JSON.stringify({events,errors},null,2)+'\n');await p.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{
    for(const loc of places)for(const [w,h]of (before?[[320,568]]:[[320,568],[740,360],[1366,768]]))await run(b,loc,w,h);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
