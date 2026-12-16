// 시내산 단계 전환은 Tab·방향키·Enter로만 확인한다. 새 제목과 조작 대상이 고정 메뉴 뒤에 가려져서는 안 된다.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const {gameOrigin}=require('../game-server');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.SEA_CHROMIUM||'/usr/bin/chromium'});
  try{
    const before=process.argv.includes('--before');
    const root=(process.env.SEA_ORIGIN||await gameOrigin(browser))+'/preview.html#sinai';
    for(const [width,height] of [[568,320],[390,844],[1024,720],[320,568]]){
      if(before&&width!==568)continue;
      const p=await browser.newPage({viewport:{width,height},reducedMotion:width<=568?'reduce':'no-preference'});
      const q=s=>p.locator(s),key=s=>p.keyboard.press(s);
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      const measure=async name=>{
        await p.waitForTimeout(100);
        const r=await p.evaluate(()=>{
          const a=document.activeElement,b=a.getBoundingClientRect(),area=document.querySelector('.sf-scroll').getBoundingClientRect();
          return {target:a.getAttribute('aria-label')||a.innerText,active:a.tagName,y:Math.round(b.top),bottom:Math.round(b.bottom),
            screen:[Math.round(area.top),Math.round(area.bottom)],visible:b.top>=area.top-.5&&b.bottom<=area.bottom+.5,
            keyboard:a.matches(':focus-visible'),overflow:document.querySelector('.sf-scroll').scrollWidth-innerWidth};
        });
        console.log(width,name,JSON.stringify(r));
        if(process.env.SEA_EVIDENCE)await p.screenshot({path:path.join(process.env.SEA_EVIDENCE,'가로산-'+width+'-'+name+'.jpg'),quality:90});
        if(!before){assert.ok(r.visible,name+' 가려짐');assert.ok(r.overflow<=1);}
      };
      const tabTo=async(s,name)=>{
        for(let i=1;i<=36;i++){
          await key('Tab');
          if(await q(s).evaluate(b=>b===document.activeElement)){
            if(!before&&s==='.sf-board'&&!name.startsWith('01-'))assert.equal(i,1);
            console.log(width,name,'Tab 수',i);await measure(name);return;
          }
        }
        throw Error('Tab으로 '+s+' 진입 실패');
      };
      const next=async(name,x=0,y=0)=>{
        for(let i=0;i<Math.abs(x);i++)await key(x>0?'ArrowRight':'ArrowLeft');
        for(let i=0;i<y;i++)await key('ArrowDown');
        await key('Enter');await p.waitForTimeout(110);
        assert.equal(await q('.sf-task-title').innerText(),name.slice(3));
        assert.equal(await q('.sf-task-title').evaluate(n=>n===document.activeElement),true);
        await measure(name);
      };
      await p.goto(root);await q('.sf-board').waitFor();
      await tabTo('.sf-board','01-장막');
      await next('02-끊어진 산 능선 잇기',-7,3);
      if(width===568){await p.waitForTimeout(1300);await measure('03-필름제목유지');}
      await tabTo('.sf-board','04-필름');
      await next('05-백성이 멈춰 선 자리',-7);
      await tabTo('.sf-board','06-다시촬영');
      await next('07-말씀 곁에 사진 붙이기',7,5);
      await tabTo('.sf-pick:last-child','08-무리');
      await next('09-시내산 관찰 기록');
      await tabTo('.sf-panel .sf-shutter','10-다음장');
      assert.deepEqual(errors,[]);await p.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
