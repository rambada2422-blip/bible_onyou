// 14~19세 온우의 수첩은 하나씩 읽기와 묶음 모두에서 같은 장면이다.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const dir=process.argv[2];
async function check(b,home,grouped){
  const p=await b.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
  const mode=grouped?'묶어읽기':'하나씩';
  const by=name=>p.getByRole('button',{name,exact:true}),tap=name=>by(name).tap();
  const photo=name=>dir?p.screenshot({path:path.join(dir,mode+'-'+name+'.jpg'),quality:90}):null;
  const next=p.locator('.palace-foot .onpaper');
  async function verify(count){
    await p.locator('.darkness-sort').waitFor();
    assert.equal(await p.locator('.darkness-sort li').count(),count);
    assert.equal(await next.innerText(),'그 뒤의 기록 읽기');
    assert.equal(await next.isDisabled(),count<3);
    assert.equal(await by('장면 펼치기').count(),0);
    console.log(mode,count,await next.innerText(),await next.isDisabled()?'잠김':'열림');
  }
  async function place(id,col){
    await p.locator('[data-sort-piece='+id+']').tap();
    await p.locator('[data-sort-col='+col+']').tap();
  }
  try{
    await p.goto(home);await tap('소리 끄기');await tap('온우 선택 화면 열기');
    await p.locator('.tier').nth(2).tap();await tap('출발 준비 완료');
    await p.locator('.entry-kit-start').waitFor();
    await p.goto(home+'#palace-darkness');
    if(grouped)await tap('묶어 읽기');
    await p.locator('.palace-option').first().tap();await tap('글로 이어 보기');
    await photo('01-바로');
    assert.equal(await by('장면 펼치기').count(),0);
    await tap('모세의 말 읽기');await verify(0);
    await place('young','keep');await verify(0);
    assert.match(await p.locator('.pf-feedback').innerText(),/함께 가도/);
    await place('flock','keep');await verify(1);await photo('02-한칸');
    await p.reload();await verify(1);
    await tap(grouped?'하나씩 읽기':'묶어 읽기');await verify(1);
    await tap('이전');await tap('모세의 말 읽기');await verify(1);
    await tap(grouped?'묶어 읽기':'하나씩 읽기');await verify(1);
    await place('herd','reply');await verify(2);
    await place('unknown','reply');await verify(3);await photo('03-열림');
    await tap('그 뒤의 기록 읽기');await by('다음 재앙으로').waitFor();
    await tap('이전');await verify(3);
    await next.tap();await tap('다음 재앙으로');assert.equal(await p.locator('h1').innerText(),'떠나라고 한 밤');
    await tap('이전');await by('다음 재앙으로').waitFor();
    await tap('이전');await verify(3);assert.deepEqual(errors,[]);
  }catch(e){await photo('중단');console.error((await p.locator('body').innerText()).slice(-370));throw e;}
  finally{await p.close();}
}
(async()=>{
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const b=await chromium.launch({proxy});
  try{
    const home=(await gameOrigin(b))+(process.env.BUNDLE?'/preview.html':'/index.html');
    for(const grouped of [true,false])await check(b,home,grouped);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
