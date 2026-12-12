'use strict';
// 오래된 조합만 미리 설정하는 보조 검사. 장면 입구·현재 재생·다른 창의 표시를 비교한다.
// node tools/test/third/music-preference.js 주소(문서까지) 결과폴더
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), path=require('node:path');
const {chromium}=require('playwright');
const [url,out]=process.argv.slice(2);
async function test(browser,legacy,initial,id) {
  const c=await browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true});
  const errors=[];
  c.setDefaultTimeout(26000);
  c.setDefaultNavigationTimeout(80000);
  c.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
  const p=await c.newPage();
  const sound=page=>page.evaluate(()=>({
    global:window.OnyouCampaign.sound(),
    old:localStorage.getItem('bo_scene_music_v1'),
    campaign:JSON.parse(localStorage.getItem('onyou.campaign.v1')),
    muted:document.querySelector('.rs-music')?.dataset.muted
  }));
  const btn=(page,name)=>page.getByRole('button',{name,exact:true}).first();
  const label=on=>on?'소리 끄기':'소리 켜기';
  const shot=(page,step)=>page.screenshot({path:path.join(out,id+'-'+step+'.jpg'),quality:83});
  const expected=initial??(legacy!=='off');
  try {
    await p.goto(url);
    await p.evaluate(([value,setting])=>{
      if(value!==null)localStorage.setItem('bo_scene_music_v1',value);
      if(setting!==null)localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:null,sound:setting,slots:{}}));
    },[legacy,initial]);
    await p.reload();
    await p.locator('.entry-sound').first().waitFor();
    const title=await sound(p);
    assert.equal(title.global,expected);
    assert.equal(title.old,legacy);
    if(initial===null)assert.equal(title.campaign,null,'구판에서 입구를 보는 것만으로 원정 저장을 만들지 않는다');
    assert.equal(await btn(p,label(expected)).getAttribute('aria-pressed'),String(expected));
    await shot(p,'1-처음');
    const q=await c.newPage();
    await q.goto(url+'#sinai');
    await btn(q,'설정').tap();
    const wild=await sound(q);
    const quiet=!expected||legacy==='off';
    assert.equal(wild.muted,String(quiet));
    const name=!expected?'전체 소리 켜기':quiet?'장면 소리 켜기':'소리 켜짐';
    await btn(q,name).waitFor();await shot(q,'2-시내산');
    if(quiet) {
      await btn(q,name).tap();
      await btn(q,'소리 켜짐').waitFor();
      await btn(p,'소리 끄기').waitFor();
      assert.equal((await sound(p)).old,'on');
    }
    await btn(p,'소리 끄기').tap();
    await btn(q,'전체 소리 켜기').waitFor();
    assert.equal((await sound(q)).muted,'true');
    await p.reload();await btn(p,'소리 켜기').tap();
    await btn(q,'소리 켜짐').waitFor();
    await q.reload();await btn(q,'설정').tap();await btn(q,'소리 켜짐').waitFor();
    const changed=await sound(q);
    assert.equal(changed.old,'on');assert.equal(changed.muted,'false');
    assert.equal(changed.global,true);
    assert.equal(changed.campaign.sound,true);
    await shot(q,'3-다시듣기');
    assert.deepEqual(errors,[]);
    console.log(id,JSON.stringify({legacy,initial,expected,name,switched:changed.global,scene:changed.old}));
  } catch(e) {
    await shot(p,'실패').catch(()=>{});console.error(id,errors,await sound(p));throw e;
  } finally {await c.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  try{
    for(const item of [['off',null,'장면만끔'],['on',null,'장면만켬'],['off',true,'장면별도'],['on',false,'전체우선'],[null,null,'처음']])
      await test(browser,...item);
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
