'use strict';
// 신규 저장만 사용한다. 실제 단추와 탭, 방향 전환, 새로고침 뒤 이어지는 표기를 확인한다.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./site-server');
const [target,out='dist/check/화면조합',filter]=process.argv.slice(2);
const sizes=[[1366,768],[1920,1080],[320,568],[360,740],[390,844],[430,932],[740,360],[844,390],[768,1024],[820,1180]];
const ages=['8~10세','11~13세','14~19세'],characters=['최온','휴','온우'];
async function check(b,url,width,height,idx){
  const key=width+'x'+height+'-T'+(idx+1);
  const mobile=width<1000;
  const ctx=await b.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,locale:'ko-KR',reducedMotion:idx===2?'reduce':'no-preference'});
  const p=await ctx.newPage();
  const row={key,age:ages[idx],input:mobile?'터치':idx===1?'키보드':'마우스',states:[],errors:[],warnings:[],resources:[]};
  p.setDefaultTimeout(25000);
  p.on('pageerror',e=>row.errors.push(String(e)));
  p.on('response',r=>{if(!r.ok()&&r.status()>=400)row.errors.push(r.status()+' '+r.url().slice(0,120));});
  const action=async el=>{
    if(mobile)await el.tap();
    else if(idx===1){await el.focus();await p.keyboard.press('Enter');}
    else await el.click();
  };
  async function examine(name,el,full){
    await el.waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const state=await el.evaluate((el,name)=>{
      const box=el.getBoundingClientRect(),first=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
      const visible=el=>el.getClientRects().length && !el.closest('[hidden]') && getComputedStyle(el).visibility!=='hidden';
      const items=Array.from(document.querySelectorAll('#app button, #app summary, #app [role=button]')).filter(visible);
      const title=x=>(x.getAttribute('aria-label')||x.innerText||x.className||x.tagName).slice(0,38);
      return {name,inView:box.top>=-1&&box.left>=-1&&box.bottom<=innerHeight+1&&box.right<=innerWidth+1,
        viewport:[innerWidth,innerHeight],size:[box.width,box.height],end:box.bottom,hit:!!first&&el.contains(first),
        overflow:items.filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(title),
        under44:items.filter(n=>{const r=n.getBoundingClientRect();return r.width<43.5||r.height<43.5;}).map(title),
        clipped:document.documentElement.scrollWidth>innerWidth+2,
        broken:[...document.images].filter(i=>visible(i)&&i.complete&&i.naturalWidth===0).map(i=>i.src.slice(-60))};
    },name);
    row.states.push(state);
    if((full&&(!state.inView||!state.hit))||state.clipped||state.overflow.length||state.broken.length)row.errors.push(name+' 위치·표시 확인');
    if(state.under44.length)row.warnings.push(name+' 작게 보이는 단추 '+state.under44.join('·'));
    if(row.errors.length||idx===0||name==='원정')await p.screenshot({path:path.join(out,key+'-'+name+'.jpg'),quality:84,animations:'disabled'});
  }
  const byName=name=>p.getByRole('button',{name,exact:true});
  try {
    const t=Date.now();await p.goto(url,{waitUntil:'commit',timeout:120000});
    const begin=byName('탐험 시작');
    await begin.waitFor({timeout:120000});
    row.readyMs=Date.now()-t;
    await examine('처음',begin,true);await action(begin);
    await action(p.locator('.tier').nth(idx));
    const friend=(idx+1)%3;
    await action(p.locator('.char').nth(friend));
    const ready=byName('출발 준비 완료');
    await examine('출발',ready,true);await action(ready);
    const map=p.locator('#campaign-open');
    await examine('지도',map,true);
    const who=()=>p.locator('.hub-head .who').innerText();
    assert((await who()).includes(characters[friend]));
    assert.equal(await p.locator('#journey-list .st').filter({hasText:'준비 중'}).count(),4);
    await action(map);
    const onward=p.locator('#campaign-continue');
    await examine('원정',onward,true);
    row.profile=await who();assert(row.profile.includes(ages[idx])&&row.profile.includes(characters[friend]));
    if(mobile){
      await p.setViewportSize({width:height,height:width});
      await examine('회전',onward,false);assert.equal(await who(),row.profile);
      await p.setViewportSize({width,height});
    }
    await p.reload({timeout:120000});
    await onward.waitFor();assert.equal(await who(),row.profile);
    row.restored=true;
    row.resources=await p.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name.split('/').pop().slice(0,60)));
  }catch(e){row.errors.push(e.message.slice(0,320));await p.screenshot({path:path.join(out,key+'-실패.jpg')}).catch(()=>{});}
  finally{await ctx.close();}
  return row;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const s=/^https?:/.test(target)?null:await serve(target);
  const url=s?s.url:target;
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium'});
  const rows=[];
  try{
    for(const [width,height] of sizes)for(let idx=0;idx<3;idx++){
      if(filter&&!new RegExp(filter).test(width+'x'+height+'-T'+(idx+1)))continue;
      const row=await check(b,url,width,height,idx);rows.push(row);
      console.log(row.key,row.restored?'복귀':'미확인','경고',row.warnings.length,row.errors);
      fs.writeFileSync(path.join(out,'화면조합.json'),JSON.stringify(rows,null,2));
    }
    console.log('통과',rows.filter(x=>!x.errors.length).length,'/',rows.length);
    assert(rows.length&&!rows.some(x=>x.errors.length));
  }finally{await b.close();s?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
