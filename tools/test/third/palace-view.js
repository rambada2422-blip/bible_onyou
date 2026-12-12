// 360×640 세로 3연령. 단독은 빈 저장의 묶어 읽기, 원정만 7장까지 마친 기존 저장으로 보조 진입.
'use strict';
const {chromium}=require('playwright'),{gameOrigin}=require('../game-server');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [dir,mode]=process.argv.slice(2),before=mode==='--before';
fs.mkdirSync(dir,{recursive:true});
async function run(browser,origin,k,age,tour=false){
  const id=(tour?'원정':'단독')+'-t'+(age+1)+'-'+k;
  const p=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);p.setDefaultNavigationTimeout(45000);
  const button=name=>p.getByRole('button',{name,exact:true}),tap=name=>button(name).tap();
  const shot=name=>p.screenshot({path:path.join(dir,id+'-'+name+'.jpg'),quality:90});
  const next=()=>p.locator('.palace-foot .onpaper').tap();
  const hero=p.locator('.palace-picture');
  const view=()=>hero.getAttribute('data-locust-view');
  async function proof(label,n){
    const value=await p.locator('.pf-feedback').innerText();
    const summary=await p.locator('.palace-tour-need').textContent();
    console.log(id,label,value,summary);
    if(!before){
      assert(value.includes(n+'/2'));
      if(n)assert(!summary.includes('하나를 짚'));
      if(!n)assert(tour||!age?/하나.*선택/.test(value):/선택/.test(value)&&!value.includes('하나를 짚어요'));
    }
    await shot(label);
  }
  try{
    const home=origin+'/index.html';
    await p.goto(home);
    if(tour){
      await p.evaluate(age=>{
        const tier=BO.content.tiers[age],done=Object.fromEntries(['blood','frogs','gnats','flies','livestock','boils','hail'].map(k=>[k,true]));
        localStorage.setItem('onyou.campaign.v1',JSON.stringify({v:1,tier:age,sound:false,slots:{[age]:{done,note:{},at:'locusts',departed:false}}}));
        localStorage.setItem('bo_demo_v1',JSON.stringify({v:1,tier:tier.id,char:tier.char,done:{},cards:[],notes:{},routed:false}));
      },age);
      await p.reload();await p.locator('#campaign-open').tap();await p.locator('#campaign-continue').tap();
    }else{
      await tap('소리 끄기');await tap('탐험 시작');await p.locator('.tier').nth(age).tap();await tap('출발 준비 완료');
      await p.locator('.entry-kit-start').waitFor();
      await p.goto(home+'#palace-'+k);
      await tap('묶어 읽기');
    }
    const reveal=p.getByRole('button',{name:/사진으로 살펴보기$/});
    for(let i=0;i<6&&!(await p.locator('.palace-panel .palace-option').first().isVisible());i++){
      await next();await p.waitForTimeout(120);
    }
    await p.locator('.palace-panel .palace-option').first().tap();
    if(age)await reveal.tap();
    else if(tour)await next();
    else{
      await p.locator('.palace-film-play').tap();
      await p.locator('[data-locust-view=east]').waitFor({timeout:85000});
    }
    await p.waitForTimeout(250);
    const box=await hero.evaluate(e=>{
      const r=e.getBoundingClientRect(),s=e.closest('.palace-scroll').getBoundingClientRect();
      return {top:r.y,bottom:r.bottom,visible:Math.max(0,Math.min(s.bottom,r.bottom)-Math.max(s.top,r.top)),height:r.height};
    });
    console.log(id,box);await shot('현장');
    if(!before)assert(box.visible>=box.height-1);
    if(k==='locust'){
      if(await view()==='east'){await tap('서쪽으로 기록');await next();}
      assert.equal(await view(),'field');await proof('0곳',0);await next();
      console.log(id,'0곳 뒤',await view());
      if(tour||!age){assert.equal(await view(),'field');await proof('0곳다음',0);}
      else{assert.equal(await view(),'west');await tap('지나간 밭');}
      await tap('빈 수확 바구니');await proof('1곳',1);
      if(!age){
        await tap('잎이 사라진 줄기');await proof('2곳',2);await next();
      }else{
        await next();assert.equal(await view(),'west');await tap('지나간 밭');
        await tap('잎이 사라진 줄기');await proof('2곳',2);await next();
      }
      assert.equal(await view(),'west');await shot('서풍');
    }
    assert.deepEqual(errors,[]);console.log(id,'완료');
  }catch(e){await shot('중단');console.log(errors);throw e;}
  finally{await p.close();}
}
async function review(browser,origin){
  const p=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
  try{
    p.setDefaultTimeout(10000);
    const tap=name=>p.getByRole('button',{name,exact:true}).tap();
    const next=()=>p.locator('.palace-foot .onpaper').tap();
    await p.goto(origin+'/index.html#palace-midnight');
    await next();await p.locator('.palace-panel .palace-option').first().tap();
    await tap('마지막 밤 사진으로 살펴보기');
    await next();await next();await next();
    await p.locator('.palace-panel .palace-option').first().tap();await next();
    await p.locator('#passover-preview-notice').scrollIntoViewIfNeeded();
    assert.match(await p.locator('#passover-preview-notice').innerText(),/어른용.*감수 전.*원정/);
    await p.screenshot({path:path.join(dir,'별도-미리보기.jpg')});
    await tap('유월절을 준비한 집 살펴보기');
    const note=p.getByRole('button',{name:'본 재앙 보기',exact:true});
    assert.match(await note.getAttribute('title'),/첫째.*아홉째/);
    assert.match(await p.locator('.po-screen .page-head').innerText(),/감수용 미리보기/);
    await p.screenshot({path:path.join(dir,'별도-유월절.jpg')});
    await note.tap();await p.locator('dialog[open]').waitFor();
    await p.screenshot({path:path.join(dir,'별도-재앙기록.jpg')});
    console.log('단독 열째 → 어른용 미리보기 → 첫째~아홉째 열기 통과');
  }catch(e){await p.screenshot({path:path.join(dir,'별도-중단.jpg')});throw e;}
  finally{await p.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const origin=await gameOrigin(browser);
    if(!before&&!process.env.WIND_AGE)await review(browser,origin);
    if(process.env.PREVIEW_ONLY)return;
    for(const k of ['hail','locust','darkness'])if(!process.env.WIND_AGE||process.env.WIND_AGE==='2')await run(browser,origin,k,2);
    for(let a=0;a<3;a++){
      if(process.env.WIND_AGE&&a!==Number(process.env.WIND_AGE))continue;
      if(a!==2&&(!before||a!==0))await run(browser,origin,'locust',a);
      await run(browser,origin,'locust',a,true);
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
