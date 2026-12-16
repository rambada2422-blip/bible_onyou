// 보조 회귀. 전망까지의 저장만 넣은 뒤 관찰·오답·영상을 실제 조작한다.
// KILN_BASE=1로 이전 동작을 기록하고, KILN_WEBGL=1로 입체 현장 한 번을 재검한다.
'use strict';
const {chromium}=require('playwright'),{gameOrigin,proxy}=require('../game-server');
const assert=require('node:assert/strict'),path=require('node:path');
const out=process.argv[2],gl=!!process.env.KILN_WEBGL,old=!!process.env.KILN_BASE;
async function test(browser,home,age,width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];p.setDefaultTimeout(50000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  const item=name=>p.getByRole('button',{name,exact:true});
  const id=s=>p.locator('#kiln'+s),panel=id('Panel');
  const state=()=>p.evaluate(a=>JSON.parse(localStorage['onyou.kiln-lookout.v1.'+a]),age);
  const shot=async(name,check=false)=>{
    await p.waitForTimeout(100);
    const m=await panel.evaluate(d=>({
      renderer:document.querySelector('#kilnField').dataset.renderer,
      overflow:d.scrollHeight-d.clientHeight,across:d.scrollWidth-d.clientWidth,
      buttons:[...d.querySelectorAll('button')].filter(b=>b.offsetWidth).map(b=>{
        const r=b.getBoundingClientRect();
        return [b.innerText||b.className,Math.round(r.top),Math.round(r.bottom)];
      })
    }));
    console.log(width,name,JSON.stringify(m));
    if(out)await p.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:92});
    if(check&&!old){
      assert(m.across<=1&&m.overflow<=1);
      for(const [label,y,end] of m.buttons)assert(y>=0&&end<=height&&end-y>=43,label);
    }
  };
  try{
    await p.goto(home);await p.locator('[data-age="'+age+'"]').tap();
    if(await id('Sound').getAttribute('aria-pressed')==='true')await id('Sound').tap();
    await p.evaluate(a=>localStorage.setItem('onyou.kiln-lookout.v1.'+a,
      JSON.stringify({camp:true,started:true,observed:true,x:3.9,z:-1.9,step:'after'})),age);
    await id('Start').tap();await id('Act').tap();
    await panel.locator('.kiln-lens-frame').waitFor();
    assert.equal(await id('Field').getAttribute('data-renderer'),gl?'3d':'map');await shot('01-화덕',true);
    await item('이 자리 기록').tap();await shot('02-먼곳',true);
    await item('샤론의 단서').tap();await shot('03-도움',true);
    await item('바닥으로 조준').tap();await item('이 자리 기록').tap();
    const ash=p.locator('[data-kiln-photo=ash]'),cards=p.locator('[data-kiln-photo]');
    await ash.waitFor();assert.equal(await cards.count(),3);
    const order=(await state()).order;
    if(!old)for(const name of ['화덕의 재','지팡이','개구리'])assert.equal(await item(name).count(),1,name);
    await p.locator('[data-kiln-photo=frog]').tap();assert.equal((await state()).answer,false);await shot('04-개구리');
    await item('말 없는 장면 다시 보기').tap();await panel.locator('video').waitFor();
    console.log(width,'재생 중 저장 위치',(await state()).step);
    if(!old)assert.equal((await state()).step,'photos');
    await id('FilmToggle').tap();
    await p.waitForFunction(()=>document.querySelector('#kilnBody video')?.currentTime>.15);
    if(age===0&&!old)await p.waitForFunction(()=>document.querySelector('#kilnBody video')?.ended);
    else await id('FilmToggle').tap();
    await shot('05-되감기',true);await panel.locator('[data-kiln-next]').tap();
    if(old){console.log('이전 경로',await id('Field').getAttribute('data-step'));return;}
    await ash.waitFor();await shot('06-복귀');assert.deepEqual((await state()).order,order);assert.equal((await state()).answer,false);
    assert.equal(await panel.locator('video').count(),0);assert.match(await panel.innerText(),/개구리는 둘째/);
    await item('지팡이').tap();assert.match(await panel.innerText(),/지팡이는 첫째/);
    await item('말 없는 장면 다시 보기').tap();await p.keyboard.press('Escape');
    await item('화덕의 재').press('Enter');assert.equal((await state()).answer,true);
    await shot('07-다음');assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
(async()=>{
  const b=await chromium.launch({proxy,args:gl?['--enable-unsafe-swiftshader']:['--disable-webgl']});
  try{
    const home=process.env.KILN_SOURCE||await gameOrigin(b)+'/web/kiln-lookout.html';
    for(const cfg of old||gl?[[0,568,320]]:[[0,568,320],[2,480,265],[1,390,844]])await test(b,home,...cfg);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
