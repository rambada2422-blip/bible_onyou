'use strict';
// 01 전수조사의 70 입구. 각 입구는 독립 프로필. 해금 조건이 있는 다섯 곳은 새 원정 화면이어야 한다.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./site-server');
const fragments=('home campaign brickfield horeb pillar palace palace-first palace-frogs palace-dust palace-flies palace-cattle palace-kiln palace-hail palace-locust palace-darkness palace-midnight passover passover-room '+
  'redsea redsea-coast redsea-walk redsea-drum wilderness marah elim manna manna-rest rock sinai sinai-camp calf exodus road-sea road-desert road-sinai road-tent road-lab covenant tablets curtains '+
  'elim-record manna-record rock-record coast-record passage-record miriam-record sinai-record calf-record tabernacle nile').split(' ');
const routes=['index.html','preview.html',...fragments.map(x=>'preview.html#'+x),
  'preview3d.html','preview3d.html?mission=prologue','goshen.html','goshen.html?mission=riverbank','river-quay.html','river-quay.html#frogs','river-quay.html#dust8','river-quay.html#pasture9','kiln-lookout.html','nile.html',
  'expedition.html',...['crossing','crossing-journey','crossing-campaign','road','road-arrival','guided','desert-campaign'].map(x=>'expedition.html#'+x)];
const extra=['nile.html?course=river','nile.html?course=locks','nile.html?course=rapids','index.html?course=locks#nile'];
assert.equal(routes.length,70);
const [target,out='dist/check/진입점',viewport='390x844',part='']=process.argv.slice(2);
async function check(b,url,route,num){
  const [width,height]=viewport.split('x').map(Number),mobile=width<1000;
  const ctx=await b.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,locale:'ko-KR',reducedMotion:'reduce'});
  const p=await ctx.newPage(),errors=[];
  const row={num,route,errors};
  const report=e=>{const v=String(e).replaceAll(url,'').slice(0,190);if(!errors.includes(v))errors.push(v);};
  p.on('pageerror',report);
  p.on('response',res=>{if(res.status()>=400)report(res.status()+' '+res.url());});
  p.on('requestfailed',req=>{if(req.failure()?.errorText!=='net::ERR_ABORTED')report(req.failure()?.errorText+' '+req.url());});
  try{
    const t=Date.now();
    await p.goto(url+route,{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>document.body.innerText.trim().length>3&&
      !![...document.querySelectorAll('button,a,details,summary,input,canvas,[role=button]')].find(x=>x.getClientRects().length&&getComputedStyle(x).visibility==='visible'),null,{timeout:45000});
    await p.evaluate(()=>document.fonts.ready);
    // 닫힌 details 안의 지연 사진은 입장 시 네트워크에 요청되지 않는다.
    const pending=await p.evaluate(()=>[...document.images].filter(i=>i.loading==='lazy'&&!i.complete).map(i=>i.src).filter(Boolean));
    for(const src of new Set(pending)){
      if(!src.startsWith(url))continue;
      const res=await ctx.request.get(src,{timeout:20000});
      if(!res.ok()||!(await res.body()).length)report('확대 그림 누락 '+src.slice(-65));
      await res.dispose();
    }
    await p.waitForFunction(()=>[...document.images].every(i=>!i.getClientRects().length||i.complete||i.closest('details:not([open])')||i.loading==='lazy'&&i.getBoundingClientRect().top>innerHeight),null,{timeout:15000});
    const state=await p.evaluate(()=>{
      const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
      const buttons=[...document.querySelectorAll('button,summary,input,[role=button]')].filter(visible);
      const images=[...document.images].filter(visible).filter(i=>!i.closest('details:not([open])')&&!(i.loading==='lazy'&&i.getBoundingClientRect().top>innerHeight));
      return {heading:document.body.innerText.trim().replace(/\s+/g,' ').slice(0,115),landed:location.href.split('/').pop(),
        width:innerWidth,outer:document.documentElement.scrollWidth,count:buttons.length,images:images.length,
        small:buttons.filter(el=>{const r=el.getBoundingClientRect();return r.width<43.5||r.height<43.5;}).map(el=>(el.getAttribute('aria-label')||el.innerText||el.className).slice(0,35)),
        broken:images.filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src.slice(-55)),campaign:!!document.querySelector('#campaign-continue')};
    });
    Object.assign(row,state,{ms:Date.now()-t});
    if(state.broken.length)report('화면 그림 오류 '+state.broken.join(', '));
    if(state.outer>state.width+2)report('가로 스크롤 '+state.outer);
    if(num>=35&&num<=39 && !state.campaign)report('원정 조건 확인 필요');
    if(num===74&&!state.landed.includes('preview.html?course=locks#nile'))report('검색 조건 또는 장면 누락');
    await p.screenshot({path:path.join(out,String(num).padStart(2,'0')+'.jpg'),quality:83,timeout:45000});
  }catch(e){
    report(e.message);
    await p.screenshot({path:path.join(out,String(num).padStart(2,'0')+'-미확인.jpg'),timeout:9000}).catch(()=>{});
  }finally{await ctx.close();}
  return row;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const s=/^https?:/.test(target)?null:await serve(target);
  const url=s?s.url:target;
  const b=await chromium.launch({executablePath:process.env.ONY_BROWSER||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
  const rows=[];
  try{
    for (const [i,route] of [...routes,...extra].entries()){
      if(part&&!new RegExp('^('+part+')$').test(String(i+1)))continue;
      const row=await check(b,url,route,i+1);rows.push(row);
      console.log(i+1,route,row.ms,'ms',row.errors.length?row.errors.join(' | '):'통과');
      fs.writeFileSync(path.join(out,'검사표.json'),JSON.stringify(rows,null,2));
    }
    fs.writeFileSync(path.join(out,'경로확인.csv'),'\ufeff번호,입구,도착,첫 화면,버튼 수,44 미만 후보 수,검증 값,오류\r\n'+rows.map(r=>[r.num,r.route,r.landed,r.heading,r.count,r.small?.length,r.errors.length?'확인 필요':'열림',r.errors.join(' | ')].map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'));
    console.log('확인',rows.length,'오류',rows.filter(x=>x.errors.length).length);
    assert(rows.length&&!rows.some(x=>x.errors.length));
  }finally{await b.close();s?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
