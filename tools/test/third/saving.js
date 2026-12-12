'use strict';
// 예외 처리 확인용. 브라우저 저장 원문과 실패를 준비하고, 화면 단추로 저장을 시도한다.
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server'),{serve}=require('./site-server');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out='dist/check/저장예외',dir]=process.argv.slice(2);
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const server=dir?await serve(dir):null;
  try{
    const url=server?server.url+'preview.html':await gameOrigin(b)+'/index.html';
    for(const test of ['blocked','quota','broken','other','twice','cross-sound']){
      const c=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
      const p=await c.newPage(),errors=[];
      p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(22000);
      if(test==='blocked')await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('test','SecurityError');}}));
      if(test==='quota')await p.addInitScript(()=>Storage.prototype.setItem=function(){throw new DOMException('test','QuotaExceededError');});
      if(['broken','twice'].includes(test))await p.addInitScript(test=>{
        for(const key of ['bo_demo_v1','onyou.campaign.v1']){
          localStorage.setItem(key,'{broken');
          if(test==='twice')localStorage.setItem(key+'.unreadable','older');
        }
      },test);
      await p.goto(url+(test==='other'?'#palace':'#home'));
      const note=p.locator('#onyou-save-warning');
      if(test==='other'){
        const q=await c.newPage();await q.goto(url+'#palace');
        await q.locator('.palace-foot .btn.onpaper').tap();
        await q.locator('.palace-foot .btn.onpaper').tap();
        const kept=await q.evaluate(()=>localStorage.getItem('bo_demo_v1'));
        await q.close();
        await p.locator('.palace-foot .btn.onpaper').tap();await note.waitFor();
        assert.equal(await p.evaluate(()=>localStorage.getItem('bo_demo_v1')),kept);
        assert.match(await note.innerText(),/다른 창/);
      }else if(test==='cross-sound'){
        await p.goto(url+'#palace');await p.locator('.watch-launch').tap();
        await p.locator('.watch-film-control button').tap();
        await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.15);
        assert.equal(await p.locator('video').evaluate(v=>v.muted),false);
        const q=await c.newPage();await q.goto(url+'#home');
        await q.evaluate(()=>OnyouCampaign.enter(null,{sound:false}));
        await p.waitForFunction(()=>document.querySelector('video').muted);await q.close();
      }else{
        await p.evaluate(()=>{
          OnyouCampaign.enter(null,{sound:false,tier:1});
          BO.app2d.save();
        });
        await note.waitFor();
        assert.equal(await p.evaluate(()=>OnyouCampaign.sound()),false);
        assert.equal(await p.evaluate(()=>OnyouCampaign.tier()),1);
        if(test==='broken'||test==='twice'){
          for(const key of ['bo_demo_v1','onyou.campaign.v1']){
            const [old,current]=await p.evaluate(key=>[localStorage.getItem(key+'.unreadable'),localStorage.getItem(key)],key);
            if(test==='broken'){assert.equal(old,'{broken');assert.equal(JSON.parse(current).v,1);}
            else{assert.equal(old,'older');assert.equal(current,'{broken');}
          }
        }
      }
      await p.screenshot({path:path.join(out,test+'.jpg'),quality:85});
      if(test!=='cross-sound'){await note.locator('button').tap();await note.waitFor({state:'detached'});}
      assert.deepEqual(errors,[]);console.log(test,'통과');await c.close();
    }
  }finally{await b.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
