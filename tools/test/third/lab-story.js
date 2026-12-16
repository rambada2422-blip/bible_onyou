// N7. 시내산 또는 성막에서 실제 사진을 한 장 찍고 세 부품을 조립한다. 저장·장면·시계 주입 없음.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin,openOfflineBundle,watchOfflineRequests}=require('../game-server');
const R=require('../campaign/road-scenes');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const before=process.argv.includes('--before'),offline=process.argv.includes('--offline');
    const online=offline?null:(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html';
    for(const [age,scene,width,height] of [[1,'arrival',390,844],[0,'road',320,568],[2,'witness',1024,720],[2,'camp',568,320]]){
      if(before&&scene!=='arrival'||process.env.SEA_SCENE&&scene!==process.env.SEA_SCENE)continue;
      const site=(offline?'파일':'웹')+'-'+width+'-'+scene+'-';
      const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:age?'no-preference':'reduce',
        recordVideo:process.env.SEA_RECORD?{dir:process.env.SEA_RECORD,size:{width,height}}:undefined});
      const requests=offline?watchOfflineRequests(context):[];
      const p=offline?await openOfflineBundle(context,'dist/preview.html','#pillar'):await context.newPage();
      const url=offline?p.url().split('#')[0]:online;
      if(offline)console.log('오프라인 HTML',url);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.setDefaultTimeout(22000);
      const q=s=>p.locator(s),tap=async(...names)=>{for(const name of names)await R.button(p,name).tap();};
      const shot=async name=>{
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,site+name+'.jpg'),quality:92});
        console.log(site+name);
      };
      if(offline&&url.startsWith('file:'))await context.setOffline(true);
      try{
        if(!offline)await p.goto(url+'#pillar');
        await q('.tier').nth(age).tap();await tap('출발 준비 완료');
        const mountain=scene==='arrival'||scene==='witness';
        if(mountain){
          await p.goto(url+'#sinai');await R.sinai(p,{free:scene==='witness'?null:[.52,.31]});await shot('01-내사진');
        }
        await p.goto(url+'#tabernacle');
        if(offline){await R.button(p,'머문 때').waitFor();await context.setOffline(true);}
        await R.tabernacle(p);await tap(R.words(age).ready);
        await shot('02-조립전');await R.assemble(p);
        if(mountain)await q('.rv-use').filter({hasText:'시내산에서 찍은'}).tap();
        else{
          if(scene==='road')await tap('떠난 행렬','앞서 가는 사람들에 초점 맞추기');
          await tap('사진 찍고 '+(age?'귀환하기':'연구실로 돌아가기'));
        }
        await tap(['최온과','휴와','온우와'][age]+' 촬영 위치 찾기');
        await R.labCell(p,{slip:true});await shot('03-전달전');
        assert.equal(await q('.n7-enter').count(),0);
        await tap('최현 박사에게 사진 건네기');await shot('04-전달');
        const trip=()=>p.evaluate(()=>BO.app2d.state.exodusTrail.tentRecord.trip);
        const original=await trip();
        assert.equal(original.photo.scene,scene);assert.equal(original.delivered,true);assert.equal(original.fitted.length,3);
        console.log('실제 전달',JSON.stringify(original.photo),original.helper);
        if(before){assert.equal(await q('.n7-enter').count(),0);continue;}
        const entered=q('.n7-enter'),controls=q('.n7-view'),toggle=q('.n7-toggle'),slider=q('.n7-line input');
        await entered.scrollIntoViewIfNeeded();await shot('05-선택입구');
        if(age===2)await entered.press('Enter');else await entered.tap();
        await p.waitForSelector('.n7-view[open] .n7-toggle:enabled');
        const val=()=>slider.evaluate(s=>Number(s.value));
        async function check(name){
          await shot(name);
          const report=await controls.evaluate(d=>{
            const rect=d.getBoundingClientRect();
            const items=Array.from(d.querySelectorAll('button,input,canvas'));
            return {over:[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight],
              clipped:items.filter(item=>{
                const b=item.getBoundingClientRect();
                return b.left<rect.left-.5||b.top<rect.top-.5||b.right>rect.right+.5||b.bottom>rect.bottom+.5;
              }).map(n=>n.className),
              tiny:items.filter(item=>item.offsetHeight<44||item.offsetWidth<44).map(n=>n.className)};
          });
          console.log(name,'재생 시간',await val(),'화면',JSON.stringify(report));
          assert.deepEqual(report,{over:[0,0],clipped:[],tiny:[]});
        }
        await p.waitForTimeout(500);await check('06-입장');
        if(!age){assert.equal(await val(),6.3);assert.equal(await toggle.innerText(),'이어 보기');}
        else{assert.ok(await val()>0);await toggle.tap();}
        const stop=await val();await p.waitForTimeout(400);assert.equal(await val(),stop);
        await tap('세 부품');await check('07-나침반');
        await tap('건넨 순간');await check('08-손으로');
        assert.ok((await q('#n7-action').innerText()).startsWith(['최온이','휴가','온우가'][age]+' 건넨'));
        assert.equal(await controls.locator('audio,video').count(),0);
        await p.setViewportSize({width:height,height:width});await p.waitForTimeout(180);
        await check('08a-회전');assert.equal(await val(),6.3);
        await p.setViewportSize({width,height});await p.waitForTimeout(180);
        await tap('내 사진');await check('09-사진');
        // 최종 프레임은 원본을 중앙 폭 63%에 놓는다. 전달된 썸네일의 실제 자르기 정보로 독립 대조한다.
        const colors=await p.evaluate(async()=>{
          const small=document.querySelector('.rv-inspect .sf-crop');
          let source,sx=0,sy=0,w,h;
          if(small){
            const style=getComputedStyle(small);
            source=new Image();source.src=style.backgroundImage.slice(5,-2);await source.decode();
            const scale=parseFloat(style.backgroundSize)/100;
            w=source.naturalWidth/scale;h=source.naturalHeight/scale;
            sx=(source.naturalWidth-w)*parseFloat(style.backgroundPositionX)/100;
            sy=(source.naturalHeight-h)*parseFloat(style.backgroundPositionY)/100;
          }else{
            source=document.querySelector('.rv-inspect canvas');w=source.width;h=source.height;
          }
          const actual=document.querySelector('.n7-picture'),reference=document.createElement('canvas');
          reference.width=actual.width;reference.height=actual.height;
          const ref=reference.getContext('2d'),W=actual.width*.63,H=W*h/w;
          const x=(actual.width-W)/2,y=actual.height*352/720-H/2;
          ref.drawImage(source,sx,sy,w,h,x,y,W,H);
          const area=[Math.ceil(x)+2,Math.ceil(y)+2,Math.floor(W)-4,Math.floor(H)-4];
          const a=actual.getContext('2d').getImageData(...area).data,b=ref.getImageData(...area).data;
          let diff=0,range=0;
          for(let i=0;i<a.length;i+=4){
            diff+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
            if(Math.abs(a[i]-b[i])>32)range++;
          }
          return {w,h,pixels:a.length/4,error:diff/(a.length*.75),changed:range/(a.length*.25)};
        });
        console.log('건넨 사진 대조',colors);
        assert.ok(colors.pixels>10000&&colors.error<4&&colors.changed<.03);
        await slider.press('Home');assert.equal(await val(),0);
        await slider.press('End');assert.equal(await val(),10);
        await slider.press('ArrowLeft');assert.equal(await val(),9.9);
        await tap('처음부터');await p.waitForTimeout(360);assert.ok(await val()<6.3);
        if(scene==='arrival'){
          await q('.n7-toggle').filter({hasText:'다시 보기'}).waitFor();
          assert.equal(await val(),10);assert.equal(await q('.n7-time').innerText(),'10 / 10초');
          await check('09a-완주');await toggle.tap();await p.waitForTimeout(350);assert.ok(await val()<6);
          await p.emulateMedia({reducedMotion:'reduce'});await p.waitForTimeout(280);
          const stopped=await val();await p.waitForTimeout(360);assert.equal(await val(),stopped);
          await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForTimeout(300);
          assert.equal(await val(),stopped);await toggle.tap();
        }
        if(age===2)await p.keyboard.press('Escape');else await tap('연구실로');
        await controls.waitFor({state:'detached'});
        assert.ok(await entered.evaluate(b=>b===document.activeElement));
        assert.equal(requests.length,0);
        await shot('10-복귀');
        assert.deepEqual(await trip(),original);
        await entered.tap();await p.waitForSelector('.n7-view[open] .n7-toggle:enabled');
        if(!age)assert.equal(await val(),6.3);
        await p.keyboard.press('Escape');await controls.waitFor({state:'detached'});
        if(!offline){
          await p.reload();await entered.waitFor();await shot('11-재입장');
          assert.deepEqual(await trip(),original);await entered.tap();
          await p.waitForSelector('.n7-view[open] .n7-toggle:enabled');await tap('건넨 순간');await check('12-보관');
          await tap('연구실로');await controls.waitFor({state:'detached'});
        }
        assert.deepEqual(await trip(),original);assert.deepEqual(errors,[]);
        console.log(site,'사진·서명·세 부품 보존, UI·회전·키보드 통과',offline?'오프라인 외부 요청 '+requests.length:'새로고침 확인');
      }catch(e){
        await shot('실패');console.error(await p.locator('body').innerText().then(s=>s.slice(-350)));throw e;
      }finally{await context.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
