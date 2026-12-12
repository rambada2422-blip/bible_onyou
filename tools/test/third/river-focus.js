// 강가 네 현장의 키보드, 둘째 가로 관측틀, 셋째 확대경. 간편 지도에서 화면 입력만 사용한다.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {openOfflineBundle,proxy,watchOfflineRequests}=require('../game-server');
const out=path.resolve(process.argv[2]||'dist/check/third-river-focus');
const file=path.resolve(process.argv[3]||'dist/river-quay.html');
const errors=[];
const screens=[[844,390],[568,320],[480,320],[390,844]];
const snapshot=(page,id)=>page.screenshot({path:path.join(out,id+'.jpg'),quality:90});

async function tab(page,button){
  await button.waitFor();
  for(let i=0;i<30;i++){
    if(await button.evaluate(el=>document.activeElement===el))return;
    await page.keyboard.press('Tab');
  }
  throw Error('Tab으로 접근할 수 없음 '+button);
}

async function sound(page,id){
  await tab(page,page.getByRole('button',{name:'탐험 일시정지'}));
  await page.keyboard.press('Enter');
  const mute=page.getByRole('button',{name:'소리 끄기',exact:true});
  const enable=page.getByRole('button',{name:'소리 켜기',exact:true});
  await tab(page,mute);
  for(const [action,target] of [['Enter',enable],['Space',mute],['Enter',enable]]){
    await page.keyboard.press(action);
    await target.waitFor();
    const retained=await target.evaluate(el=>document.activeElement===el);
    console.log(id,action,await target.innerText(),retained);
    if(!retained){errors.push(id+' 소리 단추 초점 소실');await tab(page,target);}
  }
  await snapshot(page,id+'-소리');
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({state:'hidden'});
}

async function approach(page,id){
  const walk=async (key,match)=>{
    await page.keyboard.down(key);
    try{await page.waitForFunction(match,id);}finally{await page.keyboard.up(key);}
  };
  await walk('ArrowUp',id=>Number(document.getElementById(id+'Field').dataset.z)<=(id==='frog'?-1.25:-.55));
  await walk('ArrowRight',id=>Math.abs(Number(document.getElementById(id+'Field').dataset.x)-(id==='frog'?5.4:0))<.6);
  await page.keyboard.press('e');
  await page.locator('#'+id+'Lens').waitFor();
}

async function capture(page){
  await approach(page,'frog');
  for(const [width,height] of screens){
    await page.setViewportSize({width,height});
    const seen=await page.evaluate(async()=>{
      const shutter=document.querySelector('#frogShutter'),fold=document.querySelector('#frogFold');
      const bounds=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height];};
      const rows=[],start=performance.now();
      while(performance.now()-start<9000){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const text=document.querySelector('#frogCue').textContent;
        if(rows.some(r=>r.text===text))continue;
        rows.push({text,shutter:bounds(shutter),fold:bounds(fold),state:shutter.dataset.window});
        if(rows.length>=3)break;
      }
      return rows;
    });
    console.log(width,height,JSON.stringify(seen));
    assert(seen.some(r=>r.state==='open')&&seen.some(r=>r.state==='closed')&&seen.length>=3);
    for(const id of ['shutter','fold']){
      const ref=seen[0][id];
      if(seen.some(row=>row[id].some((v,j)=>Math.abs(v-ref[j])>.5)))errors.push(width+' '+id+' 위치 이동');
      const [x,y,w,h]=ref;
      assert(w>=44&&h>=44&&x>=w/2&&x+w/2<=width&&y>=h/2&&y+h/2<=height);
    }
    await snapshot(page,'반죽-'+width);
  }
}

async function lens(page){
  await approach(page,'dust');
  const cue=await page.locator('#dustCue').innerText();
  console.log('확대경',cue);
  if(!/방향키.*E.*가운데/.test(cue))errors.push('확대경 키보드 안내 없음');
  await snapshot(page,'확대경-가로');
  await page.setViewportSize({width:360,height:740});
  await page.keyboard.press('Shift+ArrowRight');
  await snapshot(page,'확대경-세로');
  await page.keyboard.press('Escape');
  await page.locator('#dustLens').waitFor({state:'hidden'});
  await page.locator('#dustAct').tap();
  assert.match(await page.locator('#dustCue').innerText(),/끌고/);
  await page.keyboard.press('ArrowRight');
  if(!/방향키/.test(await page.locator('#dustCue').innerText()))errors.push('터치에서 키보드로 바꾼 뒤 안내 없음');
}

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({proxy,args:['--disable-webgl']});
  try{
    for(const [hash,id,start] of [['quay','quay','enter'],['frogs','frog','frogsOpen'],['dust8','dust','dustOpen'],['pasture9','pasture','pastureOpen']]){
      const ctx=await browser.newContext({viewport:{width:568,height:320},hasTouch:true,offline:true});
      try{
        const requests=watchOfflineRequests(ctx);
        ctx.on('weberror',e=>errors.push(e.error().message));
        const p=await openOfflineBundle(ctx,file,'?tier=older&sound=on#'+hash);
        p.setDefaultTimeout(15000);
        await tab(p,p.locator('#'+start));
        await p.keyboard.press('Enter');
        const next=id==='quay'?p.getByRole('button',{name:'현장으로',exact:true}):p.locator('[data-'+id+'-next]');
        await tab(p,next);
        await p.keyboard.press('Enter');
        await sound(p,id);
        if(id==='frog')await capture(p);
        if(id==='dust')await lens(p);
        assert.deepEqual(requests,[]);
      }finally{await ctx.close();}
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
