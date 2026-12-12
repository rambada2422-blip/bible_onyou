// 실제 소리 선택으로 시작한다. 광야 설정과 전체 음소거는 저장을 따로 쓰므로 두 경우를 구분한다.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const [home,out]=process.argv.slice(2);
async function trip(browser,width,height,place){
  const c=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(50000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    window.readRequests=0;
    if('speechSynthesis' in window){
      const s=window.speechSynthesis,actual=s.speak.bind(s);
      s.speak=function(...args){window.readRequests++;return actual(...args);};
    }
  });
  const b=name=>p.getByRole('button',{name,exact:true}),tap=name=>b(name).tap();
  const audio=()=>p.evaluate(()=>({global:OnyouCampaign.sound(),local:BO.app2d.state.wilderness.sound,
    music:document.querySelector('.rs-music')?.dataset.muted,reads:readRequests}));
  const shot=key=>p.screenshot({path:path.join(out,place+'-'+width+'-'+key+'.jpg'),quality:89});
  const close=async()=>{await tap('닫기');await p.locator('.wf-dialog').waitFor({state:'detached'});};
  try{
    await p.goto(home);await tap('소리 끄기');await tap('탐험 시작');
    await p.locator('.tier').first().tap();await tap('출발 준비 완료');await p.locator('.entry-kit-start').waitFor();
    await p.goto(home+'#'+place);await b('설정').waitFor();
    await tap('설정');await shot('01-전체무음');
    const current=await audio();const txt=await p.locator('.wf-dialog').innerText();
    console.log(place,current,txt.replaceAll('\n',' '));
    assert.equal(current.global,false);assert.equal(current.music,'true');
    assert(!txt.includes('소리 켜짐'),'전체가 꺼졌을 때 소리 켜짐으로 표시하지 않는다');
    assert.equal(await b('전체 소리 켜기').getAttribute('aria-pressed'),'false');
    await close();
    const read=p.locator('.wf-read .readbtn:visible').first();
    if(place==='marah'){
      await read.tap();await p.locator('[data-read-muted]').first().waitFor();
      assert.equal((await audio()).reads,0);await shot('02-읽기안내');
    }
    await tap('설정');await tap('전체 소리 켜기');await b('소리 켜짐').waitFor();
    assert.deepEqual(await audio(),{global:true,local:true,music:'false',reads:0});
    await tap('소리 켜짐');await close();
    const silent=await audio();
    assert.equal(silent.local,false);assert.equal(silent.global,true);
    if(place==='marah'){
      await read.tap();await p.locator('[data-read-muted]').first().waitFor();
      assert.equal((await audio()).reads,0);
    }
    await p.reload();await tap('설정');await shot('03-탐사무음');
    await tap('소리 꺼짐');await close();assert.equal((await audio()).local,true);
    await tap('설정');
    const other=await c.newPage();await other.goto(home);
    await other.getByRole('button',{name:'소리 끄기',exact:true}).tap();
    await b('전체 소리 켜기').waitFor();await shot('04-다른창');
    assert.equal((await audio()).global,false);
    await other.getByRole('button',{name:'소리 켜기',exact:true}).tap();await b('소리 켜짐').waitFor();
    await other.close();await close();await p.reload();await b('설정').waitFor();
    assert.equal((await audio()).global,true);assert.deepEqual(errors,[]);
    console.log(place,'탐사 설정·전체·다른 창·재개 통과');
  }catch(e){await shot('중단');console.log(errors,(await p.locator('body').innerText()).slice(-190));throw e;}
  finally{await c.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const b=await chromium.launch();
  try{for(const row of [[320,568,'marah'],[568,320,'elim'],[390,844,'sinai']])await trip(b,...row);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
