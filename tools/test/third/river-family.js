// 강기슭의 실제 조작으로 만든 한 장을 동생의 수첩에서 열어 본다.
// 저장 주입 없이 기존 원정 검사와 같은 길을 사용하며 읽은 정답을 쓰는 보조 회귀 검사다.
'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const S=require('../campaign/scenes');
const [url,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const failures=[];p.on('pageerror',e=>failures.push(e.message));
  p.setDefaultTimeout(35000);
  const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bo_riverbank_v1')));
  const stage=()=>p.evaluate(()=>window.OnyouCampaign.tier());
  const btn=name=>S.button(p,name),hit=name=>btn(name).tap();
  const go=async name=>{
    await p.goto(url+'/goshen.html?mission=riverbank&sound=off&tier='+name);
    await p.locator('#gs-field:visible,#gs-panel[open]').first().waitFor();
  };
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:88});
  try{
    await S.watchGoshenFrames(p);
    await go('older');await S.riverbank(p,2);await shot('1-큰친구');
    const big=await save();
    assert.equal(big.phase,'family');assert.equal(await stage(),2);
    await go('young');
    const first=await save();
    assert.equal(await stage(),0);assert.equal(first.reward,null);assert.equal(first.photo,null);
    assert.equal(first.tier,'young');assert.deepEqual(first.otherTiers.older,big);
    const read='그 뒤 바로의 반응';
    await btn(read).waitFor();
    for(const [w,h] of [[360,740],[320,568],[568,320],[390,844]]){
      await p.setViewportSize({width:w,height:h});
      await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
      const rect=await btn(read).boundingBox(),bottom=await p.locator('#gs-stick').boundingBox();
      assert(rect&&rect.x>=0&&rect.x+rect.width<=w&&rect.y>0&&rect.height>=44&&rect.y+rect.height<bottom.y,JSON.stringify({rect,bottom}));
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      await shot('2-가족카드-'+w);console.log(w,'나이 표시와 이전 카드',rect);
    }
    await hit(read);await btn('8~10세 탐사 계속').waitFor();await shot('3-두길');
    assert.equal(await stage(),0);
    await hit('8~10세 탐사 계속');await hit('가족 카드 접기');
    await btn(read).waitFor({state:'hidden'});await hit('탐험 수첩');
    await hit('14~19세 가족 카드');await hit('8~10세 탐사 계속');
    assert.deepEqual(await save(),first);assert.equal(await stage(),0);
    await p.reload();await p.locator('#gs-field:visible').waitFor();
    await hit('탐험 수첩');await shot('4-다시열기');
    await hit('14~19세 가족 카드');
    await hit('나일강 부두로');await p.waitForURL(/river-quay/);
    await p.waitForFunction(()=>window.OnyouCampaign.tier()===2);
    await shot('5-원정복귀');assert.deepEqual(await save(),first);
    await go('older');await p.getByRole('heading',{name:'강기슭에 남긴 한 장'}).waitFor();
    const second=await save(),{otherTiers,...rest}=second;
    assert.deepEqual(rest,big);assert.equal(otherTiers.young.reward,null);
    await go('young');await btn(read).waitFor();
    assert.deepEqual(await save(),first);
    await p.locator('#gs-stick').press('ArrowRight',{delay:850});
    await btn(read).waitFor({state:'hidden',timeout:3500});await shot('6-걷기');
    assert.equal((await save()).reward,null);assert.equal(await stage(),0);
    assert.deepEqual(failures,[]);
    console.log('가족 카드 그대로 · 연령 변경 전후 원래 조각·진행 보존 · 수첩과 걷기 통과');
  }catch(e){
    console.log(failures,(await p.locator('body').innerText()).slice(-260));
    await shot('오류');throw e;
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
