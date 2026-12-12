'use strict';
// 저장 마이그레이션과 실제 미디어 속성 검사. 별도 사용자 새 출발 검증과 구분한다.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server'),{serve}=require('./site-server');
const [out='dist/check/왕궁이력',dir='source',mode]=process.argv.slice(2);
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const server=dir==='source'?null:await serve(dir);
  try{
    const home=server?server.url+'preview.html':await gameOrigin(browser)+'/index.html';
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ko-KR'});
    p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(90000);
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('response',r=>{if(!r.ok()&&r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128));});
    const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:85});
    const btn=name=>p.getByRole('button',{name,exact:true}).first();
    const status=()=>p.evaluate(()=>{const s=OnyouCampaign.status(1);return {done:s.done,chapters:s.palaceChapters,read:s.palaceRead};});
    async function seed(hash,extras={},sound=false){
      await p.goto(home+'?case='+encodeURIComponent(hash)+'&seq='+(++seed.i));
      await p.evaluate(({extras,sound})=>{
        const demo={v:1,tier:'t2',char:BO.content.tiers[1].char,done:{},cards:[],notes:{},routed:false,...extras};
        localStorage.setItem('bo_demo_v1',JSON.stringify(demo));
        localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:1,sound,slots:{}}));
      },{extras,sound});
      await p.goto(home+'#'+hash);
      await p.locator('.palace-screen').waitFor();
    }
    seed.i=0;
    const results={};const record=(key,value)=>{
      results[key]=value;console.log(key,value);fs.writeFileSync(path.join(out,'왕궁이력.json'),JSON.stringify(results,null,2));
    };
    try{
      await seed('palace-midnight');record('direct',await status());
      await shot('01-열째직행');
      await seed('palace-hail');
      await p.locator('.watch-launch').tap();
      await p.locator('.watch-film-control button').tap();
      async function film(label){
        await p.waitForFunction(()=>Array.from(document.querySelectorAll('video')).some(x=>x.currentTime>.25&&!x.paused));
        const result=await p.evaluate(()=>{
          const v=Array.from(document.querySelectorAll('video')).find(x=>!x.paused);
          return {src:v.currentSrc.split('/').pop(),muted:v.muted,defaultMuted:v.defaultMuted,t:v.currentTime};
        });
        record(label,result);await shot(label);
      }
      await film('02-관찰수첩');await p.locator('.watch-close').tap();
      await p.locator('.palace-foot .btn.onpaper').tap();
      await p.locator('.palace-option').first().tap();await p.locator('.palace-film-play').tap();
      await film('03-본편');
      if(mode==='before')return;
      assert.deepEqual(results.direct,{done:{},chapters:{},read:0});
      for(const label of ['02-관찰수첩','03-본편'])assert.equal(results[label].muted,true);
      await seed('palace-hail');
      await btn('읽어 줘').tap();
      await p.getByText(/소리가 꺼져 있어요/).first().waitFor();
      await shot('04-음소거안내');
      await btn('음악 켜기').tap();
      assert(await p.evaluate(()=>OnyouCampaign.sound()));
      await btn('읽어 줘').tap();await btn('그만 듣기').waitFor();
      await p.evaluate(()=>OnyouCampaign.enter(null,{sound:false}));
      assert.equal(await btn('그만 듣기').count(),0);
      // 저장 시점은 7장 대화의 마지막. 실제로 다음 장 단추를 누른다.
      await seed('palace',{palace:{chapter:6,beat:4,readChapters:{}}});
      await btn('다음 재앙으로').tap();await p.reload();
      record('read-only',await status());
      assert.deepEqual(results['read-only'],{done:{},chapters:{6:true},read:1});
      await seed('palace',{palace:{chapter:9,beat:2},passover:{step:12,seen:7,recorded:true}});
      const old={hail:true,locusts:true,darkness:true,passover:true};
      await p.reload();record('legacy',await status());assert.deepEqual(results.legacy.done,old);
      await seed('palace',{palace:{chapter:1,beat:0,readChapters:{1:true}},tierStash:{t1:{palace:{chapter:8,beat:1,readChapters:{3:true}}}}});
      const slots=await p.evaluate(()=>[0,1,2].map(a=>OnyouCampaign.status(a).palaceChapters));
      record('slots',slots);assert.deepEqual(slots,[{3:true},{1:true},{}]);
      assert.deepEqual(errors,[]);
    }catch(e){await shot('실패').catch(()=>{});console.error((await p.locator('body').innerText()).slice(-340),errors);throw e;}
  }finally{await browser.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
